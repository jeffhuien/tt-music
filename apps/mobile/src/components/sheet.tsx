import ChevronLeft from "lucide-react-native/icons/chevron-left";
import X from "lucide-react-native/icons/x";
import { createContext, type ReactNode, use, useRef } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { cn } from "@/lib/cn";

import { Button } from "./button";
import { Icon } from "./icon";

type SheetProps = {
  title: string;
  /** 标题后面的数量，或版本号这类补充信息 */
  count?: number | string;
  /** 高弹层：固定占屏幕 88% 高，内容自己在里面滚动 */
  tall?: boolean;
  /** 不压暗后面的页面，用于边调边看效果的弹层 */
  clear?: boolean;
  /** 标题前的返回按钮，用于弹层里的二级页 */
  onBack?: () => void;
  /** 标题栏上关闭按钮左边的操作 */
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

/** 打开 260 毫秒，结尾减速；关闭 200 毫秒，开头慢、越滑越快 */
const OPEN_MS = 260;
const CLOSE_MS = 200;

const CloseContext = createContext<() => void>(() => {});

/** 给弹层里的内容用：先播关闭动画，播完再调用 onClose */
export const useCloseSheet = () => use(CloseContext);

/** 确认弹层里的「取消」按钮 */
export function SheetCancel() {
  return <Button title="取消" className="flex-1" onPress={useCloseSheet()} />;
}

/**
 * 贴底弹层。需要显示时才渲染。
 * 遮罩淡入、面板滑上来；点遮罩、✕、安卓返回键，或点 SheetCancel，都会先播关闭动画再调用 onClose。
 * 调用方直接把弹层卸载时没有关闭动画。
 * 从一个弹层切到另一个弹层时，不要卸载再挂载（两个窗口交替会闪一下）：
 * 在同一个 Sheet 里换标题和内容，如「加入歌单」→「新建歌单」。
 */
export function Sheet({
  title,
  count,
  tall,
  clear,
  onBack,
  action,
  onClose,
  children,
}: SheetProps) {
  const windowHeight = useWindowDimensions().height;
  // 面板往下移出屏幕的距离，0 表示完全显示；遮罩的透明度跟着它变，两者始终同步
  const height = useSharedValue(windowHeight);
  const offset = useSharedValue(windowHeight);
  const measured = useRef(false);
  const closing = useRef(false);

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(offset.value / height.value, 1),
  }));

  // 第一次量出面板高度后开始打开：此前面板在屏幕外，不会闪一下
  function onPanelLayout({ nativeEvent }: LayoutChangeEvent) {
    height.set(nativeEvent.layout.height);
    if (measured.current) return;
    measured.current = true;
    offset.set(nativeEvent.layout.height);
    offset.set(withTiming(0, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) }));
  }

  function close() {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    offset.set(
      withTiming(
        height.get(),
        { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) scheduleOnRN(onClose);
        },
      ),
    );
  }

  return (
    <Modal
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      {clear ? null : (
        <Animated.View pointerEvents="none" className="fill bg-scrim" style={scrimStyle} />
      )}
      {/* 弹层里有输入框时，让弹层跟着键盘上移 */}
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end">
        <Pressable className="fill" aria-label="关闭" onPress={close} />
        <Animated.View
          style={panelStyle}
          onLayout={onPanelLayout}
          className={cn(
            "rounded-t-sheet bg-popover pb-safe",
            tall ? "h-[88%]" : "max-h-[72%]",
            // 没有压暗时靠阴影和页面分开
            clear && "shadow-[0_-8px_32px_rgba(0,0,0,0.28)]",
          )}
          aria-modal
        >
          <View className="between pt-2 pr-2 pl-gutter">
            <View className="row flex-1">
              {onBack ? (
                <Pressable
                  role="button"
                  aria-label="返回"
                  className="-ml-3 size-hit center active:opacity-55"
                  onPress={onBack}
                >
                  <Icon as={ChevronLeft} />
                </Pressable>
              ) : null}
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                className="shrink text-nav text-foreground"
              >
                {title}
                {count === undefined ? null : (
                  <Text className="font-normal text-muted-foreground"> {count}</Text>
                )}
              </Text>
            </View>
            {action}
            <Pressable
              role="button"
              aria-label="关闭"
              className="size-hit center active:opacity-55"
              onPress={close}
            >
              <Icon as={X} />
            </Pressable>
          </View>
          <CloseContext value={close}>{children}</CloseContext>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
