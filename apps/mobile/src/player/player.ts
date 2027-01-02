import type { ContentEntity } from "@repo/core";
import { isRunningInExpoGo } from "expo";
import {
  type AudioMetadata,
  type AudioPlayer,
  type AudioStatus,
  createAudioPlayer,
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
} from "expo-audio";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { showToast } from "@/components/toast";
import { getStorage } from "@/lib/local-storage";
import { addPlayed } from "@/music/play-history";
import { findProvider } from "@/music/providers";
import {
  activeLineIndex,
  clearLyrics,
  loadLyrics,
  lyricsOf,
  subscribeLyrics,
} from "@/music/use-lyrics";
import { entityKey } from "@/music/use-pages";

import { clearCache, type Download, findCached, removeCached } from "./audio-cache";
import { fetchBetter, type Fetched, fetchTrack } from "./fetch-track";
import { modeAfter, type PlayMode, readMode, saveMode, ShuffleOrder } from "./play-mode";
import { DEFAULT_QUALITY, qualityLabel } from "./quality";
import { PlayError } from "./resolve";
import { readSaved, savePosition, saveQueue } from "./saved-state";

// 播放器：播放队列、切歌、音质、出错处理。全 App 只有一个，离开页面也继续播放

export type Notice = {
  text: string;
  action?: "retry" | "settings";
  /** action 是 settings 时，要去检查的插件 */
  pluginId?: string;
};

type State = {
  queue: ContentEntity[];
  index: number;
  /** 想要播放。加载中也是 true，加载完就会开始放 */
  playing: boolean;
  loading: boolean;
  /** 实际播放的音质，加载完才有 */
  quality?: string;
  /** 想要的音质，也就是设置里的默认音质；歌曲没有这一档时，实际播放的会更低 */
  wanted: string;
  notice?: Notice;
  mode: PlayMode;
};

type Progress = {
  /** 单位都是秒 */
  position: number;
  duration: number;
  /** 当前歌曲已下载的比例，在本机的是 1，还没有找到音频时是 0 */
  loaded: number;
};

const QUALITY_KEY = "quality";
/** 连续这么多首播不了就停下，避免把整个队列都跳过去 */
const MAX_SKIPS = 3;
const NOTICE_TIME = 5000;
/** 播放中每隔这么多秒存一次进度 */
const SAVE_INTERVAL = 5;
/**
 * 播放中每隔这么多毫秒收到一次进度，歌词最多晚这么久换行。
 * 由原生定时，退到后台、锁屏时也不会停；JS 的定时器会停，不能用来换行
 */
const STATUS_INTERVAL = 200;

const initial: State = {
  queue: [],
  index: 0,
  playing: false,
  loading: false,
  mode: readMode(),
  wanted: readWanted(),
};
/** 上次关掉 App 时的队列和进度，恢复后是暂停状态 */
const saved = readSaved();
let state: State = saved
  ? { ...initial, queue: saved.queue, index: saved.index, quality: saved.quality }
  : initial;
let progress: Progress = {
  position: saved?.position ?? 0,
  duration: knownDuration(saved?.queue[saved.index]),
  loaded: 0,
};
const listeners = new Set<() => void>();

const currentTrack = () => state.queue[state.index] as ContentEntity | undefined;
const wantedQuality = () => state.wanted;

function readWanted() {
  // 网页版在服务端渲染、打包生成路由时没有存储
  if (typeof window === "undefined") return DEFAULT_QUALITY;
  return getStorage().getItem(QUALITY_KEY) ?? DEFAULT_QUALITY;
}

/** 音源给出的时长，单位秒。没有时是 0 */
function knownDuration(track: ContentEntity | undefined) {
  return (track?.metadata?.durationMs ?? track?.durationMs ?? 0) / 1000;
}

function update(changes: Partial<State>) {
  state = { ...state, ...changes };
  if (changes.queue || changes.index !== undefined) scheduleSave();
  for (const listener of listeners) listener();
  // 同步写存储会卡住 JS 线程，等界面刷新、暂停生效之后再写
  if (changes.playing === false) setTimeout(rememberPosition, 0);
}

