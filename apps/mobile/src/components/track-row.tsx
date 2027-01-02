import type { ContentEntity } from "@repo/core";
import Check from "lucide-react-native/icons/check";
import Heart from "lucide-react-native/icons/heart";
import HeartOff from "lucide-react-native/icons/heart-off";
import ListPlus from "lucide-react-native/icons/list-plus";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format-duration";
import { useIsLiked } from "@/music/liked";
import { useCached } from "@/player/audio-cache";
import { usePlayer } from "@/player/player";
import { qualityTag } from "@/player/quality";

import { CheckCircle } from "./check-circle";
import { Cover } from "./cover";
import { Icon } from "./icon";
import { closeSwipeRow, SwipeRow } from "./swipe-row";
import { toggleLiked } from "./toggle-liked";

type TrackRowProps = {
  track: ContentEntity;
  /** 正在播放的歌 */
  current: boolean;
  /** 第二行显示平台名，用于聚合音源 */
  showSource?: boolean;
  onPress: () => void;
  /** 「我喜欢」里每首都喜欢，不用再标小爱心 */
  hideLiked?: boolean;
  /** 有这个，行才能左滑，露出「喜欢」和「加入歌单」 */
  onAddToPlaylist?: () => void;
  /** 有这个，左滑时再多一个「删除」（本地歌单、播放历史里的歌） */
  onRemove?: () => void;
  /** 只在多选时传：左侧显示勾选框，不能左滑 */
  checked?: boolean;
  onLongPress?: () => void;
};

/** 列表里的一首歌，高 64。有 onAddToPlaylist 且不在多选时可以左滑 */
export function TrackRow({
  track,
  current,
  showSource,
  hideLiked,
  onPress,
  onAddToPlaylist,
  onRemove,
  checked,
  onLongPress,
}: TrackRowProps) {
  const selecting = checked !== undefined;
  const liked = useIsLiked(track);
  // 手指按下的横坐标：横向滑动过再松手不算点击，否则多选时滑一下就会翻转勾选
  const pressX = useRef(0);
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
      role={selecting ? "checkbox" : "button"}
      aria-checked={checked}
      aria-label={current ? `${title}，正在播放` : title}
      className="row h-16 gap-3 px-gutter active:opacity-55"
      onPressIn={(e) => {
        pressX.current = e.nativeEvent.pageX;
      }}
      onPress={(e) => {
        if (Math.abs(e.nativeEvent.pageX - pressX.current) > 10) return;
        // 有展开的行时，点歌曲只用来收回，不播放
        if (!closeSwipeRow()) onPress();
      }}
      onLongPress={onLongPress}
    >
      {selecting ? <CheckCircle checked={checked} /> : null}
      <View>
        <Cover url={metadata?.artworkUrl} className="size-12 rounded-lg" />
        {current ? (
          <View className="fill center rounded-lg bg-scrim">
            <Bars />
          </View>
        ) : null}
      </View>
      <View className="flex-1">
        <Text
          numberOfLines={1}
          className={cn(
            "text-body",
            current ? "font-bold text-primary" : "font-medium text-foreground",
          )}
        >
          {title}
        </Text>
        <View className="row">
          <CachedMark track={track} />
          <QualityTag track={track} />
          {text ? (
            <Text numberOfLines={1} className="shrink text-sub text-muted-foreground">
              {text}
            </Text>
          ) : null}
        </View>
      </View>
      <View className="row gap-1">
        {liked && !hideLiked ? (
          <View aria-label="已喜欢">
            <Icon as={Heart} solid className="size-3 text-primary" />
          </View>
        ) : null}
        {duration ? (
          <Text className="text-label text-muted-foreground tabular-nums">
            {formatDuration(duration)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );

  if (!onAddToPlaylist || selecting) return row;

  return (
    <SwipeRow
      actions={[
        {
          label: liked ? "取消喜欢" : "喜欢",
          icon: liked ? HeartOff : Heart,
          soft: true,
          onPress: () => {
            closeSwipeRow();
            toggleLiked(track);
          },
        },
        {
          label: "加入歌单",
          icon: ListPlus,
          onPress: () => {
            closeSwipeRow();
            onAddToPlaylist();
          },
        },
        ...(onRemove ? [{ label: "删除", icon: Trash2, danger: true, onPress: onRemove }] : []),
      ]}
    >
      {row}
    </SwipeRow>
  );
}

/** 已缓存：绿色填充对勾 */
function CachedMark({ track }: { track: ContentEntity }) {
  const { wanted } = usePlayer();
  if (!useCached(track.ref, wanted)) return null;
  return (
    <View aria-label="已缓存" className="mr-1.5 size-3.5 center rounded-full bg-success">
      <Icon as={Check} strokeWidth={4} className="size-2.5 text-background" />
    </View>
  );
}

/** 这首歌最高的音质，无损是灰色，更高的是金色 */
function QualityTag({ track }: { track: ContentEntity }) {
  const tag = qualityTag(track);
  if (!tag) return null;
  return (
    <View className={cn("mr-1.5 rounded px-1", tag.top ? "bg-gold-muted" : "bg-foreground/8")}>
      <Text
        className={cn(
          "text-[10px] leading-[15px] font-semibold",
          tag.top ? "text-gold" : "text-muted-foreground",
        )}
      >
        {tag.label}
      </Text>
    </View>
  );
}

const BAR_MAX = 14;
const BAR_MIN = 4;
/** 三条竖线的起始高度和跳动周期（毫秒），错开后看起来不整齐划一 */
const BARS = [
  { from: 6, duration: 520 },
  { from: BAR_MAX, duration: 440 },
  { from: 8, duration: 600 },
];

/** “正在播放”的三条竖线：播放时上下跳动，暂停时停在当前高度 */
export function Bars() {
  const { playing } = usePlayer();
  return (
    <View className="h-3.5 w-4 flex-row items-end gap-0.5">
      {BARS.map((bar, i) => (
        <Bar key={i} {...bar} playing={playing} />
      ))}
    </View>
  );
}

function Bar({ from, duration, playing }: { from: number; duration: number; playing: boolean }) {
  const reduced = useReducedMotion();
  const height = useSharedValue(from);
  const style = useAnimatedStyle(() => ({ height: height.get() }));

  useEffect(() => {
    if (!playing || reduced) {
      cancelAnimation(height);
      return;
    }
    const to = from > (BAR_MAX + BAR_MIN) / 2 ? BAR_MIN : BAR_MAX;
    height.set(
      withRepeat(withTiming(to, { duration, easing: Easing.inOut(Easing.ease) }), -1, true),
    );
    return () => cancelAnimation(height);
  }, [playing, reduced, from, duration, height]);

  return <Animated.View className="flex-1 bg-white" style={style} />;
}
