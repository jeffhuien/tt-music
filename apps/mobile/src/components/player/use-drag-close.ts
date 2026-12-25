import { useEffect, useRef, useState } from "react";
import { PanResponder, useWindowDimensions } from "react-native";
import { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

/** 手指要先往下移这么多，才算开始拖动页面，避免误碰 */
const START = 10;
/** 松手时拖过屏幕高度的这个比例就关闭 */
const CLOSE_RATIO = 0.25;
/** 松手时向下的速度（像素/毫秒）超过这个值，距离不够也关闭 */
const CLOSE_VELOCITY = 0.8;

/**
 * 播放页往下拖动关闭：页面跟着手指移动，松手时拖得够远或够快就调用 onClose，否则弹回。
 * 把 handlers 放在允许拖动的区域上；歌词滚动区域和进度条不放，它们的手势就不会被抢走。
 */
export function useDragClose(onClose: () => void) {
  const { height } = useWindowDimensions();
  const offset = useSharedValue(0);
  // PanResponder 只创建一次，用 ref 读到最新的屏幕高度和关闭方法
  const latest = useRef({ height, onClose });
  useEffect(() => {
    latest.current = { height, onClose };
  });

  // latest 只在手势回调里读（松手时），不是渲染时
  // oxlint-disable-next-line react/refs
  const [{ panHandlers }] = useState(() =>
    PanResponder.create({
      // 以向下的竖直滑动为主才接手，左右滑动留给封面页 / 歌词页切换
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => dy > START && dy > Math.abs(dx) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dy }) => {
        offset.value = Math.max(0, dy);
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        const screen = latest.current;
        if (dy > screen.height * CLOSE_RATIO || vy > CLOSE_VELOCITY) {
          // 页面随系统的退出动画一起滑出去，位置是接着手指的，不会跳
          screen.onClose();
          offset.value = withTiming(screen.height, { duration: 250 });
        } else {
          offset.value = withTiming(0, { duration: 200 });
        }
      },
      onPanResponderTerminate: () => {
        offset.value = withTiming(0, { duration: 200 });
      },
    }),
  );

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return { handlers: panHandlers, style };
}
