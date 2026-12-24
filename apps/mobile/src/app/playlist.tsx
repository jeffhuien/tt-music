import type { PlaylistMetadata, Provider, ResourceRef } from "@repo/core";
import { useLocalSearchParams } from "expo-router";
import Play from "lucide-react-native/icons/play";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { LoadMore } from "@/components/load-more";
import { MiniPlayerDock } from "@/components/mini-player";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Skeleton } from "@/components/skeleton";
import { Toast, useToast } from "@/components/toast";
import { TrackRow } from "@/components/track-row";
import { findProvider } from "@/music/providers";
import { entityKey, usePages } from "@/music/use-pages";
import { playAll, playTrack, usePlayer } from "@/player/player";
import { useColors } from "@/theme/use-colors";

/** 歌单和排行榜共用。参数 ref 是 JSON 字符串，解析后原样传给插件 */
export default function PlaylistScreen() {
  const params = useLocalSearchParams<{ ref: string; title?: string }>();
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
  const [loadingAll, setLoadingAll] = useState(false);

  /** 先把没加载的分页加载完，再替换整个播放列表 */
  async function onPlayAll() {
    if (loadingAll) return;
    setLoadingAll(true);
    try {
      const all = await loadAll();
      if (all) playAll(all);
    } catch {
      showToast({ text: "加载失败，请重试" });
    } finally {
      setLoadingAll(false);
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

  return (
    <View className="flex-1">
      <FlatList
        data={items}
        keyExtractor={entityKey}
        contentContainerClassName="pb-safe"
        ListHeaderComponent={
          <Head
            title={title}
            cover={info?.artworkUrl ?? items[0]?.metadata?.artworkUrl}
            lines={[info?.author ?? provider.name, count ? `${count} 首` : undefined]}
            description={info?.description}
            loading={loadingAll}
            onPlayAll={onPlayAll}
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
  loading: boolean;
  onPlayAll: () => void;
};

/** 顶部：封面、名称、作者和歌曲数、简介、播放全部 */
function Head({ title, cover, lines, description, loading, onPlayAll }: HeadProps) {
  const colors = useColors();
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
      <View className="px-gutter pt-4 pb-1">
        <Pressable
          role="button"
          aria-busy={loading}
          className="row min-h-hit center gap-2 rounded-control bg-primary active:opacity-55"
          onPress={onPlayAll}
        >
          {loading ? (
            <ActivityIndicator color={colors["primary-foreground"]} />
          ) : (
            <Icon as={Play} solid className="size-4.5 text-primary-foreground" />
          )}
          <Text className="text-body font-semibold text-primary-foreground">
            {loading ? "正在加载…" : "播放全部"}
          </Text>
        </Pressable>
      </View>
    </View>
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
