import type { LucideIcon } from "lucide-react-native";
import { type ReactNode, useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import Swipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { FadeOut, type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

// 同一时间只有一行是展开的，记在这里；换一行展开、滚动、点别处时由 closeSwipeRow 收回
let opened: SwipeableMethods | undefined;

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
  onPress: () => void;
};

type SwipeRowProps = {
  /** 向左滑动后露出的按钮，从左到右排开，删除这类破坏性操作放最右；每个宽 56、高度占满行高，图标在上、文字在下 */
  actions: SwipeAction[];
  children: ReactNode;
};

/**
 * 行下面的按钮。没展开时完全透明：页面转场（淡入等）时行的底色是半透明的，
 * 不隐藏的话，按钮会从行下面透出来
 */
function Actions({ progress, actions }: { progress: SharedValue<number>; actions: SwipeAction[] }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.get() > 0 ? 1 : 0 }));
  return (
    <Animated.View className="flex-row" style={style}>
      {actions.map(({ label, icon, danger, onPress }) => (
        <Pressable
          key={label}
          role="button"
          className={cn(
            "w-14 items-center justify-center gap-1 active:opacity-55",
            danger ? "bg-destructive" : "bg-primary",
          )}
          onPress={onPress}
        >
          <Icon
            as={icon}
            className={cn("size-5", danger ? "text-background" : "text-primary-foreground")}
          />
          <Text
            className={cn(
              "text-label font-semibold",
              danger ? "text-background" : "text-primary-foreground",
            )}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}

/** 向左滑动露出操作按钮的一行。按钮高度跟随行高；行从列表里删除时淡出 */
export function SwipeRow({ actions, children }: SwipeRowProps) {
  const ref = useRef<SwipeableMethods>(null);

  // 行被删掉时，不要留下指向它的引用
  useEffect(
    () => () => {
      if (opened === ref.current) opened = undefined;
    },
    [],
  );

  return (
    <Animated.View exiting={FadeOut.duration(180)}>
      <Swipeable
        ref={ref}
        friction={2}
        rightThreshold={40}
        overshootRight={false}
        onSwipeableWillOpen={() => {
          if (opened !== ref.current) opened?.close();
          opened = ref.current ?? undefined;
        }}
        // 点展开的行时 Swipeable 自己会收回，不经过 closeSwipeRow：这里也要清掉，
        // 否则下一次点歌会被当成「只收回」而吞掉
        onSwipeableWillClose={() => {
          if (opened === ref.current) opened = undefined;
        }}
        renderRightActions={(progress) => <Actions progress={progress} actions={actions} />}
      >
        {/* 行盖在按钮上面，要有底色，否则按钮会透出来 */}
        <View className="bg-background">{children}</View>
      </Swipeable>
    </Animated.View>
  );
}
