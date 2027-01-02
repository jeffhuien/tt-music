import type { ContentEntity } from "@repo/core";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import {
  addLocalPlaylist,
  addLocalPlaylistTracks,
  type LocalPlaylist,
  useLocalPlaylists,
} from "@/music/local-playlists";

import { Cover } from "./cover";
import { CreatePlaylistForm } from "./create-playlist-sheet";
import { Icon } from "./icon";
import { Sheet } from "./sheet";
import { showToast } from "./toast";

type Step = "pick" | "create";

/**
 * 把一首或多首歌加入本地歌单：选歌单（或新建）→ 结果提示。
 * add 打开选歌单（歌曲行左滑、多选、播放页用），sheets 是要渲染的弹层；选好歌单后调用 onAdded。
 */
export function useAddToPlaylist(onAdded?: () => void) {
  const [state, setState] = useState<{ tracks: ContentEntity[]; step: Step }>();

  const close = () => setState(undefined);

  function onPick({ id, name }: LocalPlaylist, tracks: ContentEntity[]) {
    const added = addLocalPlaylistTracks(id, tracks);
    const skipped = tracks.length - added;
    close();
    onAdded?.();
    if (added === 0) showToast({ text: `已在 ${name} 里` });
    else if (skipped > 0) showToast({ text: `已加入 ${added} 首，${skipped} 首原来就有` });
    else showToast({ text: `已加入 ${name}` });
  }

  function onCreate(name: string, tracks: ContentEntity[]) {
    // 新歌单没有自带封面，封面用第一首歌的
    addLocalPlaylist(name, undefined, tracks);
    close();
    onAdded?.();
    showToast({ text: `已加入 ${name}` });
  }

  // 选歌单和新建共用一个 Sheet，切换时不会闪
  const sheets = state ? (
    <Sheet
      title={state.step === "pick" ? "加入歌单" : "新建歌单"}
      onBack={state.step === "create" ? () => setState({ ...state, step: "pick" }) : undefined}
      onClose={close}
    >
      {state.step === "pick" ? (
        <PickList
          onCreate={() => setState({ ...state, step: "create" })}
          onPick={(playlist) => onPick(playlist, state.tracks)}
        />
      ) : (
        <CreatePlaylistForm onCreate={(name) => onCreate(name, state.tracks)} />
      )}
    </Sheet>
  ) : null;

  return {
    add: (tracks: ContentEntity[]) => setState({ tracks, step: "pick" }),
    sheets,
  };
}

type PickListProps = {
  onCreate: () => void;
  onPick: (playlist: LocalPlaylist) => void;
};

/** 所有本地歌单，最上面是「新建歌单」 */
function PickList({ onCreate, onPick }: PickListProps) {
  const playlists = useLocalPlaylists();

  return (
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
  );
}
