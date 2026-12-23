import type { ReactNode } from "react";
import { Text, View } from "react-native";

type BlankProps = {
  title?: string;
  text?: string;
  /** 按钮 */
  children?: ReactNode;
};

/** 整页的空状态、错误状态 */
export function Blank({ title, text, children }: BlankProps) {
  return (
    <View className="flex-1 center gap-2 px-10 pb-12">
      {title ? (
        <Text accessibilityRole="header" className="text-center text-nav text-foreground">
          {title}
        </Text>
      ) : null}
      {text ? (
        <Text className="text-center text-[15px] leading-[23px] text-muted-foreground">{text}</Text>
      ) : null}
      {children ? <View className="mt-3">{children}</View> : null}
    </View>
  );
}
