import type { ContentEntity } from "@repo/core";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format-duration";

import { Cover } from "./cover";

type TrackRowProps = {
  track: ContentEntity;
  /** 正在播放的歌 */
  current: boolean;
  /** 第二行显示平台名，用于聚合音源 */
  showSource?: boolean;
  onPress: () => void;
};

/** 列表里的一首歌，高 64 */
export function TrackRow({ track, current, showSource, onPress }: TrackRowProps) {
  const { title, subtitle, metadata } = track;
  const artists = metadata?.artists.join("、") || subtitle;
  const duration = metadata?.durationMs ?? track.durationMs;
  // 聚合音源的 subtitle 里带有平台名
  const text =
    showSource && subtitle
      ? subtitle
      : [artists, metadata?.album?.title].filter(Boolean).join(" · ");

  return (
    <Pressable
      role="button"
      aria-label={current ? `${title}，正在播放` : title}
      className="row h-16 gap-3 px-gutter active:opacity-55"
      onPress={onPress}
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
