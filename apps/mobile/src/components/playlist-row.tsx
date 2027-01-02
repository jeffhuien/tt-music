import { useRouter } from "expo-router";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import Play from "lucide-react-native/icons/play";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import { useRef } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { cn } from "@/lib/cn";
import type { LocalPlaylist, PlaylistSource } from "@/music/local-playlists";

import { CheckCircle } from "./check-circle";
import { Cover } from "./cover";
import { Icon } from "./icon";
import { playPlaylist } from "./play-playlist";
import { closeSwipeRow } from "./swipe-row";

type PlaylistRowProps = {
  playlist: LocalPlaylist;
  /** 「我的」里的简化样式：矮一些，名字一行，不写来源 */
  brief?: boolean;
  /** 点「⋯」。多选时没有这个按钮，不用传 */
  onMore?: () => void;
  onLongPress?: () => void;
  /** 只在多选时传：左侧显示勾选框，点行是勾选，右边没有按钮 */
  checked?: boolean;
  onToggle?: () => void;
};

/** 一个本地歌单：点名字打开，右边是播放和更多操作 */
export function PlaylistRow({
  playlist,
  brief,
  onMore,
  onLongPress,
  checked,
  onToggle,
}: PlaylistRowProps) {
  const router = useRouter();
  const { id, name, cover, count, source } = playlist;
  const selecting = checked !== undefined;
  // 手指按下的横坐标：横向滑动过再松手不算点击，否则多选时滑一下就会翻转勾选
  const pressX = useRef(0);

  function open() {
    // 有展开的行时，点歌单只用来收回，不打开
    if (closeSwipeRow()) return;
    router.push({ pathname: "/playlist", params: { local: String(id) } });
  }

  return (
    <View className="row pr-2">
      <Pressable
        role={selecting ? "checkbox" : "button"}
        aria-checked={checked}
        aria-label={name}
        className={cn(
          "row flex-1 gap-3 py-2 pr-1 pl-gutter active:opacity-55",
          brief ? "min-h-16" : "min-h-20",
        )}
        onPressIn={(e) => {
          pressX.current = e.nativeEvent.pageX;
        }}
        onPress={(e) => {
          if (Math.abs(e.nativeEvent.pageX - pressX.current) > 10) return;
          if (selecting) onToggle?.();
          else open();
        }}
        onLongPress={onLongPress}
      >
        {selecting ? <CheckCircle checked={checked} /> : null}
        <Animated.View layout={LinearTransition.duration(180)}>
          <Cover url={cover} className={cn("shrink-0", brief ? "size-12 rounded-lg" : "size-16")} />
        </Animated.View>
        <View className="flex-1">
          <Text
            numberOfLines={brief ? 1 : 2}
            className={cn("text-body text-foreground", !brief && "leading-[22px]")}
          >
            {name}
          </Text>
          <View className="row">
            <Text className="text-sub text-muted-foreground">{count} 首</Text>
            {source && !brief ? (
              // ↻ 表示可以更新
              <>
                <Text className="text-sub text-muted-foreground"> · </Text>
                <Icon as={RefreshCw} className="size-3 text-muted-foreground" />
                <Text numberOfLines={1} className="ml-0.75 shrink text-sub text-muted-foreground">
                  {sourceLabel(source)}
                </Text>
              </>
            ) : null}
          </View>
        </View>
      </Pressable>
      {selecting ? null : (
        <>
          {count > 0 ? (
            <Pressable
              role="button"
              aria-label={`播放 ${name}`}
              className="size-hit center active:opacity-55"
              onPress={() => {
                if (!closeSwipeRow()) playPlaylist(id);
              }}
            >
              <View className="size-8 center rounded-full bg-muted">
                <Icon as={Play} solid className="size-3.5 text-primary" />
              </View>
            </Pressable>
          ) : null}
          <Pressable
            role="button"
            aria-label={`${name} 的更多操作`}
            className="size-hit center active:opacity-55"
            onPress={() => {
              if (!closeSwipeRow()) onMore?.();
            }}
          >
            <Icon as={Ellipsis} className="size-5 text-muted-foreground" />
          </Pressable>
        </>
      )}
    </View>
  );
}

function sourceLabel(source: PlaylistSource) {
  if (source.kind === "import") return "链接导入";
  return source.ref.kind === "playlist" ? "在线歌单" : "排行榜";
}
