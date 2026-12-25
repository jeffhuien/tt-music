import type { ContentEntity } from "@repo/core";
import ListPlus from "lucide-react-native/icons/list-plus";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import {
  addLocalPlaylist,
  addLocalPlaylistTrack,
  type LocalPlaylist,
  useLocalPlaylists,
} from "@/music/local-playlists";

import { Cover } from "./cover";
import { CreatePlaylistSheet } from "./create-playlist-sheet";
import { Icon } from "./icon";
import { Sheet } from "./sheet";

type Step = "more" | "pick" | "create";

/**
 * 把一首歌加入本地歌单：「更多」弹层 → 选歌单（或新建）→ 结果提示。
 * more 打开「更多」弹层，add 直接打开选歌单（播放页用），sheets 是要渲染的弹层。
 */
export function useAddToPlaylist(showToast: (content: { text: string }) => void) {
  const [state, setState] = useState<{ track: ContentEntity; step: Step }>();

  const close = () => setState(undefined);

  function onPick({ id, name }: LocalPlaylist, track: ContentEntity) {
    close();
    showToast({ text: addLocalPlaylistTrack(id, track) ? `已加入 ${name}` : `已在 ${name} 里` });
  }

  function onCreate(name: string, track: ContentEntity) {
    // 新歌单没有自带封面，封面用这首歌的
    addLocalPlaylist(name, undefined, [track]);
    close();
    showToast({ text: `已加入 ${name}` });
  }

  const sheets = state ? (
    <>
      {state.step === "more" ? (
        <Sheet title={state.track.title} onClose={close}>
          <Pressable
            role="button"
            className="row min-h-16 gap-3 px-gutter active:opacity-55"
            onPress={() => setState({ ...state, step: "pick" })}
          >
            <Icon as={ListPlus} />
            <Text className="text-body text-foreground">加入歌单</Text>
          </Pressable>
        </Sheet>
      ) : null}
      {state.step === "pick" ? (
        <PickSheet
          onClose={close}
          onCreate={() => setState({ ...state, step: "create" })}
          onPick={(playlist) => onPick(playlist, state.track)}
        />
      ) : null}
      {state.step === "create" ? (
        <CreatePlaylistSheet
          onClose={() => setState({ ...state, step: "pick" })}
          onCreate={(name) => onCreate(name, state.track)}
        />
      ) : null}
    </>
  ) : null;

  return {
    more: (track: ContentEntity) => setState({ track, step: "more" }),
    add: (track: ContentEntity) => setState({ track, step: "pick" }),
    sheets,
  };
}

type PickSheetProps = {
  onClose: () => void;
  onCreate: () => void;
  onPick: (playlist: LocalPlaylist) => void;
};

/** 所有本地歌单，最上面是「新建歌单」 */
function PickSheet({ onClose, onCreate, onPick }: PickSheetProps) {
  const playlists = useLocalPlaylists();

  return (
    <Sheet title="加入歌单" onClose={onClose}>
      <FlatList
        data={playlists}
        keyExtractor={({ id }) => String(id)}
        ListHeaderComponent={
          <Pressable
            role="button"
            className="row min-h-16 gap-3 px-gutter active:opacity-55"
            onPress={onCreate}
          >
            <View className="size-12 center rounded-cover bg-muted">
              <Icon as={Plus} className="text-primary" />
            </View>
            <Text className="text-body font-semibold text-primary">新建歌单</Text>
          </Pressable>
        }
        renderItem={({ item }) => (
          <Pressable
            role="button"
            className="row h-16 gap-3 px-gutter active:opacity-55"
            onPress={() => onPick(item)}
          >
            <Cover url={item.cover} className="size-12" />
            <View className="flex-1">
              <Text numberOfLines={1} className="text-body text-foreground">
                {item.name}
              </Text>
              <Text className="text-sub text-muted-foreground">{item.count} 首</Text>
            </View>
          </Pressable>
        )}
      />
    </Sheet>
  );
}