function updateProgress(position: number, duration?: number) {
  progress = {
    position,
    duration: duration || knownDuration(currentTrack()),
    loaded: source ? (source.download?.loaded ?? 1) : 0,
  };
  // 播放中隔几秒存一次；跳转、切歌时变化大，马上就存
  if (Math.abs(position - savedPosition) >= SAVE_INTERVAL) rememberPosition();
  for (const listener of listeners) listener();
}

let savedPosition = progress.position;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function rememberPosition() {
  const track = currentTrack();
  if (!track) return;
  savedPosition = progress.position;
  savePosition(track, progress.position, state.quality);
}

/** 点一次歌会连续改几次队列，合并成一次写入 */
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveQueue({ queue: state.queue, index: state.index });
    rememberPosition();
  }, 200);
}

let audio: AudioPlayer | undefined;
/** 切歌、换音质时取消上一次的请求和下载 */
let session = new AbortController();
/** 当前歌曲的音频。为空表示还没有找到，或全部音源都失败 */
let source: Source | undefined;
/** 当前歌曲已经失败过的音源，不再尝试 */
let tried = new Set<string>();
let skips = 0;
/** 用户给当前歌曲选了音质，还没播出来：缓存的音质低时要重新确认，播不了要提示 */
let picked = false;
const shuffled = new ShuffleOrder();
if (saved) shuffled.reset(saved.queue.map(entityKey), entityKey(saved.queue[saved.index]));

type Source = {
  /** 从哪个音源取的。为空表示来自本机缓存 */
  providerKey?: string;
  download?: Download;
  uri: string;
  headers?: Record<string, string>;
  /** 播放器已经打开它。之前收到的状态都是上一首的 */
  opened: boolean;
  /** 打开了，但还没有加载好 */
  opening: boolean;
  /** 已经显示在锁屏和通知栏上 */
  shown: boolean;
  /** 已经记入播放历史 */
  recorded: boolean;
};

/** 刚找到音频，播放器还没有打开它 */
const unopened = { opened: false, opening: false, shown: false, recorded: false };

function getAudio() {
  if (audio) return audio;
  audio = createAudioPlayer(null, { updateInterval: STATUS_INTERVAL });
  audio.addListener("playbackStatusUpdate", onStatus);
  // 锁屏、通知栏和耳机上的切歌键。expo-audio 本来没有，由 patches/ 里的补丁加上
  audio.addListener("remoteNextTrack", next);
  audio.addListener("remotePreviousTrack", previous);
  void setAudioModeAsync({
    shouldPlayInBackground: true,
    playsInSilentMode: true,
    interruptionMode: "doNotMixPersistent",
  });
  return audio;
}

/** 加载队列里的当前歌曲，从第 position 秒开始。先找本机缓存，没有再向音源请求 */
async function load(position = 0) {
  const track = currentTrack();
  if (!track) return;
  session.abort();
  const { signal } = (session = new AbortController());
  source = undefined;
  getAudio().pause();
  update({ loading: true, quality: undefined });
  updateProgress(position);

  try {
    const wanted = wantedQuality();
    const cached = await findCached(track.ref, wanted).catch(warn);
    if (signal.aborted) return;
    let fetched: Fetched | undefined;
    if (!cached) {
      fetched = await fetchTrack(track, wanted, tried, signal);
    } else if (cached.quality !== wanted && (picked || !cached.settled)) {
      // 可能只是上次没取到，不能一直停在低的
      fetched = await fetchBetter(track, wanted, cached.quality, tried, signal);
    }
    if (signal.aborted) return;
    if (fetched) {
      const { download, quality, providerKey, switchedTo } = fetched;
      const { uri, headers } = download;
      source = { ...unopened, providerKey, download, uri, headers };
      update({ quality });
      watchDownload(signal);
      if (switchedTo) {
        const own = findProvider(track.ref)?.name ?? "原音源";
        notify(`${own}无法播放，已换到${switchedTo}`);
      }
    } else if (cached) {
      source = { ...unopened, uri: cached.uri };
      update({ quality: cached.quality });
    }
    // 用 Toast：在设置页切换时也要看得到
    if (picked && state.quality && state.quality !== wanted) {
      showToast({
        text: `${qualityLabel(wanted)}暂时不能播放，已改用${qualityLabel(state.quality)}`,
      });
    }
    // 放在取到音频之后：插件内部是串行执行的，不能让歌词挡在前面
    loadLyrics(track);
    await open(signal);
  } catch (error) {
    if (!signal.aborted) fail(error);
  }
}

