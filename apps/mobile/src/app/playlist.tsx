import type { PlaylistMetadata, Provider, ResourceRef } from "@repo/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import Play from "lucide-react-native/icons/play";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Trash from "lucide-react-native/icons/trash";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { ActivityIndicator, BackHandler, FlatList, Pressable, Text, View } from "react-native";
import Animated, { LinearTransition, SlideInDown } from "react-native-reanimated";

import { useAddToPlaylist } from "@/components/add-to-playlist";
import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { LikedCover } from "@/components/liked-cover";
import { LoadMore } from "@/components/load-more";
import { MiniPlayerDock } from "@/components/mini-player";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Sheet, SheetCancel } from "@/components/sheet";
import { Skeleton } from "@/components/skeleton";
import { closeSwipeRow } from "@/components/swipe-row";
import { TextButton } from "@/components/text-button";
import { showToast } from "@/components/toast";
import { TrackRow } from "@/components/track-row";
import { useUpdatePlaylist } from "@/components/update-playlist";
import { LIST_WINDOW } from "@/lib/list-window";
import { cn } from "@/lib/cn";
import { removeLiked, useLikedTracks } from "@/music/liked";
import {
  addLocalPlaylist,
  deleteLocalPlaylist,
  readLocalPlaylist,
  removeLocalPlaylistTracks,
} from "@/music/local-playlists";
import { findProvider } from "@/music/providers";
import { entityKey, usePages } from "@/music/use-pages";
import { playAll, playTrack, usePlayer } from "@/player/player";
import { useColors } from "@/theme/use-colors";

/**
 * 在线歌单、排行榜、本地歌单和「我喜欢」共用。
 * 在线的参数 ref 是 JSON 字符串，解析后原样传给插件；本地的参数 local 是本地歌单 id；「我喜欢」只有参数 liked
 */
