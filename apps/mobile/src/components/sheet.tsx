import ChevronLeft from "lucide-react-native/icons/chevron-left";
import X from "lucide-react-native/icons/x";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, Text, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

type SheetProps = {
  title: string;
  /** 标题后面的数量 */
  count?: number;
  /** 高弹层：固定占屏幕 88% 高，内容自己在里面滚动 */
  tall?: boolean;
  /** 标题前的返回按钮，用于弹层里的二级页 */
  onBack?: () => void;
  /** 标题栏上关闭按钮左边的操作 */
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

/** 贴底弹层。需要显示时才渲染 */
export function Sheet({ title, count, tall, onBack, action, onClose, children }: SheetProps) {
  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* 弹层里有输入框时，让弹层跟着键盘上移 */}
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end bg-scrim">
        <Pressable className="fill" aria-label="关闭" onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(220)}
          className={cn("rounded-t-sheet bg-popover pb-safe", tall ? "h-[88%]" : "max-h-[72%]")}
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
              <Text accessibilityRole="header" className="text-nav text-foreground">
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
              onPress={onClose}
            >
              <Icon as={X} />
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
