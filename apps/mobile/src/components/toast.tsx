import type { LucideIcon } from "lucide-react-native";
import { useEffect, useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeOutUp,
  Keyframe,
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Icon } from "./icon";

const DURATION = 1500;
/**
 * 提示底边到系统手势条的距离，所有页面都一样。
 * 这是能同时避开标签栏、迷你播放栏和播放页进度条的最低位置，这些地方变高时要跟着改
 */
const BOTTOM = 152;

/** 原地缩小并淡出。不移动，免得压到旁边的内容 */
const shrinkAway = new Keyframe({
  from: { opacity: 1, transform: [{ scale: 1 }] },
  to: { opacity: 0, transform: [{ scale: 0.88 }] },
});

type ToastContent = {
  text: string;
  icon?: LucideIcon;
  /** 图标用实心的 */
  solid?: boolean;
};
type ToastState = ToastContent & { id: number };

// 全局只有一个提示，在任何地方都能调用 showToast，切换页面时也不会消失
let current: ToastState | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function update(next: ToastState | undefined) {
  current = next;
  for (const listener of listeners) listener();
}

/** 短暂提示。显示期间再次调用时换成新内容，重新计时 */
export function showToast(content: ToastContent) {
  clearTimeout(timer);
  timer = setTimeout(() => update(undefined), DURATION);
  update({ ...content, id: (current?.id ?? 0) + 1 });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 显示提示的地方，只在根布局放一个。不影响布局，也不挡点击 */
export function ToastHost() {
  const toast = useSyncExternalStore(
    subscribe,
    () => current,
    () => undefined,
  );
  return (
    <View pointerEvents="none" className="absolute inset-x-0 bottom-0 pb-safe">
      <View
        accessibilityLiveRegion="polite"
        // 高度固定：否则内容移除时高度变成 0，正在消失的气泡会往下跳
        className="h-12 items-center justify-end"
        style={{ marginBottom: BOTTOM }}
      >
        {toast ? (
          // 从下方弹起
          <Animated.View
            entering={FadeInDown.springify().damping(16).stiffness(260)}
            exiting={shrinkAway.duration(200)}
          >
            <Bubble {...toast} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/** 换内容时：气泡弹一下，旧文字向上滑出，新文字从下方滑入 */
function Bubble({ id, text, icon, solid }: ToastState) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  useEffect(() => {
    // 第一次出现已经有弹起动画
    if (id === 1) return;
    scale.set(
      withSequence(
        withTiming(1.1, { duration: 90 }),
        withSpring(1, { damping: 9, stiffness: 320 }),
      ),
    );
  }, [id, scale]);

  return (
    <Animated.View style={style}>
      <Animated.View
        // 文字长短不同时，宽度平滑变化
        layout={LinearTransition.duration(160)}
        className="overflow-hidden rounded-control border border-input bg-raised px-5 py-2.5"
      >
        {/* 整个气泡出现、消失时，文字跟着一起动，不单独滑入滑出 */}
        <LayoutAnimationConfig skipEntering skipExiting>
          <Animated.View
            key={id}
            entering={FadeInDown.duration(180)}
            exiting={FadeOutUp.duration(140)}
            className="row gap-2"
          >
            {icon ? <Icon as={icon} solid={solid} className="size-4.5 text-primary" /> : null}
            <Text className="text-[14px] leading-5 text-foreground">{text}</Text>
          </Animated.View>
        </LayoutAnimationConfig>
      </Animated.View>
    </Animated.View>
  );
}
