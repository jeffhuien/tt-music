import type { ContentEntity } from "@repo/core";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format-duration";

import { Cover } from "./cover";
import { Icon } from "./icon";

type TrackRowProps = {
  track: ContentEntity;
  /** 正在播放的歌 */
  current: boolean;
  /** 第二行显示平台名，用于聚合音源 */
  showSource?: boolean;
  onPress: () => void;
  /** 有这个才显示右侧的「更多」按钮 */
  onMore?: () => void;
};

/** 列表里的一首歌，高 64 */
export function TrackRow({ track, current, showSource, onPress, onMore }: TrackRowProps) {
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
      {onMore ? (
        // 单独的按钮，点它不会触发整行的播放；点击区域 48，向右探进页边距
        <Pressable
          role="button"
          aria-label="更多"
          className="-mr-3 size-hit center active:opacity-55"
          onPress={onMore}
        >
          <Icon as={Ellipsis} className="text-muted-foreground" />
        </Pressable>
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
