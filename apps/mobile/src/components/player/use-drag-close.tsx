import type { ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import { GestureDetector, GestureStateManager, usePanGesture } from "react-native-gesture-handler";
import {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/** 手指要先往下移这么多，才算开始拖动页面，避免误碰 */
const START = 10;
/** 松手时拖过屏幕高度的这个比例就关闭 */
const CLOSE_RATIO = 0.25;
/** 松手时向下的速度（像素/秒）超过这个值，距离不够也关闭 */
const CLOSE_VELOCITY = 800;

type DragClose = {
  /** 页面往下移了多少，所有拖动区域共用 */
  offset: SharedValue<number>;
  height: number;
  onClose: () => void;
};

/**
 * 播放页往下拖动关闭：页面跟着手指移动，松手时拖得够远或够快就调用 onClose，否则弹回。
 * 手势在 UI 线程里算，不经过 JS，JS 忙的时候也不会卡。
 * 用 style 包住整个页面，再把允许拖动的区域用 DragZone 包起来；歌词滚动区域和进度条不包，它们的手势就不会被抢走。
 */
export function useDragClose(onClose: () => void) {
  const { height } = useWindowDimensions();
  const offset = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return { style, drag: { offset, height, onClose } satisfies DragClose };
}

/** 一块可以往下拖关闭的区域 */
export function DragZone({ drag, children }: { drag: DragClose; children: ReactNode }) {
  const { offset, height, onClose } = drag;
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const gesture = usePanGesture({
    // 以向下的竖直滑动为主才接手，左右滑动留给封面页 / 歌词页切换
    manualActivation: true,
    onTouchesDown: (e) => {
      "worklet";
      startX.set(e.allTouches[0].absoluteX);
      startY.set(e.allTouches[0].absoluteY);
    },
    onTouchesMove: (e) => {
      "worklet";
      const dx = e.allTouches[0].absoluteX - startX.get();
      const dy = e.allTouches[0].absoluteY - startY.get();
      if (dy > START && dy > Math.abs(dx) * 2) {
        GestureStateManager.activate(e.handlerTag);
      } else if (dy < -START) {
        GestureStateManager.fail(e.handlerTag);
      }
    },
    onUpdate: (e) => {
      "worklet";
      offset.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      "worklet";
      if (e.translationY > height * CLOSE_RATIO || e.velocityY > CLOSE_VELOCITY) {
        // 页面随系统的退出动画一起滑出去，位置是接着手指的，不会跳
        scheduleOnRN(onClose);
        offset.set(withTiming(height, { duration: 250 }));
      } else {
        offset.set(withTiming(0, { duration: 200 }));
      }
    },
    onFinalize: (e) => {
      "worklet";
      // 手势被打断（没走到松手）时弹回
      if (e.canceled) offset.set(withTiming(0, { duration: 200 }));
    },
  });

  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}
