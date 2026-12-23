import { Text, View } from "react-native";

import { BackButton } from "./back-button";

/** 二级页面顶部：返回按钮 + 居中标题 */
export function NavBar({ title }: { title: string }) {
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
      <View className="size-hit" />
    </View>
  );
}
