import type { ContentEntity, Provider } from "@repo/core";
import { FlatList, View } from "react-native";

import { useAddToPlaylist } from "@/components/add-to-playlist";
import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { LoadMore } from "@/components/load-more";
import { PlaylistGrid, PlaylistGridSkeleton } from "@/components/playlist-grid";
import { Skeleton } from "@/components/skeleton";
import { closeSwipeRow } from "@/components/swipe-row";
import { Toast, useToast } from "@/components/toast";
import { TrackRow } from "@/components/track-row";
import { entityKey, usePages } from "@/music/use-pages";
import { playTrack, usePlayer } from "@/player/player";

export type SearchKind = "track" | "playlist";

export const searcher = ({ impl }: Provider, kind: SearchKind) =>
  kind === "track" ? impl.tracks : impl.playlists;

type SearchResultsProps = { provider: Provider; kind: SearchKind; query: string };

/** 一次搜索的结果，下滑加载更多。换条件时用 key 重新创建 */
export function SearchResults({ provider, kind, query }: SearchResultsProps) {
  const { state, retry, loadMore } = usePages((cursor, op) =>
    searcher(provider, kind)!.search!({ query, kinds: [kind], filters: {}, cursor, limit: 30 }, op),
  );

  const { track } = usePlayer();
  const { toast, showToast } = useToast();
  const addTo = useAddToPlaylist(showToast);

  if (state.status === "loading") return <SearchSkeleton kind={kind} />;

  if (state.status === "error") {
    return (
      <Blank title="搜索失败" text={`${provider.name}：${state.message}`}>
        <Button title="重试" onPress={retry} />
      </Blank>
    );
  }

  const { items, cursor, more } = state;
  if (items.length === 0) {
    return <Blank title={`没有找到“${query}”`} text={"换个关键词，\n或切换到其他音源试试。"} />;
  }

  const listProps = {
    keyboardDismissMode: "on-drag",
    keyboardShouldPersistTaps: "handled",
    onEndReached: () => {
      // 失败后由用户点击重试，不自动反复请求
      if (more === "idle") void loadMore();
    },
    onEndReachedThreshold: 0.5,
    ListFooterComponent: <LoadMore status={more} end={!cursor} onRetry={loadMore} />,
  } as const;

  if (kind === "playlist") {
    return (
      <PlaylistGrid
        playlists={items}
        detail={playlistDetail}
        contentContainerClassName="pt-2 pb-safe"
        {...listProps}
      />
    );
  }

  return (
    <View className="flex-1">
      <FlatList
        data={items}
        keyExtractor={entityKey}
        contentContainerClassName="pb-safe"
        // 滚动时收回展开的行
        onScrollBeginDrag={closeSwipeRow}
        renderItem={({ item }) => (
          <TrackRow
            track={item}
            current={track !== undefined && entityKey(track) === entityKey(item)}
            showSource={item.ref.providerId !== provider.id}
            onPress={() => playTrack(item)}
            onAddToPlaylist={() => addTo.add(item)}
          />
        )}
        {...listProps}
      />
      <Toast toast={toast} />
      {addTo.sheets}
    </View>
  );
}

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");

/** 如：62 首 · 小满 */
function playlistDetail({ subtitle, playlist }: ContentEntity) {
  const count = playlist?.trackCount ? `${playlist.trackCount} 首` : undefined;
  return join(count, playlist?.author || subtitle);
}

function SearchSkeleton({ kind }: { kind: SearchKind }) {
  return (
    <View className="flex-1 overflow-hidden" aria-busy aria-label="搜索中">
      {kind === "playlist" ? (
        <View className="pt-2">
          <PlaylistGridSkeleton />
        </View>
      ) : (
        Array.from({ length: 12 }, (_, i) => (
          <View key={i} className="row min-h-16 shrink-0 gap-3 px-gutter py-2">
            <Skeleton className="size-12" />
            <View className="flex-1 gap-2.5">
              <Skeleton className="h-4 w-11/20" />
              <Skeleton className="h-3 w-7/20" />
            </View>
          </View>
        ))
      )}
    </View>
  );
}
