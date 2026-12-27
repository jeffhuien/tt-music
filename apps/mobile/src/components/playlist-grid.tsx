import type { ContentEntity } from "@repo/core";
import { FlatList, type FlatListProps, Text, useWindowDimensions, View } from "react-native";

import { cn } from "@/lib/cn";
import { LIST_WINDOW } from "@/lib/list-window";
import { entityKey } from "@/music/use-pages";

import { Cover } from "./cover";
import { EntityLink } from "./entity-link";
import { Skeleton } from "./skeleton";

const GUTTER = 20;
const GAP = 14;

type PlaylistGridProps = Omit<
  FlatListProps<ContentEntity>,
  "data" | "renderItem" | "numColumns" | "keyExtractor"
> & {
  playlists: ContentEntity[];
  /** 标题下面的一行小字 */
  detail?: (playlist: ContentEntity) => string;
};

/** 歌单卡片网格，首页、搜索共用。手机两列，平板按宽度增加 */
export function PlaylistGrid({ playlists, detail, ...props }: PlaylistGridProps) {
  const { width } = useWindowDimensions();
  const columns = Math.max(2, Math.floor((width - GUTTER * 2 + GAP) / 200));
  const itemWidth = (width - GUTTER * 2 - GAP * (columns - 1)) / columns;

  return (
    <FlatList
      // 列数变化时 FlatList 要求重新创建
      key={columns}
      data={playlists}
      keyExtractor={entityKey}
      numColumns={columns}
      windowSize={LIST_WINDOW}
      columnWrapperStyle={{ gap: GAP, paddingHorizontal: GUTTER }}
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
          {detail ? (
            <Text numberOfLines={1} className="mt-0.5 text-sub text-muted-foreground">
              {detail(item)}
            </Text>
          ) : null}
        </EntityLink>
      )}
      {...props}
    />
  );
}

export function PlaylistGridSkeleton() {
  return [0, 1, 2].map((row) => (
    <View key={row} className="mb-5 flex-row gap-3.5 px-gutter">
      {[0, 1].map((i) => (
        <View key={i} className="flex-1">
          <Skeleton className="aspect-square" />
          <Skeleton className="mt-3 h-4 w-4/5" />
        </View>
      ))}
    </View>
  ));
}
