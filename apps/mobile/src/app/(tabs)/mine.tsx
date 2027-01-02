import { type Href, Link } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import History from "lucide-react-native/icons/history";
import Settings from "lucide-react-native/icons/settings";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { PluginList } from "@/components/plugin-list";
import { Screen } from "@/components/screen";

export default function MineScreen() {
  return (
    <Screen className="pt-safe">
      <ScrollView contentContainerClassName="pb-6">
        <MineLink href="/history" icon={History} title="播放历史" text="最近听过的歌" />
        <PluginList />
        <Text
          accessibilityRole="header"
          className="px-gutter pt-5 pb-1 text-[15px] leading-6 font-semibold text-foreground"
        >
          应用
        </Text>
        <MineLink
          href="/settings"
          icon={Settings}
          title="设置"
          text="主题色、默认音质、缓存、关于"
        />
      </ScrollView>
    </Screen>
  );
}

type MineLinkProps = { href: Href; icon: LucideIcon; title: string; text: string };

function MineLink({ href, icon, title, text }: MineLinkProps) {
  return (
    <Link asChild href={href}>
      <Pressable role="button" className="row min-h-16 gap-3 px-gutter py-2 active:opacity-55">
        <View className="size-hit center rounded-control bg-muted">
          <Icon as={icon} />
        </View>
        <View className="flex-1">
          <Text className="text-body text-foreground">{title}</Text>
          <Text className="text-sub text-muted-foreground">{text}</Text>
        </View>
        <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
      </Pressable>
    </Link>
  );
}
