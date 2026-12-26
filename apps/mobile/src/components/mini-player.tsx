import { Link } from "expo-router";
import Pause from "lucide-react-native/icons/pause";
import Play from "lucide-react-native/icons/play";
import SkipForward from "lucide-react-native/icons/skip-forward";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { preloadCoverColors, useCoverColors } from "@/music/use-cover-colors";
import { neighborTracks, next, toggle, usePlayer, useProgress } from "@/player/player";
import { useColors } from "@/theme/use-colors";

import { Cover } from "./cover";
import { Icon } from "./icon";
import { formatSeconds, ProgressSlider } from "./player/progress-slider";

/** 迷你播放栏。没有播放内容时不显示 */
export function MiniPlayer() {
  const { track, playing, loading, notice, queue, index, mode } = usePlayer();
  const colors = useColors();
  const [dragging, setDragging] = useState<number>();
  // 提前算好封面颜色，打开播放页时背景第一帧就是封面色，不会先闪一下页面底色
  useCoverColors(track?.metadata?.artworkUrl);
  // 前后各一首也提前算好，切歌时背景直接从旧封面色换到新封面色
  useEffect(() => {
    for (const neighbor of neighborTracks({ queue, index, mode }))
      preloadCoverColors(neighbor.metadata?.artworkUrl);
  }, [queue, index, mode]);
  if (!track) return null;

  // 有提示时先显示提示，不用打开播放页也能看到
  const text = notice?.text || track.metadata?.artists.join("、") || track.subtitle;

  return (
    <View>
      <View className="row pr-2">
        <Link asChild href="/player">
          <Pressable
            className="row min-h-14 flex-1 gap-3 py-1.5 pr-1 pl-gutter active:opacity-55"
            aria-label={`打开播放页，${track.title}`}
          >
            <Cover url={track.metadata?.artworkUrl} className="size-10 rounded-[6px]" />
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[15px] leading-[22px] text-foreground">
                {track.title}
              </Text>
              {dragging === undefined ? (
                <Text numberOfLines={1} className="text-label text-muted-foreground">
                  {text}
                </Text>
              ) : (
                <DragTime position={dragging} />
              )}
            </View>
          </Pressable>
        </Link>
        <Pressable
          role="button"
          className="size-hit center active:opacity-55"
          aria-label={playing ? "暂停" : "播放"}
          aria-busy={loading}
          onPress={toggle}
        >
          {loading && playing ? (
            <ActivityIndicator color={colors.foreground} />
          ) : (
            <Icon as={playing ? Pause : Play} solid className="size-5" />
          )}
        </Pressable>
        <Pressable
          role="button"
          className="size-hit center active:opacity-55"
          aria-label="下一首"
          onPress={next}
        >
          <Icon as={SkipForward} solid className="size-5" />
        </Pressable>
      </View>
      {/* 细线贴着顶边，下方一小段也能按住拖动 */}
      <ProgressSlider
        className="absolute inset-x-0 -top-px h-4 justify-start"
        dragging={dragging}
        onDrag={setDragging}
      />
    </View>
  );
}

/** 拖动进度时，在歌手的位置显示时间 */
function DragTime({ position }: { position: number }) {
  const { duration } = useProgress();
  return (
    <Text className="text-label text-primary tabular-nums">
      {formatSeconds(position)} / {formatSeconds(duration)}
    </Text>
  );
}

/** 没有标签栏的页面，把迷你播放栏放在底部 */
export function MiniPlayerDock() {
  const { track } = usePlayer();
  if (!track) return null;
  return (
    <View className="border-t border-border bg-background pb-safe">
      <MiniPlayer />
    </View>
  );
}
