import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { BackButton } from "./back-button";

/** 二级页面顶部：返回按钮 + 居中标题，右侧可放一个图标按钮 */
export function NavBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="row min-h-13 px-2">
      <BackButton />
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        className="flex-1 text-center text-nav text-foreground"
      >
        {title}
      </Text>
      <View className="size-hit">{children}</View>
    </View>
  );
}
