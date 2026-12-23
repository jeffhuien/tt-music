import Animated, { useReducedMotion } from "react-native-reanimated";

import { cn } from "@/lib/cn";

const pulse = {
  animationName: { to: { opacity: 0.5 } },
  animationDuration: "1.4s",
  animationTimingFunction: "ease-in-out",
  animationIterationCount: "infinite",
  animationDirection: "alternate",
} as const;

/** 加载占位块，用 className 设置大小 */
export function Skeleton({ className }: { className?: string }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      className={cn("rounded-[6px] bg-muted", className)}
      style={reduced ? undefined : pulse}
    />
  );
}
