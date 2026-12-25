import type { PlaylistMetadata, Provider, ResourceRef } from "@repo/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import Play from "lucide-react-native/icons/play";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Trash from "lucide-react-native/icons/trash";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { LoadMore } from "@/components/load-more";
import { MiniPlayerDock } from "@/components/mini-player";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { Skeleton } from "@/components/skeleton";
import { closeSwipeRow, SwipeRow } from "@/components/swipe-row";
import { Toast, useToast } from "@/components/toast";
import { TrackRow } from "@/components/track-row";
import { cn } from "@/lib/cn";
import { importPlaylist } from "@/music/import-playlist";
import { useImporters } from "@/music/importers";
import {
  addLocalPlaylist,
  deleteLocalPlaylist,
  readLocalPlaylist,
  removeLocalPlaylistTrack,
  replaceLocalPlaylist,
} from "@/music/local-playlists";
import { findProvider } from "@/music/providers";
import { entityKey, usePages } from "@/music/use-pages";
import { playAll, playTrack, usePlayer } from "@/player/player";
import { useColors } from "@/theme/use-colors";

/**
 * 在线歌单、排行榜和本地歌单共用。
 * 在线的参数 ref 是 JSON 字符串，解析后原样传给插件；本地的参数 local 是本地歌单 id
 */
export default function PlaylistScreen() {
  const params = useLocalSearchParams<{ ref?: string; title?: string; local?: string }>();
  if (params.local) return <LocalPlaylistScreen id={Number(params.local)} />;

  const ref = parseRef(params.ref);
  const provider = ref && findProvider(ref);

  return (
    <Screen className="pt-safe">
      <NavBar title={ref?.kind === "playlist" ? "歌单" : "排行榜"} />
      {ref && provider ? (
        <PlaylistTracks
          // 路由参数变化时重新加载
          key={params.ref}
          provider={provider}
          playlistRef={ref}
          title={params.title ?? ""}
        />
      ) : (
        <Blank title="打不开" text={"找不到这个歌单所属的音源，\n可能已被停用。"} />
      )}
      <MiniPlayerDock />
    </Screen>
  );
}

type Updating = { got: number; total?: number };

