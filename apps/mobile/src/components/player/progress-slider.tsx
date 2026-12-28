import { useRef, useState } from "react";
import { type GestureResponderEvent, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format-duration";
import { seek, usePlayer, useProgress } from "@/player/player";

/** 秒转成 m:ss */
export const formatSeconds = (seconds: number) => formatDuration(seconds * 1000);

/** 读屏软件每次快进、快退的秒数 */
const STEP = 10;

const breathe = {
  animationName: { from: { opacity: 0 }, to: { opacity: 0.3 } },
  animationDuration: "0.9s",
  animationTimingFunction: "ease-in-out",
  animationIterationCount: "infinite",
  animationDirection: "alternate",
} as const;

type ProgressSliderProps = {
  /** 设置可以按住拖动的范围，和细线在其中的位置 */
  className?: string;
  /** 拖动中的位置，松手后才跳转 */
  dragging: number | undefined;
  onDrag: (position: number | undefined) => void;
};

/**
 * 可以拖动的进度条，播放页和迷你播放栏共用。
 * 系统自带的滑块圆点太大，也不能改，所以自己画。
 */
export function ProgressSlider({ className, dragging, onDrag }: ProgressSliderProps) {
  const { position, duration, loaded } = useProgress();
  const { playing, loading } = usePlayer();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  /** 进度条左端在屏幕上的位置。手指会移出进度条，不能一直用相对位置 */
  const left = useRef(0);
  const active = dragging !== undefined;
  const shown = dragging ?? position;
  const percent = duration > 0 ? Math.min(100, (shown / duration) * 100) : 0;
  const enabled = () => duration > 0 && width > 0;

  const positionAt = ({ nativeEvent }: GestureResponderEvent) =>
    Math.min(1, Math.max(0, (nativeEvent.pageX - left.current) / width)) * duration;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      aria-label="播放进度"
      accessibilityValue={{ text: `${formatSeconds(shown)}，共 ${formatSeconds(duration)}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        const step = nativeEvent.actionName === "increment" ? STEP : -STEP;
        seek(Math.min(duration, Math.max(0, position + step)));
      }}
      className={cn("justify-center", className)}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={enabled}
      onMoveShouldSetResponder={enabled}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        left.current = event.nativeEvent.pageX - event.nativeEvent.locationX;
        onDrag(positionAt(event));
      }}
      onResponderMove={(event) => onDrag(positionAt(event))}
      onResponderRelease={(event) => {
        seek(positionAt(event));
        onDrag(undefined);
      }}
      onResponderTerminate={() => onDrag(undefined)}
    >
      <View
        // 触摸位置要相对外层计算
        pointerEvents="none"
        className={cn("justify-center rounded-full bg-foreground/15", active ? "h-1" : "h-0.5")}
      >
        {/* 从下往上：已下载、等待数据时的呼吸、已播放 */}
        <View
          className="absolute inset-y-0 left-0 rounded-full bg-foreground/30"
          style={{ width: `${loaded * 100}%` }}
        />
        {loading && playing && !reduced ? (
          <Animated.View className="absolute inset-0 rounded-full bg-foreground" style={breathe} />
        ) : null}
        <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        <View
          className={cn(
            "absolute rounded-full bg-primary",
            active ? "-ml-1.5 size-3" : "-ml-1 size-2",
          )}
          style={{ left: `${percent}%` }}
        />
      </View>
    </View>
  );
}