export default function PlaylistScreen() {
  const params = useLocalSearchParams<{
    ref?: string;
    title?: string;
    local?: string;
    liked?: string;
  }>();
  if (params.liked) return <LikedScreen />;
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

function LocalPlaylistScreen({ id }: { id: number }) {
  const router = useRouter();
  // 打开后只在歌曲变化时重新读取；删除后页面马上退出，不会闪出「不存在」
  const [playlist, setPlaylist] = useState(() => readLocalPlaylist(id));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // 多选时选中的歌的位置，没有值表示不在多选
  const [selected, setSelected] = useState<number[]>();
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const update = useUpdatePlaylist(reload);
  const addTo = useAddToPlaylist(() => setSelected(undefined));
  const { track } = usePlayer();
  const selecting = selected !== undefined;

  useExitOnBack(selecting, () => setSelected(undefined));

  /** 歌曲变了，原来选中的位置不再对应，所以同时退出多选 */
  function reload() {
    setPlaylist(readLocalPlaylist(id));
    setSelected(undefined);
  }

  function onDelete() {
    deleteLocalPlaylist(id);
    router.back();
  }

  /** 删掉歌曲：不能撤销；不影响播放队列，正在播放的歌照常播完 */
  function removeTracks(indexes: number[]) {
    removeLocalPlaylistTracks(id, indexes);
    reload();
  }

  function startSelecting(index: number) {
    closeSwipeRow();
    setSelected([index]);
  }

  function toggle(index: number) {
    setSelected((indexes = []) =>
      indexes.includes(index) ? indexes.filter((i) => i !== index) : [...indexes, index],
    );
  }

  return (
    <Screen className="pt-safe">
      {playlist && selected ? (
        <SelectBar
          count={selected.length}
          total={playlist.tracks.length}
          onSelectAll={() => setSelected(playlist.tracks.map((_, index) => index))}
          onClear={() => setSelected([])}
          onDone={() => setSelected(undefined)}
        />
      ) : (
        <NavBar title="歌单">
          {playlist ? (
            <Pressable
              role="button"
              aria-label="删除歌单"
              className="size-hit center active:opacity-55"
              onPress={() => setConfirmingDelete(true)}
            >
              <Icon as={Trash} />
            </Pressable>
          ) : null}
        </NavBar>
      )}
      {playlist ? (
        <View className="flex-1">
          <Animated.FlatList
            data={playlist.tracks}
            keyExtractor={entityKey}
            windowSize={LIST_WINDOW}
            contentContainerClassName="pb-safe"
            // 删掉一首后，下面的歌平滑上移
            itemLayoutAnimation={LinearTransition}
            // 滚动时收回展开的行
            onScrollBeginDrag={closeSwipeRow}
            ListEmptyComponent={
              <View className="pt-12">
                <Blank title="还没有歌曲" />
              </View>
            }
            ListHeaderComponent={
              // 点顶部空白处也收回展开的行
              <View onTouchStart={closeSwipeRow}>
                <Head
                  title={playlist.name}
                  cover={playlist.cover}
                  lines={[`${playlist.count} 首`]}
                  // 空歌单没有可播放的歌
                  onPlayAll={playlist.count > 0 ? () => playAll(playlist.tracks) : undefined}
                  onUpdate={playlist.source ? () => update.request(playlist) : undefined}
                />
              </View>
            }
            renderItem={({ item, index }) => (
              <TrackRow
                track={item}
                current={track !== undefined && entityKey(track) === entityKey(item)}
                checked={selected?.includes(index)}
                onPress={() => (selecting ? toggle(index) : playTrack(item))}
                onLongPress={selecting ? undefined : () => startSelecting(index)}
                onAddToPlaylist={() => addTo.add([item])}
                onRemove={() => removeTracks([index])}
              />
            )}
          />
        </View>
      ) : (
        <Blank title="打不开" text="这个歌单已经不存在。" />
      )}
      {playlist && selected ? (
        <SelectActions
          disabled={selected.length === 0}
          // 按歌单里的顺序加，不按勾选的先后
          onAdd={() => addTo.add(playlist.tracks.filter((_, i) => selected.includes(i)))}
        >
          <Button
            danger
            title="删除"
            disabled={selected.length === 0}
            className={cn("flex-1", selected.length === 0 && "opacity-55")}
            onPress={() => setConfirmingRemove(true)}
          />
        </SelectActions>
      ) : (
        <MiniPlayerDock />
      )}
      {confirmingDelete && playlist ? (
        <Sheet title="删除这个歌单？" onClose={() => setConfirmingDelete(false)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            “{playlist.name}”将从本机删除，不影响原平台上的歌单。
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <SheetCancel />
            <Button danger title="删除" className="flex-1" onPress={onDelete} />
          </View>
        </Sheet>
      ) : null}
      {confirmingRemove && selected ? (
        <Sheet title={`删除 ${selected.length} 首歌？`} onClose={() => setConfirmingRemove(false)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            选中的歌曲将从这个歌单里删除，不能撤销。
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <SheetCancel />
            <Button
              danger
              title="删除"
              className="flex-1"
              onPress={() => {
                setConfirmingRemove(false);
                removeTracks(selected);
              }}
            />
          </View>
        </Sheet>
      ) : null}
      {update.sheets}
      {addTo.sheets}
    </Screen>
  );
}

/** 「我喜欢」：固定的歌单，不能删除和更新。歌曲跟着爱心随时变化，所以多选时按歌曲记，不按位置 */
function LikedScreen() {
  const tracks = useLikedTracks();
  // 多选时选中的歌的 key，没有值表示不在多选
  const [selected, setSelected] = useState<string[]>();
  const addTo = useAddToPlaylist(() => setSelected(undefined));
  const { track } = usePlayer();
  const selecting = selected !== undefined;

  useExitOnBack(selecting, () => setSelected(undefined));

  function startSelecting(key: string) {
    closeSwipeRow();
    setSelected([key]);
  }

  function toggle(key: string) {
    setSelected((keys = []) =>
      keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key],
    );
  }

  /** 按列表里的顺序，不按勾选的先后 */
  function selectedTracks() {
    const keys = new Set(selected);
    return tracks.filter((item) => keys.has(entityKey(item)));
  }

  function unlikeSelected() {
    removeLiked(selectedTracks());
    setSelected(undefined);
    showToast({ text: "已取消喜欢" });
  }

  return (
    <Screen className="pt-safe">
      {selected ? (
        <SelectBar
          count={selected.length}
          total={tracks.length}
          onSelectAll={() => setSelected(tracks.map(entityKey))}
          onClear={() => setSelected([])}
          onDone={() => setSelected(undefined)}
        />
      ) : (
        <NavBar title="歌单" />
      )}
      <View className="flex-1">
        <Animated.FlatList
          data={tracks}
          keyExtractor={entityKey}
          windowSize={LIST_WINDOW}
          contentContainerClassName="grow pb-safe"
          // 取消喜欢一首后，下面的歌平滑上移
          itemLayoutAnimation={LinearTransition}
          // 滚动时收回展开的行
          onScrollBeginDrag={closeSwipeRow}
          ListEmptyComponent={
            <Blank
              title="还没有喜欢的歌"
              text={"播放时点歌名右边的爱心，\n或者在歌曲列表里向左滑。"}
            />
          }
          ListHeaderComponent={
            // 点顶部空白处也收回展开的行
            <View onTouchStart={closeSwipeRow}>
              <Head
                liked
                title="我喜欢"
                lines={[`${tracks.length} 首`]}
                // 没有歌时没有可播放的
                onPlayAll={tracks.length > 0 ? () => playAll(tracks) : undefined}
              />
            </View>
          }
          renderItem={({ item }) => {
            const key = entityKey(item);
            return (
              <TrackRow
                hideLiked
                track={item}
                current={track !== undefined && entityKey(track) === key}
                checked={selected?.includes(key)}
                onPress={() => (selecting ? toggle(key) : playTrack(item))}
                onLongPress={selecting ? undefined : () => startSelecting(key)}
                onAddToPlaylist={() => addTo.add([item])}
              />
            );
          }}
        />
      </View>
      {selected ? (
        <SelectActions disabled={selected.length === 0} onAdd={() => addTo.add(selectedTracks())}>
          <Button
            title="取消喜欢"
            disabled={selected.length === 0}
            className={cn("flex-1", selected.length === 0 && "opacity-55")}
            onPress={unlikeSelected}
          />
        </SelectActions>
      ) : (
        <MiniPlayerDock />
      )}
      {addTo.sheets}
    </Screen>
  );
}

/** 多选时按系统返回键，先退出多选，再按才离开 */
function useExitOnBack(selecting: boolean, exit: () => void) {
  const onBack = useEffectEvent(exit);
  useEffect(() => {
    if (!selecting) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [selecting]);
}

type SelectActionsProps = {
  /** 一首都没选 */
  disabled: boolean;
  onAdd: () => void;
  /** 「加入歌单」右边的按钮 */
  children: ReactNode;
};

/** 多选时代替底部的迷你播放栏：批量操作 */
function SelectActions({ disabled, onAdd, children }: SelectActionsProps) {
  return (
    <Animated.View
      entering={SlideInDown.duration(200)}
      className="border-t border-border bg-background pb-safe"
    >
      <View className="row gap-3 px-gutter py-3">
        <Button
          title="加入歌单"
          disabled={disabled}
          className={cn("flex-1", disabled && "opacity-55")}
          onPress={onAdd}
        />
        {children}
      </View>
    </Animated.View>
  );
}

type SelectBarProps = {
  count: number;
  total: number;
  onSelectAll: () => void;
  onClear: () => void;
  onDone: () => void;
};

/** 多选时代替标题栏，高度相同 */
function SelectBar({ count, total, onSelectAll, onClear, onDone }: SelectBarProps) {
  const all = count === total;
  return (
    <View className="row min-h-13 px-2">
      <View className="w-24 items-start">
        <TextButton label={all ? "取消全选" : "全选"} onPress={all ? onClear : onSelectAll} />
      </View>
      <Text accessibilityRole="header" className="flex-1 text-center text-nav text-foreground">
        已选 {count} 首
      </Text>
      <View className="w-24 items-end">
        <TextButton label="完成" onPress={onDone} />
      </View>
    </View>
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
  const addTo = useAddToPlaylist();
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
      // 封面只存歌单自带的；没有的由本地歌单自己用第一首歌的。存下 ref，之后才能更新
      addLocalPlaylist(title || provider.name, info?.artworkUrl, all, {
        kind: "ref",
        ref: playlistRef,
      });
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
        windowSize={LIST_WINDOW}
        contentContainerClassName="pb-safe"
        // 滚动时收回展开的行
        onScrollBeginDrag={closeSwipeRow}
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
            onAddToPlaylist={() => addTo.add([item])}
          />
        )}
        onEndReached={() => {
          // 失败后由用户点击重试，不自动反复请求
          if (more === "idle") void loadMore();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={<LoadMore status={more} end={!cursor} onRetry={loadMore} />}
      />
      {addTo.sheets}
    </View>
  );
}

type HeadProps = {
  title: string;
  cover?: string;
  /** 「我喜欢」的封面是一颗爱心 */
  liked?: boolean;
  lines: (string | undefined)[];
  description?: string;
  /** 正在加载全部分页 */
  busy?: "play" | "add";
  /** 空的本地歌单没有这个按钮 */
  onPlayAll?: () => void;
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
  liked,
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
        {liked ? (
          <LikedCover className="size-29" iconClassName="size-13" />
        ) : (
          <Cover url={cover} className="size-29 shrink-0" />
        )}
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
        {onPlayAll ? (
          <HeadButton
            primary
            icon={Play}
            label={busy === "play" ? "正在加载…" : "播放全部"}
            busy={busy === "play"}
            onPress={onPlayAll}
          />
        ) : null}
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
