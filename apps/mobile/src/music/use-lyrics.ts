import type { ContentEntity, CrLyric, LyricLine } from "@repo/core";
import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

import { callPlugin } from "./call-plugin";
import { findProvider } from "./providers";

// 当前歌曲的歌词。播放页和蓝牙歌词（player.ts）共用一份，不打开播放页也能请求

export type Lyrics =
  | { status: "loading" }
  /** 音源没有歌词，或者获取失败 */
  | { status: "none" }
  | { status: "timed"; lines: LyricLine[]; offsetMs: number }
  | { status: "plain"; text: string };

type Loaded = { key: string; lyrics: Lyrics };

const loading: Lyrics = { status: "loading" };

let loaded: Loaded | undefined;
let request = new AbortController();
const listeners = new Set<() => void>();

function update(next: Loaded | undefined) {
  loaded = next;
  for (const listener of listeners) listener();
}

const keyOf = ({ ref }: ContentEntity) => `${ref.pluginId}/${ref.providerId}/${ref.kind}/${ref.id}`;

/** 有的音源把没解析的 LRC / KRC 原文当纯文本返回，去掉其中的时间和标签（[00:12.30]、[0,882]、[ti:]、(0,147)） */
function stripLyricMarks(text: string) {
  return text
    .replace(/\[\d+(?:[:.,]\d+)*\]|\[[a-z]+:[^\]]*\]|[(<]\d+,\d+(?:,\d+)?[)>]/gi, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

function parseLyrics(doc: CrLyric): Lyrics {
  const lines = (doc.lines ?? []).filter((line) => line.text.trim());
  if (lines.length) {
    return {
      status: "timed",
      // Hermes 没有 toSorted，filter 已经复制了一份，可以直接排序
      // oxlint-disable-next-line unicorn/no-array-sort
      lines: lines.sort((a, b) => a.startTimeMs - b.startTimeMs),
      offsetMs: doc.offsetMs || 0,
    };
  }
  const text = doc.plainText && stripLyricMarks(doc.plainText);
  return text ? { status: "plain", text } : { status: "none" };
}

/**
 * 请求歌曲的歌词，同一首歌只请求一次。
 * 换源播放时 track 还是原来那首歌，所以歌词用原歌曲的 ref 请求。
 */
export function loadLyrics(track: ContentEntity) {
  const key = keyOf(track);
  if (loaded?.key === key) return;
  request.abort();
  const { signal } = (request = new AbortController());
  const { ref } = track;
  const lyrics = findProvider(ref)?.impl.tracks?.lyrics;
  if (!lyrics) return update({ key, lyrics: { status: "none" } });

  update({ key, lyrics: loading });
  void callPlugin(signal, (op) => lyrics(ref, op))
    .then(parseLyrics)
    .catch((): Lyrics => ({ status: "none" }))
    .then((result) => {
      if (!signal.aborted) update({ key, lyrics: result });
    });
}

/** 切歌时取消还没返回的请求：插件内部是串行执行的，不能让它挡住下一首歌的播放 */
export function clearLyrics() {
  request.abort();
  update(undefined);
}

/** 这首歌的歌词。切歌的瞬间，已加载的还是上一首的，要当作没加载 */
export function lyricsOf(track: ContentEntity | undefined): Lyrics {
  return track && loaded?.key === keyOf(track) ? loaded.lyrics : loading;
}

/** 当前行：歌词已按时间排好，是最后一行开始时间不晚于现在的；还没到第一行时是 -1 */
export function activeLineIndex(lines: LyricLine[], offsetMs: number, position: number) {
  // offsetMs 为正表示歌词提前出现
  const now = position * 1000 + offsetMs;
  let active = -1;
  while (active + 1 < lines.length && lines[active + 1].startTimeMs <= now) active++;
  return active;
}

export function subscribeLyrics(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 打开播放页时用。waiting 表示正在取这首歌的音频，这时先不请求：
 * 插件内部是串行执行的，歌词排在前面会让播放晚几百毫秒到几秒。取到音频后播放器会请求。
 */
export function useLyrics(track: ContentEntity | undefined, waiting: boolean): Lyrics {
  const key = track && keyOf(track);
  // 上次没有取到，重新打开播放页时再试一次
  const retryFailed = useEffectEvent(() => {
    if (lyricsOf(track).status === "none") clearLyrics();
  });
  const load = useEffectEvent(() => {
    if (track && !waiting) loadLyrics(track);
  });

  useEffect(() => retryFailed(), []);
  // key 变了就是换歌，要重新请求
  // oxlint-disable-next-line react/exhaustive-effect-dependencies
  useEffect(() => load(), [key, waiting]);

  return useSyncExternalStore(
    subscribeLyrics,
    () => lyricsOf(track),
    () => loading,
  );
}
