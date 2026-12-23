import type { BottomTabBarProps } from "expo-router/js-tabs";
import type { LucideIcon } from "lucide-react-native";
import House from "lucide-react-native/icons/house";
import ListMusic from "lucide-react-native/icons/list-music";
import User from "lucide-react-native/icons/user";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";
import { MiniPlayer } from "./mini-player";

const icons: Record<string, LucideIcon> = { index: House, playlists: ListMusic, mine: User };

/** 底部：迷你播放栏 + 标签栏 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  return (
    <View className="border-t border-border bg-background pb-safe">
      <MiniPlayer />
      <View className="flex-row" role="tablist" aria-label="主导航">
        {state.routes.map((route, index) => {
          const active = index === state.index;
          const color = active ? "text-primary" : "text-muted-foreground";

          function press() {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!active && !event.defaultPrevented) navigateToTab(route.key);
          }

          return (
            <Pressable
              key={route.key}
              role="tab"
              aria-selected={active}
              className="min-h-13 flex-1 center gap-0.5 active:opacity-55"
              onPress={press}
            >
              <Icon as={icons[route.name]} className={color} />
              <Text className={cn("text-label", color, active && "font-semibold")}>
                {descriptors[route.key].options.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
