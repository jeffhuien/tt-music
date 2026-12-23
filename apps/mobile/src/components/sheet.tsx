import X from "lucide-react-native/icons/x";
import type { ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";

import { Icon } from "./icon";

type SheetProps = {
  title: string;
  /** 标题后面的数量 */
  count?: number;
  onClose: () => void;
  children: ReactNode;
};

/** 贴底弹层。需要显示时才渲染 */
export function Sheet({ title, count, onClose, children }: SheetProps) {
  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-scrim">
        <Pressable className="fill" aria-label="关闭" onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(220)}
          className="max-h-[72%] rounded-t-sheet bg-popover pb-safe"
          aria-modal
        >
          <View className="between pt-2 pr-2 pl-gutter">
            <Text accessibilityRole="header" className="text-nav text-foreground">
              {title}
              {count === undefined ? null : (
                <Text className="font-normal text-muted-foreground"> {count}</Text>
              )}
            </Text>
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
      </View>
    </Modal>
  );
}
