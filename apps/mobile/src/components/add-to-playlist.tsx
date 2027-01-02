import type { ContentEntity } from "@repo/core";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { addLiked, useLikedTracks } from "@/music/liked";
import {
  addLocalPlaylist,
  addLocalPlaylistTracks,
  type LocalPlaylist,
  useLocalPlaylists,
} from "@/music/local-playlists";

import { Cover } from "./cover";
import { CreatePlaylistForm } from "./create-playlist-sheet";
import { Icon } from "./icon";
import { LikedCover } from "./liked-cover";
import { Sheet } from "./sheet";
import { showToast } from "./toast";

type Step = "pick" | "create";

/**
 * 把一首或多首歌加入「我喜欢」或本地歌单：选歌单（或新建）→ 结果提示。
 * add 打开选歌单（歌曲行左滑、多选、播放页用），sheets 是要渲染的弹层；选好歌单后调用 onAdded。
 */
export function useAddToPlaylist(onAdded?: () => void) {
  const [state, setState] = useState<{ tracks: ContentEntity[]; step: Step }>();

  const close = () => setState(undefined);

  /** added 是实际加了几首：全部加入时提示 done，一首都没加时提示 existed */
  function finish(added: number, total: number, done: string, existed: string) {
    close();
    onAdded?.();
    const skipped = total - added;
    if (added === 0) showToast({ text: existed });
    else if (skipped > 0) showToast({ text: `已加入 ${added} 首，${skipped} 首原来就有` });
    else showToast({ text: done });
  }

  function onPickLiked(tracks: ContentEntity[]) {
    finish(addLiked(tracks), tracks.length, "已加入我喜欢", "已在我喜欢里");
  }

  function onPick({ id, name }: LocalPlaylist, tracks: ContentEntity[]) {
    const added = addLocalPlaylistTracks(id, tracks);
    finish(added, tracks.length, `已加入 ${name}`, `已在 ${name} 里`);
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
          onPickLiked={() => onPickLiked(state.tracks)}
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
  onPickLiked: () => void;
  onPick: (playlist: LocalPlaylist) => void;
};

/** 最上面是「新建歌单」，然后是「我喜欢」和所有本地歌单 */
function PickList({ onCreate, onPickLiked, onPick }: PickListProps) {
  const playlists = useLocalPlaylists();
  const likedCount = useLikedTracks().length;

  return (
    <FlatList
      data={playlists}
      keyExtractor={({ id }) => String(id)}
      ListHeaderComponent={
        <>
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
          <Pressable
            role="button"
            className="row h-16 gap-3 px-gutter active:opacity-55"
            onPress={onPickLiked}
          >
            <LikedCover className="size-12" iconClassName="size-5.5" />
            <View className="flex-1">
              <Text className="text-body text-foreground">我喜欢</Text>
              <Text className="text-sub text-muted-foreground">{likedCount} 首</Text>
            </View>
          </Pressable>
        </>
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
