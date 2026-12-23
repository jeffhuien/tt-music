import { Pressable, ScrollView, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { providerKey } from "@/music/providers";
import type { Provider } from "@/music/types";

type SourceTabsProps = {
  providers: Provider[];
  selected: Provider;
  onSelect: (provider: Provider) => void;
};

/** 音源切换，首页、搜索共用 */
export function SourceTabs({ providers, selected, onSelect }: SourceTabsProps) {
  return (
    // ScrollView 默认会撑满或被压缩，套一层让高度跟随内容
    <View className="shrink-0">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-6 px-gutter"
        role="tablist"
        aria-label="音源"
      >
        {providers.map((provider) => {
          const active = provider === selected;
          return (
            <Pressable
              key={providerKey(provider)}
              role="tab"
              aria-selected={active}
              className="min-h-hit center active:opacity-55"
              onPress={() => onSelect(provider)}
            >
              <Text
                className={cn(
                  "text-body text-muted-foreground",
                  active && "font-semibold text-foreground",
                )}
              >
                {provider.name}
              </Text>
              {active ? (
                <View className="absolute inset-x-0 bottom-2 h-0.5 rounded-full bg-primary" />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
