import { Pressable, ScrollView, Text, View } from "react-native";

import { Sheet, useCloseSheet } from "@/components/sheet";
import { cn } from "@/lib/cn";
import { findProvider } from "@/music/providers";
import { setQuality, usePlayer } from "@/player/player";
import { qualityLabel, trackQualities } from "@/player/quality";

/** 选音质。同时会改掉默认音质，之后的歌也用这一档 */
export function QualitySheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="音质" onClose={onClose}>
      <QualityGrid />
    </Sheet>
  );
}

/** 一行三个，档位多时也不用滚动 */
function QualityGrid() {
  const close = useCloseSheet();
  const { track, quality: playing, wanted } = usePlayer();
  const provider = track && findProvider(track.ref);
  const sizes = track?.metadata?.qualitySizeLabels;
  const qualities = provider ? trackQualities(track, provider) : [];
  // 和设置页一样选中想要的音质；这首歌没有这一档时，选中实际播放的
  const selected = qualities.includes(wanted) ? wanted : playing;

  return (
    <ScrollView
      role="radiogroup"
      aria-label="音质"
      className="shrink grow-0"
      contentContainerClassName="flex-row flex-wrap px-4 pt-1 pb-4"
    >
      {qualities.map((quality) => {
        const checked = quality === selected;
        return (
          <View key={quality} className="w-1/3 p-1">
            <Pressable
              role="radio"
              aria-checked={checked}
              className={cn(
                "h-15 center rounded-control border bg-muted active:opacity-55",
                checked ? "border-primary" : "border-transparent",
              )}
              onPress={() => {
                setQuality(quality);
                close();
              }}
            >
              <Text
                className={cn(
                  "text-[15px] leading-6 text-foreground",
                  checked && "font-semibold text-primary",
                )}
              >
                {qualityLabel(quality)}
              </Text>
              <Text className="text-label text-muted-foreground">
                {sizes?.[quality] ?? quality}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}
