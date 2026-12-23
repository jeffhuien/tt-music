import type { ContentEntity, Provider } from "@repo/core";
import { Link } from "expo-router";
import { FlatList, Pressable, Text, useWindowDimensions, View } from "react-native";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { cn } from "@/lib/cn";
import { entityKey, useHomeFeed } from "@/music/use-home-feed";

import { HomeSkeleton } from "./home-skeleton";

const GUTTER = 20;
const GAP = 14;

/** 一个音源的排行榜和推荐歌单，下滑加载更多 */
export function HomeFeed({ provider }: { provider: Provider }) {
  const { state, retry, loadMore } = useHomeFeed(provider);
  const { width } = useWindowDimensions();
  // 手机两列，平板按宽度增加
  const columns = Math.max(2, Math.floor((width - GUTTER * 2 + GAP) / 200));
  const itemWidth = (width - GUTTER * 2 - GAP * (columns - 1)) / columns;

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
    <FlatList
      // 列数变化时 FlatList 要求重新创建
      key={columns}
      data={playlists}
      keyExtractor={entityKey}
      numColumns={columns}
      columnWrapperStyle={{ gap: GAP, paddingHorizontal: GUTTER }}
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
      renderItem={({ item, index }) => (
        <EntityLink
          entity={item}
          className={cn(index >= columns && "mt-5")}
          style={{ width: itemWidth }}
        >
          <Cover url={item.playlist?.artworkUrl} />
          <Text numberOfLines={2} className="mt-2 text-[15px] leading-[21px] text-foreground">
            {item.title}
          </Text>
        </EntityLink>
      )}
      ListFooterComponent={<More status={more} onRetry={loadMore} />}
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

type EntityLinkProps = {
  entity: ContentEntity;
  className?: string;
  style?: { width: number };
  children: React.ReactNode;
};

/** 打开歌单详情。排行榜共用这个页面，由 ref.kind 区分 */
function EntityLink({ entity, className, style, children }: EntityLinkProps) {
  return (
    <Link
      asChild
      href={{
        pathname: "/playlist",
        params: { ref: JSON.stringify(entity.ref), title: entity.title },
      }}
    >
      <Pressable
        className={cn("active:opacity-55", className)}
        style={style}
        aria-label={entity.title}
      >
        {children}
      </Pressable>
    </Link>
  );
}

function More({ status, onRetry }: { status: "idle" | "loading" | "error"; onRetry: () => void }) {
  if (status === "idle") return null;
  if (status === "loading") {
    return <Text className="p-4 text-center text-sub text-muted-foreground">正在加载更多…</Text>;
  }
  return (
    <Pressable role="button" className="min-h-hit center active:opacity-55" onPress={onRetry}>
      <Text className="text-sub text-muted-foreground">加载失败，点击重试</Text>
    </Pressable>
  );
}
