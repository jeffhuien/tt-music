import { useFocusEffect } from "expo-router";
import Import from "lucide-react-native/icons/import";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { LinearTransition, SlideInDown, SlideOutDown } from "react-native-reanimated";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { LikedCard } from "@/components/liked-card";
import { OptionRow } from "@/components/option-row";
import { usePlaylistActions } from "@/components/playlist-actions";
import { PlaylistRow } from "@/components/playlist-row";
import { Screen } from "@/components/screen";
import { closeSwipeRow, SwipeRow } from "@/components/swipe-row";
import { TextButton } from "@/components/text-button";
import { LIST_WINDOW } from "@/lib/list-window";
import { cn } from "@/lib/cn";
import { useLocalPlaylists } from "@/music/local-playlists";

/** 歌单：「我喜欢」固定在最上面，下面是全部本地歌单 */
export default function PlaylistsScreen() {
  const playlists = useLocalPlaylists();
  // 多选时选中的歌单 id，没有值表示不在多选
  const [selected, setSelected] = useState<number[]>();
  const actions = usePlaylistActions(() => setSelected(undefined));
  const allSelected = selected?.length === playlists.length;

  // 切到别的标签时收回展开的行，否则在那边的第一次点击会被用来收回它
  useFocusEffect(useCallback(() => () => void closeSwipeRow(), []));

  /** 点「多选」进入时一个都不选；长按某个歌单进入时先选中它 */
  function startSelecting(ids: number[]) {
    closeSwipeRow();
    setSelected(ids);
  }

  function toggle(id: number) {
    setSelected((ids = []) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  return (
    <Screen className="pt-safe">
      {/* 点标题栏也收回展开的行 */}
      <View onTouchStart={closeSwipeRow} className="between min-h-14 pr-2 pl-gutter">
        <Text accessibilityRole="header" className="text-title text-foreground">
          {selected ? `已选 ${selected.length} 个` : "歌单"}
        </Text>
        {selected ? (
          <TextButton label="完成" onPress={() => setSelected(undefined)} />
        ) : (
          <Pressable
            role="button"
            aria-label="新建或导入歌单"
            className="size-hit center active:opacity-55"
            onPress={actions.add}
          >
            <Icon as={Plus} />
          </Pressable>
        )}
      </View>
      <View className="flex-1">
        <Animated.FlatList
          data={playlists}
          keyExtractor={(item) => String(item.id)}
          windowSize={LIST_WINDOW}
          // 删掉一个后，下面的歌单平滑上移
          itemLayoutAnimation={LinearTransition}
          // 滚动时收回展开的行
          onScrollBeginDrag={closeSwipeRow}
          ListHeaderComponent={
            <>
              <LikedCard locked={selected !== undefined} />
              {playlists.length > 0 ? (
                <View className="between min-h-hit pr-2 pl-gutter">
                  <Text className="text-sub text-muted-foreground">
                    {selected ? "点歌单勾选" : `${playlists.length} 个歌单`}
                  </Text>
                  {selected ? (
                    <TextButton
                      muted
                      label={allSelected ? "取消全选" : "全选"}
                      onPress={() => setSelected(allSelected ? [] : playlists.map(({ id }) => id))}
                    />
                  ) : (
                    <TextButton muted label="多选" onPress={() => startSelecting([])} />
                  )}
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={
            <View className="pt-2">
              <OptionRow
                tall
                icon={Plus}
                title="新建歌单"
                sub="取个名字，再把喜欢的歌加进来"
                onPress={actions.create}
              />
              {actions.canImport ? (
                <OptionRow
                  tall
                  icon={Import}
                  title="导入歌单"
                  sub="粘贴其他平台的歌单链接"
                  onPress={actions.importPlaylist}
                />
              ) : null}
            </View>
          }
          renderItem={({ item }) =>
            selected ? (
              <PlaylistRow
                playlist={item}
                checked={selected.includes(item.id)}
                onToggle={() => toggle(item.id)}
              />
            ) : (
              <SwipeRow
                actions={[
                  ...(item.source
                    ? [
                        {
                          label: "更新",
                          icon: RefreshCw,
                          onPress: () => {
                            closeSwipeRow();
                            actions.requestUpdate(item);
                          },
                        },
                      ]
                    : []),
                  {
                    label: "删除",
                    icon: Trash2,
                    danger: true,
                    onPress: () => {
                      closeSwipeRow();
                      actions.remove([item]);
                    },
                  },
                ]}
              >
                <PlaylistRow
                  playlist={item}
                  onLongPress={() => startSelecting([item.id])}
                  onMore={() => actions.more(item)}
                />
              </SwipeRow>
            )
          }
        />
      </View>
      {selected ? (
        <Animated.View
          entering={SlideInDown.duration(200)}
          exiting={SlideOutDown.duration(160)}
          className="border-t border-border bg-background px-gutter py-3"
        >
          <Button
            danger
            title={`删除（${selected.length}）`}
            disabled={selected.length === 0}
            className={cn(selected.length === 0 && "opacity-55")}
            onPress={() => actions.remove(playlists.filter(({ id }) => selected.includes(id)))}
          />
        </Animated.View>
      ) : null}
      {actions.sheets}
    </Screen>
  );
}