function LocalPlaylistScreen({ id }: { id: number }) {
  const router = useRouter();
  // 打开后只在「更新」成功时重新读取；删除后页面马上退出，不会闪出「不存在」
  const [playlist, setPlaylist] = useState(() => readLocalPlaylist(id));
  // 正在显示的确认弹层
  const [confirming, setConfirming] = useState<"delete" | "update">();
  // 有值表示正在更新
  const [updating, setUpdating] = useState<Updating>();
  const controller = useRef<AbortController>(undefined);
  const importers = useImporters();
  const { toast, showToast } = useToast();
  const { track } = usePlayer();

  // 离开页面时取消还在进行的更新
  useEffect(() => () => controller.current?.abort(), []);

  function onDelete() {
    deleteLocalPlaylist(id);
    router.back();
  }

  /** 删掉一首歌：不确认、不能撤销；不影响播放队列，正在播放的歌照常播完 */
  function onRemoveTrack(index: number) {
    removeLocalPlaylistTrack(id, index);
    setPlaylist(readLocalPlaylist(id));
  }

  /** 没有原链接的歌单不会走到这里；导入来源对应的插件停用后不能更新 */
  function onUpdate() {
    const { source } = playlist ?? {};
    if (!source) return;
    const usable = importers.some(
      (i) => i.pluginId === source.pluginId && i.id === source.importerId,
    );
    if (usable) setConfirming("update");
    else showToast({ text: "导入来源不可用，请先启用插件" });
  }

  /** 重新导入，整个读完才替换。取消或失败时歌单保持原样 */
  async function startUpdate() {
    const source = playlist?.source;
    const importer = importers.find(
      (i) => i.pluginId === source?.pluginId && i.id === source.importerId,
    );
    if (!source || !importer) return;
    const { signal } = (controller.current = new AbortController());
    setConfirming(undefined);
    setUpdating({ got: 0 });
    try {
      const result = await importPlaylist(importer, source.value, signal, (progress) =>
        setUpdating(progress),
      );
      // 取消后插件可能仍然返回了结果，不能替换成残缺的内容
      if (signal.aborted) return;
      replaceLocalPlaylist(id, result.name, result.cover, result.tracks);
      setPlaylist(readLocalPlaylist(id));
      setUpdating(undefined);
      showToast({ text: `已更新，共 ${result.tracks.length} 首` });
    } catch (error) {
      if (signal.aborted) return;
      setUpdating(undefined);
      showToast({ text: `更新失败：${(error as Error).message}` });
    }
  }

  function cancelUpdate() {
    controller.current?.abort();
    setUpdating(undefined);
  }

  return (
    <Screen className="pt-safe">
      <NavBar title="歌单">
        {playlist ? (
          <Pressable
            role="button"
            aria-label="删除歌单"
            className="size-hit center active:opacity-55"
            onPress={() => setConfirming("delete")}
          >
            <Icon as={Trash} />
          </Pressable>
        ) : null}
      </NavBar>
      {playlist ? (
        <View className="flex-1">
          <Animated.FlatList
            data={playlist.tracks}
            keyExtractor={entityKey}
            contentContainerClassName="pb-safe"
            // 删掉一首后，下面的歌平滑上移
            itemLayoutAnimation={LinearTransition}
            // 滚动时收回展开的行
            onScrollBeginDrag={closeSwipeRow}
            ListHeaderComponent={
              // 点顶部空白处也收回展开的行
              <View onTouchStart={closeSwipeRow}>
                <Head
                  title={playlist.name}
                  cover={playlist.cover}
                  lines={[`${playlist.count} 首`]}
                  onPlayAll={() => playAll(playlist.tracks)}
                  onUpdate={playlist.source ? onUpdate : undefined}
                />
              </View>
            }
            renderItem={({ item, index }) => (
              <SwipeRow
                actions={[{ label: "删除", danger: true, onPress: () => onRemoveTrack(index) }]}
              >
                <TrackRow
                  track={item}
                  current={track !== undefined && entityKey(track) === entityKey(item)}
                  // 有展开的行时，点歌曲只用来收回，不播放
                  onPress={() => {
                    if (!closeSwipeRow()) playTrack(item);
                  }}
                />
              </SwipeRow>
            )}
          />
          <Toast toast={toast} />
        </View>
      ) : (
        <Blank title="打不开" text="这个歌单已经不存在。" />
      )}
      <MiniPlayerDock />
      {confirming === "delete" && playlist ? (
        <Sheet title="删除这个歌单？" onClose={() => setConfirming(undefined)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            “{playlist.name}”将从本机删除，不影响原平台上的歌单。
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <Button title="取消" className="flex-1" onPress={() => setConfirming(undefined)} />
            <Button danger title="删除" className="flex-1" onPress={onDelete} />
          </View>
        </Sheet>
      ) : null}
      {confirming === "update" ? (
        <Sheet title="更新这个歌单？" onClose={() => setConfirming(undefined)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            会用原歌单的最新内容替换当前歌曲。
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <Button title="取消" className="flex-1" onPress={() => setConfirming(undefined)} />
            <Button primary title="更新" className="flex-1" onPress={startUpdate} />
          </View>
        </Sheet>
      ) : null}
      {updating ? (
        <Sheet title="正在更新" onClose={cancelUpdate}>
          <Text
            className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {updating.total
              ? `已获取 ${updating.got} / ${updating.total} 首`
              : `已获取 ${updating.got} 首`}
          </Text>
          <View className="row px-gutter pb-4">
            <Button title="取消" className="flex-1" onPress={cancelUpdate} />
          </View>
        </Sheet>
      ) : null}
    </Screen>
  );
}

function parseRef(text?: string): ResourceRef | undefined {
  try {
    return text ? (JSON.parse(text) as ResourceRef) : undefined;
  } catch {
    return undefined;
  }
}

type TracksProps = { provider: Provider; playlistRef: ResourceRef; title: string };

function PlaylistTracks({ provider, playlistRef, title }: TracksProps) {
  // 歌单信息由插件随歌曲页返回，排行榜没有
  const [info, setInfo] = useState<PlaylistMetadata>();
  const { state, retry, loadMore, loadAll } = usePages(async (cursor, op) => {
    if (playlistRef.kind === "playlist") {
      const get = provider.impl.playlists?.get;
      if (!get) throw new Error("这个音源不支持打开歌单");
      const page = await get(playlistRef, cursor, op);
      if (page.playlist) setInfo(page.playlist);
      return page;
    }
    const getTracks = provider.impl.charts?.getTracks;
    if (!getTracks) throw new Error("这个音源不支持打开排行榜");
    return getTracks(playlistRef, cursor, op);
  });
  const { track } = usePlayer();
  const { toast, showToast } = useToast();
  // 正在把剩下的分页加载完，期间两个按钮都不能点
  const [busy, setBusy] = useState<"play" | "add">();
  const [added, setAdded] = useState(false);

  /** 先把没加载的分页加载完，再替换整个播放列表 */
  async function onPlayAll() {
    if (busy) return;
    setBusy("play");
    try {
      const all = await loadAll();
      if (all) playAll(all);
    } catch {
      showToast({ text: "加载失败，请重试" });
    } finally {
      setBusy(undefined);
    }
  }

  /** 先把没加载的分页加载完，再把全部歌曲存成一个新的本地歌单 */
  async function onAdd() {
    if (busy || added) return;
    setBusy("add");
    try {
      const all = await loadAll();
      if (!all) return;
      // 封面只存歌单自带的；没有的由本地歌单自己用第一首歌的
      addLocalPlaylist(title || provider.name, info?.artworkUrl, all);
      setAdded(true);
      showToast({ text: "已加入本地歌单" });
    } catch {
      showToast({ text: "加入失败，请重试" });
    } finally {
      setBusy(undefined);
    }
  }

  if (state.status === "loading") return <TracksSkeleton />;

  if (state.status === "error") {
    return (
      <Blank title="加载失败" text={`${provider.name}：${state.message}`}>
        <Button title="重试" onPress={retry} />
      </Blank>
    );
  }

  const { items, cursor, more } = state;
  if (items.length === 0) return <Blank title="这里还没有歌曲" />;

  // 插件没给总数时，加载完才知道有多少首
  const count = info?.trackCount ?? (cursor ? undefined : items.length);
  const cover = info?.artworkUrl ?? items[0]?.metadata?.artworkUrl;

  return (
    <View className="flex-1">
      <FlatList
        data={items}
        keyExtractor={entityKey}
        contentContainerClassName="pb-safe"
        ListHeaderComponent={
          <Head
            title={title}
            cover={cover}
            lines={[info?.author ?? provider.name, count ? `${count} 首` : undefined]}
            description={info?.description}
            busy={busy}
            onPlayAll={onPlayAll}
            onAdd={onAdd}
            added={added}
          />
        }
        renderItem={({ item }) => (
          <TrackRow
            track={item}
            current={track !== undefined && entityKey(track) === entityKey(item)}
            // 聚合音源里的歌来自其他平台，要标出来
            showSource={item.ref.providerId !== provider.id}
            onPress={() => playTrack(item)}
          />
        )}
        onEndReached={() => {
          // 失败后由用户点击重试，不自动反复请求
          if (more === "idle") void loadMore();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={<LoadMore status={more} end={!cursor} onRetry={loadMore} />}
      />
      <Toast toast={toast} />
    </View>
  );
}

type HeadProps = {
  title: string;
  cover?: string;
  lines: (string | undefined)[];
  description?: string;
  /** 正在加载全部分页 */
  busy?: "play" | "add";
  onPlayAll: () => void;
  /** 本地歌单没有这个按钮 */
  onAdd?: () => void;
  added?: boolean;
  /** 只有通过链接导入的本地歌单有这个按钮 */
  onUpdate?: () => void;
};

/** 顶部：封面、名称、作者和歌曲数、简介、播放全部、加入本地歌单、更新 */
function Head({
  title,
  cover,
  lines,
  description,
  busy,
  onPlayAll,
  onAdd,
  added,
  onUpdate,
}: HeadProps) {
  return (
    <View className="pb-2">
      <View className="row items-start gap-4 px-gutter pt-1">
        <Cover url={cover} className="size-29 shrink-0" />
        <View className="flex-1">
          <Text numberOfLines={3} className="mb-1 text-heading text-foreground">
            {title}
          </Text>
          {lines.map((line) =>
            line ? (
              <Text key={line} numberOfLines={1} className="text-sub text-muted-foreground">
                {line}
              </Text>
            ) : null,
          )}
        </View>
      </View>
      {description ? (
        <Text numberOfLines={2} className="px-gutter pt-3 text-sub text-muted-foreground">
          {description}
        </Text>
      ) : null}
      <View className="row gap-3 px-gutter pt-4 pb-1">
        <HeadButton
          primary
          icon={Play}
          label={busy === "play" ? "正在加载…" : "播放全部"}
          busy={busy === "play"}
          onPress={onPlayAll}
        />
        {onAdd ? (
          <HeadButton
            icon={Plus}
            label={busy === "add" ? "正在加入…" : added ? "已加入" : "加入本地歌单"}
            busy={busy === "add"}
            disabled={added}
            onPress={onAdd}
          />
        ) : null}
        {onUpdate ? (
          <HeadButton icon={RefreshCw} label="更新" busy={false} onPress={onUpdate} />
        ) : null}
      </View>
    </View>
  );
}

type HeadButtonProps = {
  icon: LucideIcon;
  label: string;
  primary?: boolean;
  busy: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function HeadButton({ icon, label, primary, busy, disabled, onPress }: HeadButtonProps) {
  const colors = useColors();
  const text = primary ? "text-primary-foreground" : "text-foreground";
  return (
    <Pressable
      role="button"
      aria-busy={busy}
      aria-disabled={disabled}
      className={cn(
        "row min-h-hit flex-1 center gap-2 rounded-control active:opacity-55",
        primary ? "bg-primary" : "bg-muted",
        disabled && "opacity-55",
      )}
      onPress={disabled ? undefined : onPress}
    >
      {busy ? (
        <ActivityIndicator color={colors[primary ? "primary-foreground" : "foreground"]} />
      ) : (
        <Icon as={icon} solid={primary} className={cn("size-4.5", text)} />
      )}
      <Text className={cn("text-body font-semibold", text)}>{label}</Text>
    </Pressable>
  );
}

function TracksSkeleton() {
  return (
    <View className="flex-1 overflow-hidden" aria-busy aria-label="加载中">
      <View className="row gap-4 px-gutter pt-1 pb-3">
        <Skeleton className="size-29 shrink-0" />
        <View className="flex-1 gap-2.5">
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-3 w-2/5" />
        </View>
      </View>
      {Array.from({ length: 10 }, (_, i) => (
        <View key={i} className="row min-h-16 shrink-0 gap-3 px-gutter py-2">
          <Skeleton className="size-12" />
          <View className="flex-1 gap-2.5">
            <Skeleton className="h-4 w-11/20" />
            <Skeleton className="h-3 w-7/20" />
          </View>
        </View>
      ))}
    </View>
  );
}
