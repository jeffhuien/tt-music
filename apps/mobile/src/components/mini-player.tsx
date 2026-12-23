import { Link } from "expo-router";
import Pause from "lucide-react-native/icons/pause";
import Play from "lucide-react-native/icons/play";
import SkipForward from "lucide-react-native/icons/skip-forward";
import { Pressable, Text, View } from "react-native";

import { useNowPlaying } from "@/player/now-playing";

import { Cover } from "./cover";
import { Icon } from "./icon";

/** 迷你播放栏。没有播放内容时不显示 */
export function MiniPlayer() {
  const now = useNowPlaying();
  if (!now) return null;

  const { track, playing, progress, toggle, next } = now;
  const artists = track.metadata?.artists.join("、") || track.subtitle;

  return (
    <View className="row pr-2">
      <View
        className="absolute -top-px left-0 h-0.5 bg-primary"
        style={{ width: `${progress * 100}%` }}
      />
      <Link asChild href="/player">
        <Pressable
          className="row min-h-15 flex-1 gap-3 py-1.5 pr-1 pl-gutter active:opacity-55"
          aria-label="打开播放页"
        >
          <Cover url={track.metadata?.artworkUrl} className="size-11 rounded-[6px]" />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-body text-foreground">
              {track.title}
            </Text>
            {artists ? (
              <Text numberOfLines={1} className="text-sub text-muted-foreground">
                {artists}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Link>
      <Pressable
        role="button"
        className="size-hit center active:opacity-55"
        aria-label={playing ? "暂停" : "播放"}
        onPress={toggle}
      >
        <Icon as={playing ? Pause : Play} solid />
      </Pressable>
      <Pressable
        role="button"
        className="size-hit center active:opacity-55"
        aria-label="下一首"
        onPress={next}
      >
        <Icon as={SkipForward} solid />
      </Pressable>
    </View>
  );
}