/** 刷新已下载的比例，直到下完或切歌。暂停、等待数据时播放器不报状态，所以要自己定时看 */
function watchDownload(signal: AbortSignal) {
  const timer = setInterval(() => {
    if (signal.aborted || !source || progress.loaded === 1) return clearInterval(timer);
    if (source.download?.loaded !== progress.loaded)
      updateProgress(progress.position, progress.duration);
  }, 500);
}

/** 让播放器打开当前音频。后面还没下载到的部分，播放器会自己等 */
async function open(signal: AbortSignal) {
  const current = source;
  if (!current) return;
  try {
    await current.download?.ready();
  } catch {
    // 下载中断，换个音源接着放
    if (!signal.aborted) void onPlaybackError();
    return;
  }
  if (signal.aborted) return;

  const { uri, headers } = current;
  const player = getAudio();
  current.opened = true;
  current.opening = true;
  player.replace({ uri, headers });
  // 加载期间可能拖动过进度
  const { position } = progress;
  if (position > 0) void player.seekTo(position);
  if (state.playing) player.play();
}

function onStatus(status: AudioStatus) {
  // 正在换歌，这是上一首留下的状态
  if (!source?.opened) return;
  if (status.error) {
    // 刚换歌时可能还会收到上一首的错误，真的出错时播放器会停在 idle
    if (getAudio().currentStatus.playbackState !== "idle") return;
    updateProgress(status.currentTime, status.duration);
    return void onPlaybackError();
  }
  if (status.isBuffering) {
    // 播到了还没下载的地方。全部下完后也会短暂经过这个状态，不用显示加载中。
    // 这时的 playing 不准：点了暂停，原生仍然报正在播放
    if (!source.opening && (source.download?.loaded ?? 1) < 1) {
      if (!state.loading) update({ loading: true });
      updateProgress(status.currentTime, status.duration);
    }
    return;
  }

  if (source.opening) {
    // 刚打开时可能还会收到之前的暂停状态，和想要的状态一致才算加载好
    const ready = status.isLoaded && status.playing === state.playing;
    if (!ready && !status.didJustFinish) return;
    source.opening = false;
    if (!source.shown) {
      source.shown = true;
      showOnLockScreen();
    }
    skips = 0;
    picked = false;
  }
  if (state.loading) update({ loading: false });
  // 真正播出声音才算听过
  const track = currentTrack();
  if (status.playing && !source.recorded && track) {
    source.recorded = true;
    addPlayed(track);
  }

  if (status.didJustFinish) return onFinish();
  // 在锁屏上暂停、拔掉耳机、被电话打断。刚点过播放/暂停时，原生报的是上一次点击的结果，
  // 不能拿来覆盖；之后定时收到的状态会把真实情况补回来
  const settled = Date.now() - toggledAt > STATUS_LAG;
  if (settled && status.playing !== state.playing) update({ playing: status.playing });
  updateProgress(status.currentTime, status.duration);
}

function onFinish() {
  const index = state.mode === "one" ? state.index : neighbor(1);
  if (index === state.index) restart();
  else goTo(index);
}

/** 当前歌曲从头播放，不用重新请求 */
function restart() {
  if (source?.opened) {
    // 放完后会先收到一次暂停状态，等真正开始播放再更新界面
    source.opening = true;
    update({ playing: true });
    void getAudio().seekTo(0);
    getAudio().play();
    updateProgress(0);
  } else {
    seek(0);
    resume();
  }
}

/** 按播放模式，往前或往后一首在队列里的位置。单曲循环时手动切歌，和列表循环一样 */
function neighbor(step: 1 | -1) {
  const { queue, index, mode } = state;
  if (mode === "shuffle") {
    const current = entityKey(queue[index]);
    const key = step === 1 ? shuffled.next(current) : shuffled.previous(current);
    return queue.findIndex((item) => entityKey(item) === key);
  }
  // 最后一首的下一首是第一首；第一首的上一首是它自己，即从头播放
  return step === 1 ? (index + 1) % queue.length : Math.max(0, index - 1);
}

