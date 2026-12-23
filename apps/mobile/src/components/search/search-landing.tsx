import type { Provider } from "@repo/core";
import Trash2 from "lucide-react-native/icons/trash-2";
import X from "lucide-react-native/icons/x";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";

import { Icon } from "@/components/icon";
import { Skeleton } from "@/components/skeleton";
import { cn } from "@/lib/cn";
import { providerKey } from "@/music/providers";
import { clearSearches, removeSearch, useSearchHistory } from "@/music/search-history";
import { useHotSearch } from "@/music/use-hot-search";

/** 删除后，其余内容滑到新位置 */
const move = LinearTransition.duration(300);

type SearchLandingProps = {
  providers: Provider[];
  /** 优先显示这个音源的热搜 */
  provider: Provider;
  onSearch: (query: string) => void;
};

/** 还没搜索时的内容：上面是搜索历史，下面是热门搜索 */
export function SearchLanding({ providers, provider, onSearch }: SearchLandingProps) {
  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-7 px-gutter pt-4 pb-8"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      <History onSearch={onSearch} />
      <HotSearch
        key={providers.map(providerKey).join()}
        providers={providers}
        provider={provider}
        onSearch={onSearch}
      />
    </ScrollView>
  );
}

function SectionHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="between h-8">
      <Text accessibilityRole="header" className="text-[15px] font-semibold text-foreground">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** 没有历史时整块不显示 */
function History({ onSearch }: { onSearch: (query: string) => void }) {
  const history = useSearchHistory();
  /** 管理状态：点标签是删除，而不是搜索 */
  const [managing, setManaging] = useState(false);
  if (history.length === 0) return null;

  return (
    <Animated.View className="gap-2" exiting={FadeOut.duration(200)} layout={move}>
      <SectionHeader title="搜索历史">
        {managing ? (
          <View className="row -mr-2">
            <TextButton
              title="全部清空"
              onPress={() => {
                clearSearches();
                setManaging(false);
              }}
            />
            <View className="h-3 w-px bg-border" />
            <TextButton title="完成" primary onPress={() => setManaging(false)} />
          </View>
        ) : (
          <Pressable
            role="button"
            aria-label="管理搜索历史"
            hitSlop={8}
            className="-mr-2 size-8 center active:opacity-55"
            onPress={() => setManaging(true)}
          >
            <Icon as={Trash2} className="size-4 text-muted-foreground" />
          </Pressable>
        )}
      </SectionHeader>
      <View className="flex-row flex-wrap gap-2">
        {history.map((query) => (
          <HistoryTag
            key={query}
            text={query}
            managing={managing}
            onPress={() => (managing ? removeSearch(query) : onSearch(query))}
          />
        ))}
      </View>
    </Animated.View>
  );
}

type HistoryTagProps = { text: string; managing: boolean; onPress: () => void };

/** 管理状态下轻轻抖动，右上角显示 × */
function HistoryTag({ text, managing, onPress }: HistoryTagProps) {
  const rotation = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));

  useEffect(() => {
    if (!managing) return;
    // 长的标签转同样角度时两端晃得更厉害，所以角度小一些
    const angle = Math.max(0.5, 2 - text.length * 0.12);
    const swing = withSequence(
      withTiming(angle, { duration: 110 }),
      withTiming(-angle, { duration: 110 }),
    );
    // 错开起始时间，不会整齐划一地晃
    rotation.set(withDelay(Math.random() * 180, withRepeat(swing, -1, true)));
    return () => {
      cancelAnimation(rotation);
      rotation.set(withTiming(0, { duration: 120 }));
    };
  }, [managing, rotation, text.length]);

  return (
    // 外层负责位移，里层负责抖动，两种动画放在同一层会互相覆盖
    <Animated.View className="max-w-full" exiting={ZoomOut.duration(200)} layout={move}>
      <Animated.View style={style}>
        <Pressable
          role="button"
          aria-label={managing ? `删除 ${text}` : text}
          hitSlop={{ top: 4, bottom: 4 }}
          className="h-8.5 justify-center rounded-[10px] bg-muted px-3 active:opacity-55"
          onPress={onPress}
        >
          <Text numberOfLines={1} className="text-sub text-foreground">
            {text}
          </Text>
        </Pressable>
        {managing ? (
          <Animated.View
            pointerEvents="none"
            entering={ZoomIn.duration(160)}
            exiting={ZoomOut.duration(120)}
            className="absolute -top-1 -right-1 size-4 center rounded-full bg-raised"
          >
            <Icon as={X} className="size-2.5 text-foreground" />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

type TextButtonProps = { title: string; primary?: boolean; onPress: () => void };

function TextButton({ title, primary, onPress }: TextButtonProps) {
  return (
    <Pressable
      role="button"
      hitSlop={{ top: 8, bottom: 8 }}
      className="h-8 center px-2.5 active:opacity-55"
      onPress={onPress}
    >
      <Text className={cn("text-sub", primary ? "text-primary" : "text-muted-foreground")}>
        {title}
      </Text>
    </Pressable>
  );
}

/** 两列，左右交替往下排。所有音源都没有时整块不显示 */
function HotSearch({ providers, provider, onSearch }: SearchLandingProps) {
  const hot = useHotSearch(providers, provider);
  if (hot.status === "none") return null;

  return (
    <Animated.View className="gap-1" layout={move}>
      <SectionHeader title="热门搜索">
        {hot.status === "ready" ? (
          <Text className="text-label text-muted-foreground">{hot.provider.name}</Text>
        ) : null}
      </SectionHeader>
      {hot.status === "loading" ? (
        <View className="flex-row flex-wrap" aria-busy aria-label="加载中">
          {Array.from({ length: 10 }, (_, i) => (
            <View key={i} className="h-10 w-1/2 justify-center pr-6">
              <Skeleton className="h-3.5 w-3/4" />
            </View>
          ))}
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(200)} className="flex-row flex-wrap">
          {hot.words.map((word, i) => (
            <Pressable
              key={word}
              role="button"
              aria-label={`第 ${i + 1} 名，${word}`}
              className="row h-10 w-1/2 gap-2.5 pr-4 active:opacity-55"
              onPress={() => onSearch(word)}
            >
              <Text
                className={cn(
                  "w-5 text-sub tabular-nums",
                  i < 3 ? "font-bold text-primary" : "text-muted-foreground",
                )}
              >
                {i + 1}
              </Text>
              <Text numberOfLines={1} className="flex-1 text-[14px] text-foreground">
                {word}
              </Text>
            </Pressable>
          ))}
        </Animated.View>
      )}
    </Animated.View>
  );
}
