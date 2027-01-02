import { Link, useRouter } from "expo-router";
import Import from "lucide-react-native/icons/import";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { LinearTransition, SlideInDown, SlideOutDown } from "react-native-reanimated";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { CheckCircle } from "@/components/check-circle";
import { Cover } from "@/components/cover";
import { CreatePlaylistSheet } from "@/components/create-playlist-sheet";
import { Icon } from "@/components/icon";
import { LikedCover } from "@/components/liked-cover";
import { Screen } from "@/components/screen";
import { Sheet, SheetCancel } from "@/components/sheet";
import { closeSwipeRow, SwipeRow } from "@/components/swipe-row";
import { TextButton } from "@/components/text-button";
import { showToast } from "@/components/toast";
import { useUpdatePlaylist } from "@/components/update-playlist";
import { LIST_WINDOW } from "@/lib/list-window";
import { cn } from "@/lib/cn";
import { useImporters } from "@/music/importers";
import { useLikedTracks } from "@/music/liked";
import {
  addLocalPlaylist,
  deleteLocalPlaylist,
  type LocalPlaylist,
  useLocalPlaylists,
} from "@/music/local-playlists";

export default function PlaylistsScreen() {
  const router = useRouter();
  const playlists = useLocalPlaylists();
  // 没有插件提供导入来源时，隐藏导入入口
  const canImport = useImporters().length > 0;
  const update = useUpdatePlaylist();
  // 编辑模式：点行是勾选，不能左滑
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  // 等待确认删除的歌单：左滑删除是一个，编辑模式是勾选的全部
  const [deleting, setDeleting] = useState<LocalPlaylist[]>();
  const [creating, setCreating] = useState(false);

  const allSelected = playlists.length > 0 && selected.length === playlists.length;

  /** 点「编辑」进入时一个都不选；长按某个歌单进入时先选中它 */
  function startEditing(ids: number[]) {
    closeSwipeRow();
    setSelected(ids);
    setEditing(true);
  }

  function toggle(id: number) {
    setSelected((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  function onCreate(name: string) {
    // 新歌单没有歌曲，也没有封面和导入来源
    addLocalPlaylist(name, undefined, []);
    setCreating(false);
    showToast({ text: "已创建" });
  }

  function confirmDelete() {
    for (const { id } of deleting ?? []) deleteLocalPlaylist(id);
    setDeleting(undefined);
    setEditing(false);
  }

  return (
    <Screen className="pt-safe">
      {/* 点标题栏也收回展开的行 */}
      <View onTouchStart={closeSwipeRow} className="between min-h-14 pr-2 pl-gutter">
        <Text accessibilityRole="header" className="text-title text-foreground">
          歌单
        </Text>
        <View className="row">
          {editing ? (
            <>
              <TextButton
                label={allSelected ? "取消全选" : "全选"}
                onPress={() => setSelected(allSelected ? [] : playlists.map(({ id }) => id))}
              />
              <TextButton label="完成" onPress={() => setEditing(false)} />
            </>
          ) : (
            <>
              {playlists.length > 0 ? (
                <>
                  <TextButton label="编辑" onPress={() => startEditing([])} />
                  <Pressable
                    role="button"
                    className="row min-h-hit gap-1.5 px-3 active:opacity-55"
                    onPress={() => setCreating(true)}
                  >
                    <Icon as={Plus} className="size-4.5" />
                    <Text className="text-[15px] font-medium text-foreground">新建</Text>
                  </Pressable>
                </>
              ) : null}
              {canImport ? (
                <Link asChild href="/import">
                  <Pressable role="button" className="row min-h-hit gap-1.5 px-3 active:opacity-55">
                    <Icon as={Import} className="size-4.5" />
                    <Text className="text-[15px] font-medium text-foreground">导入</Text>
                  </Pressable>
                </Link>
              ) : null}
            </>
          )}
        </View>
      </View>
      {playlists.length === 0 ? <LikedRow /> : null}
      {playlists.length === 0 ? (
        <Blank
          title="还没有歌单"
          text={
            canImport
              ? "粘贴其他平台的歌单链接导入，\n或在首页、搜索里打开歌单后加入。"
              : "在首页、搜索里打开歌单，\n点「加入本地歌单」保存到这里。"
          }
        >
          <View className="row gap-3">
            <Button title="新建歌单" onPress={() => setCreating(true)} />
            {canImport ? (
              <Link asChild href="/import">
                <Button primary title="导入歌单" />
              </Link>
            ) : null}
          </View>
        </Blank>
      ) : (
        <View className="flex-1">
          <Animated.FlatList
            data={playlists}
            ListHeaderComponent={<LikedRow disabled={editing} />}
            keyExtractor={(item) => String(item.id)}
            windowSize={LIST_WINDOW}
            // 删掉一个后，下面的歌单平滑上移
            itemLayoutAnimation={LinearTransition}
            // 滚动时收回展开的行
            onScrollBeginDrag={closeSwipeRow}
            renderItem={({ item }) =>
              editing ? (
                <PlaylistRow
                  playlist={item}
                  checked={selected.includes(item.id)}
                  onPress={() => toggle(item.id)}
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
                              update.request(item);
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
                        setDeleting([item]);
                      },
                    },
                  ]}
                >
                  <PlaylistRow
                    playlist={item}
                    // 有展开的行时，点歌单只用来收回，不打开
                    onPress={() => {
                      if (closeSwipeRow()) return;
                      router.push({ pathname: "/playlist", params: { local: String(item.id) } });
                    }}
                    onLongPress={() => startEditing([item.id])}
                  />
                </SwipeRow>
              )
            }
          />
        </View>
      )}
      {editing ? (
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
            onPress={() => setDeleting(playlists.filter(({ id }) => selected.includes(id)))}
          />
        </Animated.View>
      ) : null}
      {deleting ? (
        <Sheet
          title={deleting.length === 1 ? "删除这个歌单？" : `删除 ${deleting.length} 个歌单？`}
          onClose={() => setDeleting(undefined)}
        >
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            {deleting.length === 1
              ? `“${deleting[0].name}”将从本机删除，不影响原平台上的歌单。`
              : "选中的歌单将从本机删除，不影响原平台上的歌单。"}
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <SheetCancel />
            <Button danger title="删除" className="flex-1" onPress={confirmDelete} />
          </View>
        </Sheet>
      ) : null}
      {creating ? (
        <CreatePlaylistSheet onClose={() => setCreating(false)} onCreate={onCreate} />
      ) : null}
      {update.sheets}
    </Screen>
  );
}

