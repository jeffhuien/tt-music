import type { LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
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

/** 原地缩小并淡出。不移动，免得压到旁边的内容 */
const shrinkAway = new Keyframe({
  from: { opacity: 1, transform: [{ scale: 1 }] },
  to: { opacity: 0, transform: [{ scale: 0.88 }] },
});

type ToastContent = { text: string; icon?: LucideIcon };
type ToastState = ToastContent & { id: number };

/** 短暂提示。显示期间再次调用时换成新内容，重新计时 */
export function useToast() {
  const [toast, setToast] = useState<ToastState>();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), DURATION);
    return () => clearTimeout(timer);
  }, [toast]);

  return {
    toast,
    showToast: (content: ToastContent) =>
      setToast((previous) => ({ ...content, id: (previous?.id ?? 0) + 1 })),
  };
}

/** 浮在父元素底部居中，不影响布局，也不挡点击 */
export function Toast({ toast }: { toast: ToastState | undefined }) {
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      // 高度固定：否则内容移除时高度变成 0，正在消失的气泡会往下跳
      className="absolute inset-x-0 bottom-2 h-12 items-center justify-end"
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
  );
}

/** 换内容时：气泡弹一下，旧文字向上滑出，新文字从下方滑入 */
function Bubble({ id, text, icon }: ToastState) {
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
        className="overflow-hidden rounded-control bg-raised px-5 py-2.5"
      >
        {/* 整个气泡出现、消失时，文字跟着一起动，不单独滑入滑出 */}
        <LayoutAnimationConfig skipEntering skipExiting>
          <Animated.View
            key={id}
            entering={FadeInDown.duration(180)}
            exiting={FadeOutUp.duration(140)}
            className="row gap-2"
          >
            {icon ? <Icon as={icon} className="size-4.5 text-primary" /> : null}
            <Text className="text-[14px] leading-5 text-foreground">{text}</Text>
          </Animated.View>
        </LayoutAnimationConfig>
      </Animated.View>
    </Animated.View>
  );
}