/** 上一首和下一首，只看不动，用来提前取封面颜色。随机播放时下一首还没排好就不算 */
export function neighborTracks({ queue, index, mode }: Pick<State, "queue" | "index" | "mode">) {
  if (queue.length === 0) return [];
  if (mode === "shuffle") {
    const current = entityKey(queue[index]);
    return [-1, 1].flatMap((step) => {
      const key = shuffled.peek(current, step as 1 | -1);
      return queue.filter((item) => entityKey(item) === key);
    });
  }
  return [queue[Math.max(0, index - 1)], queue[(index + 1) % queue.length]];
}

/** 播放器打不开音频，或下载中断：换个音源，从同样的位置接着放 */
async function onPlaybackError() {
  const track = currentTrack();
  if (!source || !track) return;
  const { providerKey, download } = source;
  source = undefined;
  // 文件损坏，不能留在缓存里。没下完的还没入库，这时缓存里的是之前的低音质，留着
  if ((download?.loaded ?? 1) === 1) await removeCached(track.ref, wantedQuality()).catch(warn);
  // 等待期间可能已经切歌
  if (track !== currentTrack() || source) return;
  if (providerKey) tried.add(providerKey);
  void load(progress.position);
}

function fail(error: unknown) {
  const track = currentTrack();
  const { message } = error as Error;
  const kind = error instanceof PlayError ? error.kind : undefined;

  source = undefined;
  if (kind === "missing" && skips < Math.min(MAX_SKIPS, state.queue.length - 1)) {
    skips++;
    goTo(neighbor(1));
    notify(`“${track?.title}”无法播放，已跳到下一首`);
    return;
  }
  skips = 0;
  update({
    playing: false,
    loading: false,
    notice: {
      text: message,
      action: kind === "auth" ? "settings" : "retry",
      pluginId: error instanceof PlayError ? error.pluginId : undefined,
    },
  });
}

/** 显示几秒后自动消失的提示 */
function notify(text: string) {
  const notice = { text };
  update({ notice });
  setTimeout(() => {
    if (state.notice === notice) update({ notice: undefined });
  }, NOTICE_TIME);
}

function goTo(index: number) {
  tried = new Set();
  picked = false;
  update({ index, notice: undefined });
  clearLyrics();
  void load();
}

/**
 * 锁屏和通知栏上的播放控制。安卓上还要靠它才能在后台长时间播放。
 * 要在音频加载好之后调用：有的手机只读一次时长，那时还不知道的话，进度条会一直是灰的。
 * 每首歌都会调用，安卓上由 patches/ 里的补丁沿用同一个媒体会话，切歌时控件不会消失。
 */
function showOnLockScreen() {
  const track = currentTrack();
  if (!track) return;
  const info = lockScreenInfo(track);
  sentInfo = JSON.stringify(info);
  // Expo Go 里没有所需的后台服务，调用会报错。要在自己打包的 App 里才有效
  if (isRunningInExpoGo()) return;
  askNotificationPermission();
  getAudio().setActiveForLockScreen(true, info, { showPreviousTrack: true, showNextTrack: true });
}

/** 上次发给系统的内容，相同就不重复发。为空表示还没有显示过 */
let sentInfo: string | undefined;

/**
 * 换歌、歌词换行时，更新系统上显示的内容。
 * 这时音频可能还没加载好，所以只改信息，不用 setActiveForLockScreen。
 */
function updateLockScreen() {
  const track = currentTrack();
  if (!track || !sentInfo) return;
  const info = lockScreenInfo(track);
  const json = JSON.stringify(info);
  if (json === sentInfo) return;
  sentInfo = json;
  if (!isRunningInExpoGo()) getAudio().updateLockScreenMetadata(info);
}
listeners.add(updateLockScreen);
subscribeLyrics(updateLockScreen);

/** 发给系统的内容。蓝牙歌词：车机只显示歌名和歌手，所以当前这行歌词放在歌名的位置 */
function lockScreenInfo(track: ContentEntity): AudioMetadata {
  const { title, subtitle, metadata } = track;
  const artist = metadata?.artists.join("、") || subtitle;
  const lyrics = lyricsOf(track);
  const line =
    lyrics.status === "timed"
      ? lyrics.lines[activeLineIndex(lyrics.lines, lyrics.offsetMs, progress.position)]?.text
      : undefined;
  return {
    title: line ?? title,
    artist: line ? [title, artist].filter(Boolean).join(" - ") : artist,
    albumTitle: metadata?.album?.title,
    artworkUrl: metadata?.artworkUrl,
  };
}

