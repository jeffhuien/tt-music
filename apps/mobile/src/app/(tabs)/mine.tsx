import { Link } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Settings from "lucide-react-native/icons/settings";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { PluginList } from "@/components/plugin-list";
import { Screen } from "@/components/screen";

export default function MineScreen() {
  return (
    <Screen className="pt-safe">
      <ScrollView contentContainerClassName="pb-6">
        <PluginList />
        <Text
          accessibilityRole="header"
          className="px-gutter pt-5 pb-1 text-[15px] leading-6 font-semibold text-foreground"
        >
          应用
        </Text>
        <Link asChild href="/settings">
          <Pressable role="button" className="row min-h-16 gap-3 px-gutter py-2 active:opacity-55">
            <View className="size-hit center rounded-control bg-muted">
              <Icon as={Settings} />
            </View>
            <View className="flex-1">
              <Text className="text-body text-foreground">设置</Text>
              <Text className="text-sub text-muted-foreground">主题色、默认音质、缓存、关于</Text>
            </View>
            <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
          </Pressable>
        </Link>
      </ScrollView>
    </Screen>
  );
}