/** 「我喜欢」的入口，固定在最上面。编辑模式里变淡，不能选 */
function LikedRow({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const count = useLikedTracks().length;
  return (
    <Pressable
      role="button"
      aria-label="我喜欢"
      disabled={disabled}
      className={cn("row min-h-20 gap-3 px-gutter active:opacity-55", disabled && "opacity-45")}
      onPress={() => {
        if (closeSwipeRow()) return;
        router.push({ pathname: "/playlist", params: { liked: "1" } });
      }}
    >
      <LikedCover className="size-16" iconClassName="size-7.5" />
      <View className="flex-1">
        <Text className="text-body text-foreground">我喜欢</Text>
        <Text className="text-sub text-muted-foreground">{count} 首</Text>
      </View>
    </Pressable>
  );
}

type PlaylistRowProps = {
  playlist: LocalPlaylist;
  /** 只在编辑模式传：左侧显示勾选框 */
  checked?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

function PlaylistRow({ playlist, checked, onPress, onLongPress }: PlaylistRowProps) {
  const editing = checked !== undefined;
  // 手指按下的横坐标：横向滑动过再松手不算点击，否则编辑模式下滑一下就会翻转勾选
  const pressX = useRef(0);
  return (
    <Pressable
      role={editing ? "checkbox" : "button"}
      aria-checked={checked}
      aria-label={playlist.name}
      className="row min-h-20 gap-3 px-gutter active:opacity-55"
      onPressIn={(e) => {
        pressX.current = e.nativeEvent.pageX;
      }}
      onPress={(e) => {
        if (Math.abs(e.nativeEvent.pageX - pressX.current) > 10) return;
        onPress();
      }}
      onLongPress={onLongPress}
    >
      {editing ? <CheckCircle checked={checked} /> : null}
      <Animated.View layout={LinearTransition.duration(180)}>
        <Cover url={playlist.cover} className="size-16 shrink-0" />
      </Animated.View>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-body text-foreground">
          {playlist.name}
        </Text>
        <Text numberOfLines={1} className="text-sub text-muted-foreground">
          {playlist.count} 首
        </Text>
      </View>
    </Pressable>
  );
}
