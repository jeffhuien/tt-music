import Check from "lucide-react-native/icons/check";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { Sheet } from "@/components/sheet";
import { findProvider } from "@/music/providers";
import { setQuality, usePlayer } from "@/player/player";
import { qualityLabel, trackQualities } from "@/player/quality";

/** 选音质。同时会改掉默认音质，之后的歌也用这一档 */
export function QualitySheet({ onClose }: { onClose: () => void }) {
  const { track, quality: current } = usePlayer();
  const provider = track && findProvider(track.ref);
  const sizes = track?.metadata?.qualitySizeLabels;

  return (
    <Sheet title="音质" onClose={onClose}>
      <ScrollView role="radiogroup" aria-label="音质">
        {(provider ? trackQualities(track, provider) : []).map((quality) => {
          const checked = quality === current;
          return (
            <Pressable
              key={quality}
              role="radio"
              aria-checked={checked}
              className="row min-h-16 gap-3 px-gutter py-2 active:opacity-55"
              onPress={() => {
                onClose();
                setQuality(quality);
              }}
            >
              <View className="flex-1">
                <Text className="text-body text-foreground">{qualityLabel(quality)}</Text>
                <Text className="text-sub text-muted-foreground">
                  {[quality, sizes?.[quality]].filter(Boolean).join(" · ")}
                </Text>
              </View>
              {checked ? <Icon as={Check} className="text-primary" /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}
