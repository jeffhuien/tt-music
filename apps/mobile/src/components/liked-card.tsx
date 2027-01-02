import { useRouter } from "expo-router";
import Play from "lucide-react-native/icons/play";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { useLikedTracks } from "@/music/liked";
import { playAll } from "@/player/player";

import { Cover } from "./cover";
import { Icon } from "./icon";
import { LikedCover } from "./liked-cover";
import { closeSwipeRow } from "./swipe-row";

/** 「我喜欢」的入口，「我的」和「歌单」共用。locked 用于歌单多选：变淡，不能点 */
export function LikedCard({ locked }: { locked?: boolean }) {
  const router = useRouter();
  const tracks = useLikedTracks();
  const [latest, second] = tracks;
  const empty = tracks.length === 0;

  return (
    <View
      // 变淡时先合成一层，否则安卓上封面会从爱心下面透出来；下面按下时也一样
      needsOffscreenAlphaCompositing
      className={cn("row mx-gutter mt-1 mb-2 rounded-sheet bg-muted pr-2", locked && "opacity-45")}
    >
      <Pressable
        needsOffscreenAlphaCompositing
        role="button"
        aria-label="我喜欢"
        disabled={locked}
        className="row flex-1 gap-3.5 py-3.5 pl-3.5 active:opacity-55"
        onPress={() => {
          // 有展开的行时，这次点击只用来收回
          if (!closeSwipeRow()) router.push({ pathname: "/playlist", params: { liked: "1" } });
        }}
      >
        {/* 爱心在前，后面露出最近喜欢的两首歌的封面。倒着排，先写的盖不住后写的 */}
        <View className="flex-row-reverse items-center">
          {second ? (
            <Cover
              url={second.metadata?.artworkUrl}
              className="-ml-8 size-11 rounded-lg opacity-55"
            />
          ) : null}
          {latest ? (
            <Cover
              url={latest.metadata?.artworkUrl}
              className="-ml-10.5 size-13.5 rounded-lg opacity-85"
            />
          ) : null}
          <LikedCover className="size-16" iconClassName="size-7.5" />
        </View>
        <View className="flex-1">
          <Text className="text-heading text-foreground">我喜欢</Text>
          <Text className="text-sub text-muted-foreground">
            {locked
              ? "固定歌单，不能删除"
              : empty
                ? "播放时点爱心，就会收进这里"
                : `${tracks.length} 首`}
          </Text>
        </View>
      </Pressable>
      {empty || locked ? null : (
        <Pressable
          role="button"
          aria-label="播放我喜欢"
          className="size-hit center active:opacity-55"
          onPress={() => {
            if (!closeSwipeRow()) playAll(tracks);
          }}
        >
          <View className="size-10 center rounded-full bg-primary">
            <Icon as={Play} solid className="size-4 text-primary-foreground" />
          </View>
        </Pressable>
      )}
    </View>
  );
}