let asked = false;

/** 安卓 13 起，通知要用户允许才会显示。第一次播放时询问，拒绝了也能正常播放 */
function askNotificationPermission() {
  if (asked || Platform.OS !== "android") return;
  asked = true;
  requestNotificationPermissionsAsync().catch(warn);
}

function warn(error: unknown) {
  console.warn("播放器出错", error);
  return undefined;
}

/** 点歌：放到队列第一首并立即播放，之后从上往下接着放。已经在队列里的移到第一首 */
export function playTrack(track: ContentEntity) {
  const key = entityKey(track);
  const current = currentTrack();
  const queue = [track, ...state.queue.filter((item) => entityKey(item) !== key)];
  shuffled.insert(key, current && entityKey(current));
  if (current && entityKey(current) === key) {
    update({ queue, index: 0 });
    resume();
  } else {
    update({ queue });
    start(0);
  }
}

/** 播放全部：用这些歌替换整个队列，从第一首开始 */
export function playAll(tracks: ContentEntity[]) {
  if (tracks.length === 0) return;
  update({ queue: tracks });
  shuffled.reset(tracks.map(entityKey), entityKey(tracks[0]));
  start(0);
}

/** 播放队列里的第 index 首，不改变顺序 */
export function playAt(index: number) {
  if (index === state.index) return resume();
  shuffled.insert(entityKey(state.queue[index]), entityKey(state.queue[state.index]));
  start(index);
}

/** 点的就是当前歌曲，从现在的进度接着放 */
function resume() {
  if (!state.playing) toggle();
}

function start(index: number) {
  skips = 0;
  update({ playing: true });
  goTo(index);
}

/** 点击播放/暂停后，原生的状态更新有延迟，这段时间内的状态不可信（毫秒） */
const STATUS_LAG = 500;
let toggledAt = 0;

export function toggle() {
  toggledAt = Date.now();
  const playing = !state.playing;
  // 先让声音停下或响起，再更新界面（更新时会写存储，较慢）
  if (source?.opened) {
    if (playing) getAudio().play();
    else getAudio().pause();
  }
  update({ playing });
  if (!source?.opened && playing && !state.loading) retry();
}

export function next() {
  if (state.queue.length > 0) skipTo(neighbor(1));
}

export function previous() {
  if (state.queue.length > 0) skipTo(neighbor(-1));
}

function skipTo(index: number) {
  if (index === state.index) restart();
  else start(index);
}

/** 换成下一种播放模式并返回，不影响正在播放的歌 */
export function switchMode() {
  const mode = modeAfter(state.mode);
  saveMode(mode);
  const track = currentTrack();
  if (mode === "shuffle" && track) shuffled.reset(state.queue.map(entityKey), entityKey(track));
  update({ mode });
  return mode;
}

export function retry() {
  tried = new Set();
  update({ playing: true, notice: undefined });
  void load(progress.position);
}

/** 跳到第 position 秒。还没有打开时先记下来，打开后从这里开始 */
export function seek(position: number) {
  if (source?.opened) void getAudio().seekTo(position);
  updateProgress(position, progress.duration);
}

/** 换音质，从当前位置接着放。之后的歌也用这一档 */
export function setQuality(quality: string) {
  getStorage().setItem(QUALITY_KEY, quality);
  update({ wanted: quality });
  if (quality === state.quality) return;
  picked = true;
  tried = new Set();
  update({ notice: undefined });
  // 还没有开始播放，等点了播放再加载
  if (!source && !state.loading) return update({ quality });
  void load(progress.position);
}

/** 清空缓存。正在播放的那首留着，不然播放会中断 */
export const clearAudioCache = () => clearCache(source?.uri);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePlayer() {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
  const { queue, index } = current;
  return {
    ...current,
    track: queue[index] as ContentEntity | undefined,
  };
}

/** 播放进度，每 0.2 秒更新一次。和 usePlayer 分开，避免整个页面跟着刷新 */
export function useProgress() {
  return useSyncExternalStore(
    subscribe,
    () => progress,
    () => progress,
  );
}
