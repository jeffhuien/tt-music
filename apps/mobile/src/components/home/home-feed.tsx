import type { ContentEntity, Provider } from "@repo/core";
import { FlatList, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { EntityLink } from "@/components/entity-link";
import { LoadMore } from "@/components/load-more";
import { PlaylistGrid } from "@/components/playlist-grid";
import { useHomeFeed } from "@/music/use-home-feed";
import { entityKey } from "@/music/use-pages";

import { HomeSkeleton } from "./home-skeleton";

/** 一个音源的排行榜和推荐歌单，下滑加载更多 */
export function HomeFeed({ provider }: { provider: Provider }) {
  const { state, retry, loadMore } = useHomeFeed(provider);

  if (state.status === "loading") return <HomeSkeleton />;

  if (state.status === "error") {
    return (
      <Blank title="加载失败" text={`没能从 ${provider.name} 获取推荐内容，\n请检查网络后重试。`}>
        <Button title="重试" onPress={retry} />
      </Blank>
    );
  }

  const { charts, playlists, more } = state;
  if (charts.length === 0 && playlists.length === 0) return <Blank title="暂无推荐内容" />;

  return (
    <PlaylistGrid
      playlists={playlists}
      contentContainerClassName="pb-6"
      showsVerticalScrollIndicator={false}
      onEndReached={() => {
        // 失败后由用户点击重试，不自动反复请求
        if (more === "idle") void loadMore();
      }}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={
        <>
          {charts.length > 0 ? <Charts items={charts} /> : null}
          {playlists.length > 0 || more !== "idle" ? <Heading>推荐歌单</Heading> : null}
        </>
      }
      ListFooterComponent={<LoadMore status={more} onRetry={loadMore} />}
    />
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="px-gutter pt-5 pb-3 text-heading text-foreground">
      {children}
    </Text>
  );
}

const chartArtwork = ({ chart, playlist }: ContentEntity) =>
  chart?.artworkUrl ?? playlist?.artworkUrl;

function Charts({ items }: { items: ContentEntity[] }) {
  return (
    <>
      <Heading>排行榜</Heading>
      <FlatList
        horizontal
        data={items}
        keyExtractor={entityKey}
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-3 px-gutter"
        renderItem={({ item }) => (
          <EntityLink entity={item} className="w-26">
            <Cover url={chartArtwork(item)} />
            {/* 榜单封面上本来就有榜名，没有封面时才补上文字 */}
            {chartArtwork(item) ? null : (
              <View className="fill center p-2">
                <Text numberOfLines={2} className="text-center text-body text-foreground">
                  {item.title}
                </Text>
              </View>
            )}
          </EntityLink>
        )}
      />
    </>
  );
}
