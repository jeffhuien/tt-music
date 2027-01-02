import type { LucideIcon } from "lucide-react-native";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

// 没用手势库自带的 ReanimatedSwipeable：它每行要建两个手势、十几个动画变量，
// 歌曲列表滑几屏就多占约 100 MB。这里只支持向左滑，每行一个手势，按钮在滑动时才创建。

/** 每个按钮的宽度，和下面的 w-14 一致 */
const ACTION_WIDTH = 56;
/** 「删除」和前面的按钮隔开这么多，免得误点，和下面的 w-2 一致 */
const DANGER_GAP = 8;
/** 手指移动 2，按钮移动 1 */
const FRICTION = 2;
/** 松手时按钮移动超过这么多，就展开或收回 */
const THRESHOLD = 40;
/** 松手时按速度多算一段距离，快速一划也能展开 */
const TOSS = 0.05;
const SLIDE = { duration: 200, easing: Easing.out(Easing.cubic) };

type Row = { close: () => void };

// 同一时间只有一行是展开的，记在这里；换一行展开、滚动、点别处时由 closeSwipeRow 收回
let opened: Row | undefined;

/** 收回已展开的行。返回之前有没有展开的行，点击行时用它判断：有的话这次点击只用来收回 */
export function closeSwipeRow() {
  const row = opened;
  opened = undefined;
  row?.close();
  return row !== undefined;
}

export type SwipeAction = {
  label: string;
  icon: LucideIcon;
  /** 删除等有破坏性的操作用红色，否则用主题色 */
  danger?: boolean;
  /** 浅底，和旁边主题色的按钮分得开 */
  soft?: boolean;
  onPress: () => void;
};

type SwipeRowProps = {
  /** 向左滑动后盖上来的按钮，从左到右排开，删除这类破坏性操作放最右；每个宽 56、高度占满行高，图标在上、文字在下 */
  actions: SwipeAction[];
  children: ReactNode;
};

function ActionButton({ label, icon, danger, soft, onPress }: SwipeAction) {
  const color = danger ? "text-background" : soft ? "text-primary" : "text-primary-foreground";
  return (
    <Pressable
      role="button"
      className={cn(
        "w-14 items-center justify-center gap-1 active:opacity-55",
        danger ? "bg-destructive" : soft ? "bg-primary/14" : "bg-primary",
      )}
      onPress={onPress}
    >
      <Icon as={icon} className={cn("size-5", color)} />
      <Text className={cn("text-label font-semibold", color)}>{label}</Text>
    </Pressable>
  );
}

/** 向左滑动，操作按钮从右边盖上来；行本身不动，还看得到是哪一首。按钮高度跟随行高；行从列表里删除时淡出 */
export function SwipeRow({ actions, children }: SwipeRowProps) {
  const gap = actions.length > 1 && actions.some(({ danger }) => danger) ? DANGER_GAP : 0;
  const width = actions.length * ACTION_WIDTH + gap;
  /** 按钮的位置：0 是收回（在右边屏幕外），-width 是展开 */
  const offset = useSharedValue(0);
  const start = useSharedValue(0);
  // 开始滑动时创建按钮，完全收回后移除
  const [active, setActive] = useState(false);

  const [row] = useState<Row>(() => ({
    close: () =>
      offset.set(
        withTiming(0, SLIDE, (finished) => {
          if (finished) scheduleOnRN(setActive, false);
        }),
      ),
  }));

  // 行被删掉时，不要留下指向它的引用
  useEffect(
    () => () => {
      if (opened === row) opened = undefined;
    },
    [row],
  );

  function onRelease(open: boolean) {
    if (open) {
      if (opened !== row) opened?.close();
      opened = row;
      offset.set(withTiming(-width, SLIDE));
    } else {
      if (opened === row) opened = undefined;
      row.close();
    }
  }

  const pan = usePanGesture({
    activeOffsetX: [-10, 10],
    // 手指主要是上下移动时，让给外层列表滚动，不被左滑抢走
    failOffsetY: [-10, 10],
    onActivate: () => {
      "worklet";
      start.set(offset.get());
      scheduleOnRN(setActive, true);
    },
    onUpdate: ({ translationX }) => {
      "worklet";
      offset.set(Math.min(0, Math.max(-width, start.get() + translationX / FRICTION)));
    },
    onDeactivate: ({ translationX, velocityX }) => {
      "worklet";
      const moved = (translationX + TOSS * velocityX) / FRICTION;
      scheduleOnRN(onRelease, start.get() < 0 ? moved < THRESHOLD : moved < -THRESHOLD);
    },
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: width + offset.get() }] }));

  return (
    <Animated.View exiting={FadeOut.duration(180)}>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View className="overflow-hidden">
          {children}
          {active ? (
            // 盖在行上面，要有底色，否则下面的字会从空隙和浅底按钮里透出来
            <Animated.View
              className="absolute inset-y-0 right-0 flex-row bg-background"
              style={style}
            >
              {actions.map((action) => (
                <Fragment key={action.label}>
                  {action.danger && gap > 0 ? <View className="w-2" /> : null}
                  <ActionButton {...action} />
                </Fragment>
              ))}
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
