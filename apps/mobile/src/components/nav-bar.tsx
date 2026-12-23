import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import { Pressable, Text, View } from "react-native";

import { Icon } from "./icon";

/** 二级页面顶部：返回按钮 + 居中标题 */
export function NavBar({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View className="row min-h-13 px-2">
      <Pressable
        role="button"
        aria-label="返回"
        className="size-hit center active:opacity-55"
        // 直接从链接打开时没有上一页，回到首页
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      >
        <Icon as={ChevronLeft} />
      </Pressable>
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
