import { useRef } from "react";
import {
  type LayoutRectangle,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { cn } from "@/lib/cn";
import { providerKey } from "@/music/providers";

type Source = { pluginId: string; id: string; name: string };

type SourceTabsProps<T extends Source> = {
  providers: T[];
  selected: T;
  onSelect: (provider: T) => void;
};

/** 音源切换，搜索、导入歌单共用。首页用 home/source-switch.tsx */
export function SourceTabs<T extends Source>({
  providers,
  selected,
  onSelect,
}: SourceTabsProps<T>) {
  const scroll = useRef<ScrollViewInstance>(null);
  const { width: screenWidth } = useWindowDimensions();
  const positioned = useRef(false);

  /** 打开页面时，选中的音源可能在屏幕外，把它滚动到中间。之后不再自动滚动 */
  function position({ x, width }: LayoutRectangle) {
    if (positioned.current) return;
    positioned.current = true;
    scroll.current?.scrollTo({ x: Math.max(0, x + width / 2 - screenWidth / 2), animated: false });
  }

  return (
    // ScrollView 默认会撑满或被压缩，套一层让高度跟随内容
    <View className="shrink-0">
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        // 键盘弹出时，点一下就能切换，而不是只收起键盘
        keyboardShouldPersistTaps="handled"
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
              onLayout={active ? (event) => position(event.nativeEvent.layout) : undefined}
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
