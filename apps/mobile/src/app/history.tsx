import Trash from "lucide-react-native/icons/trash";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { useAddToPlaylist } from "@/components/add-to-playlist";
import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { MiniPlayerDock } from "@/components/mini-player";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Sheet, SheetCancel } from "@/components/sheet";
import { closeSwipeRow } from "@/components/swipe-row";
import { TrackRow } from "@/components/track-row";
import { cn } from "@/lib/cn";
import { LIST_WINDOW } from "@/lib/list-window";
import { clearPlayed, type Played, removePlayed, usePlayHistory } from "@/music/play-history";
import { entityKey } from "@/music/use-pages";
import { playTrack, usePlayer } from "@/player/player";

/** 播放历史：按最后一次播放的日期分组 */
export default function HistoryScreen() {
  const history = usePlayHistory();
  const { track } = usePlayer();
  const addTo = useAddToPlaylist();
  const [confirmingClear, setConfirmingClear] = useState(false);

  function onClear() {
    clearPlayed();
    setConfirmingClear(false);
  }

  return (
    <Screen className="pt-safe">
      <NavBar title="播放历史">
        {history.length > 0 ? (
          <Pressable
            role="button"
            aria-label="清空播放历史"
            className="size-hit center active:opacity-55"
            onPress={() => setConfirmingClear(true)}
          >
            <Icon as={Trash} />
          </Pressable>
        ) : null}
      </NavBar>
      {history.length > 0 ? (
        <View className="flex-1">
          <Animated.FlatList
            data={withHeadings(history)}
            keyExtractor={(item) => (typeof item === "string" ? item : entityKey(item.track))}
            windowSize={LIST_WINDOW}
            contentContainerClassName="pb-safe"
            // 删掉一首后，下面的歌平滑上移
            itemLayoutAnimation={LinearTransition}
            // 滚动时收回展开的行
            onScrollBeginDrag={closeSwipeRow}
            renderItem={({ item, index }) =>
              typeof item === "string" ? (
                <Text
                  accessibilityRole="header"
                  className={cn(
                    "px-gutter pb-1 text-[15px] leading-6 font-semibold text-foreground",
                    index === 0 ? "pt-2" : "pt-5",
                  )}
                >
                  {item}
                </Text>
              ) : (
                <TrackRow
                  track={item.track}
                  current={track !== undefined && entityKey(track) === entityKey(item.track)}
                  onPress={() => playTrack(item.track)}
                  onAddToPlaylist={() => addTo.add([item.track])}
                  onRemove={() => removePlayed(item.track)}
                />
              )
            }
          />
        </View>
      ) : (
        <Blank title="还没有播放记录" text="听过的歌会出现在这里。" />
      )}
      <MiniPlayerDock />
      {confirmingClear ? (
        <Sheet title="清空播放历史？" onClose={() => setConfirmingClear(false)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            只删除播放记录，不影响歌单和已缓存的歌曲。
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <SheetCancel />
            <Button danger title="清空" className="flex-1" onPress={onClear} />
          </View>
        </Sheet>
      ) : null}
      {addTo.sheets}
    </Screen>
  );
}

/** 在每组第一首歌前面插入标题：今天、昨天、更早 */
function withHeadings(history: Played[]): (string | Played)[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const groups = [
    { title: "今天", from: today.getTime(), to: Infinity },
    { title: "昨天", from: yesterday.getTime(), to: today.getTime() },
    { title: "更早", from: -Infinity, to: yesterday.getTime() },
  ];
  return groups.flatMap(({ title, from, to }) => {
    const items = history.filter(({ playedAt }) => playedAt >= from && playedAt < to);
    return items.length > 0 ? [title, ...items] : [];
  });
}
