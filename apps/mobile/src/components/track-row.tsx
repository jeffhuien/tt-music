import type { ContentEntity } from "@repo/core";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format-duration";

import { Cover } from "./cover";
import { closeSwipeRow, SwipeRow } from "./swipe-row";

type TrackRowProps = {
  track: ContentEntity;
  /** 正在播放的歌 */
  current: boolean;
  /** 第二行显示平台名，用于聚合音源 */
  showSource?: boolean;
  onPress: () => void;
  /** 有这个，行才能左滑，露出「加入歌单」 */
  onAddToPlaylist?: () => void;
  /** 有这个，左滑时再多一个「删除」（本地歌单里的歌） */
  onRemove?: () => void;
};

/** 列表里的一首歌，高 64。有 onAddToPlaylist 时可以左滑 */
export function TrackRow({
  track,
  current,
  showSource,
  onPress,
  onAddToPlaylist,
  onRemove,
}: TrackRowProps) {
  const { title, subtitle, metadata } = track;
  const artists = metadata?.artists.join("、") || subtitle;
  const duration = metadata?.durationMs ?? track.durationMs;
  // 聚合音源的 subtitle 里带有平台名
  const text =
    showSource && subtitle
      ? subtitle
      : [artists, metadata?.album?.title].filter(Boolean).join(" · ");

  const row = (
    <Pressable
      role="button"
      aria-label={current ? `${title}，正在播放` : title}
      className="row h-16 gap-3 px-gutter active:opacity-55"
      // 有展开的行时，点歌曲只用来收回，不播放
      onPress={() => {
        if (!closeSwipeRow()) onPress();
      }}
    >
      <Cover url={metadata?.artworkUrl} className="size-12 rounded-[6px]" />
      <View className="flex-1">
        <Text
          numberOfLines={1}
          className={cn("text-body", current ? "font-bold text-primary" : "text-foreground")}
        >
          {title}
        </Text>
        {text ? (
          <Text numberOfLines={1} className="text-sub text-muted-foreground">
            {text}
          </Text>
        ) : null}
      </View>
      {current ? (
        <Bars />
      ) : duration ? (
        <Text className="text-sub text-muted-foreground tabular-nums">
          {formatDuration(duration)}
        </Text>
      ) : null}
    </Pressable>
  );

  if (!onAddToPlaylist) return row;

  return (
    <SwipeRow
      actions={[
        // 按钮上下叠放：第一个在最下面
        ...(onRemove ? [{ label: "删除", danger: true, onPress: onRemove }] : []),
        {
          label: "加入歌单",
          onPress: () => {
            closeSwipeRow();
            onAddToPlaylist();
          },
        },
      ]}
    >
      {row}
    </SwipeRow>
  );
}

/** “正在播放”的三条竖线 */
function Bars() {
  return (
    <View className="h-3.5 w-4 flex-row items-end gap-0.5">
      <View className="h-2/5 flex-1 bg-primary" />
      <View className="h-full flex-1 bg-primary" />
      <View className="h-3/5 flex-1 bg-primary" />
    </View>
  );
}
