import { useRouter } from "expo-router";
import Import from "lucide-react-native/icons/import";
import Play from "lucide-react-native/icons/play";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Trash from "lucide-react-native/icons/trash";
import { useState } from "react";
import { Text, View } from "react-native";

import { useImporters } from "@/music/importers";
import { addLocalPlaylist, deleteLocalPlaylist, type LocalPlaylist } from "@/music/local-playlists";

import { Button } from "./button";
import { CreatePlaylistForm } from "./create-playlist-form";
import { OptionRow } from "./option-row";
import { playPlaylist } from "./play-playlist";
import { Sheet, SheetCancel } from "./sheet";
import { showToast } from "./toast";
import { useUpdatePlaylist } from "./update-playlist";

type Step =
  | { name: "add" }
  | { name: "create" }
  | { name: "more"; playlist: LocalPlaylist }
  | { name: "delete"; playlists: LocalPlaylist[] };

/**
 * 歌单的新建、导入、更新、删除，「我的」和「歌单」共用。
 * 返回打开各个弹层的函数，和要渲染的弹层 sheets。确认删除后调用 onDeleted
 */
export function usePlaylistActions(onDeleted?: () => void) {
  const router = useRouter();
  // 没有插件提供导入来源时，不显示导入
  const canImport = useImporters().length > 0;
  const update = useUpdatePlaylist();
  const [step, setStep] = useState<Step>();

  const close = () => setStep(undefined);
  const create = () => setStep({ name: "create" });
  const remove = (playlists: LocalPlaylist[]) => setStep({ name: "delete", playlists });

  function importPlaylist() {
    close();
    router.push("/import");
  }

  function requestUpdate(playlist: LocalPlaylist) {
    close();
    update.request(playlist);
  }

  function onCreate(name: string) {
    // 新歌单没有歌曲，也没有封面和导入来源
    addLocalPlaylist(name, undefined, []);
    close();
    showToast({ text: "已创建" });
  }

  function confirmDelete(playlists: LocalPlaylist[]) {
    for (const { id } of playlists) deleteLocalPlaylist(id);
    close();
    onDeleted?.();
  }

  function renderStep(current: Step) {
    switch (current.name) {
      case "add":
        return (
          <Sheet title="添加歌单" onClose={close}>
            <View className="pb-2">
              <OptionRow
                icon={Plus}
                title="新建歌单"
                sub="取个名字，再把喜欢的歌加进来"
                onPress={create}
              />
              <OptionRow
                icon={Import}
                title="导入歌单"
                sub="粘贴其他平台的歌单链接"
                onPress={importPlaylist}
              />
            </View>
          </Sheet>
        );
      case "create":
        return (
          <Sheet title="新建歌单" onClose={close}>
            <CreatePlaylistForm onCreate={onCreate} />
          </Sheet>
        );
      case "more": {
        const { playlist } = current;
        return (
          <Sheet title={playlist.name} onClose={close}>
            <View className="pb-2">
              {playlist.count > 0 ? (
                <OptionRow
                  icon={Play}
                  title="播放全部"
                  onPress={() => {
                    close();
                    playPlaylist(playlist.id);
                  }}
                />
              ) : null}
              {playlist.source ? (
                <OptionRow
                  icon={RefreshCw}
                  title="更新"
                  sub="用原歌单的最新内容替换现在的歌"
                  onPress={() => requestUpdate(playlist)}
                />
              ) : null}
              <OptionRow danger icon={Trash} title="删除" onPress={() => remove([playlist])} />
            </View>
          </Sheet>
        );
      }
      case "delete": {
        const { playlists } = current;
        const single = playlists.length === 1;
        return (
          <Sheet
            title={single ? "删除这个歌单？" : `删除 ${playlists.length} 个歌单？`}
            onClose={close}
          >
            <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
              {single
                ? `“${playlists[0].name}”将从本机删除，不影响原平台上的歌单。`
                : "选中的歌单将从本机删除，不影响原平台上的歌单。"}
            </Text>
            <View className="row gap-3 px-gutter pb-4">
              <SheetCancel />
              <Button
                danger
                title="删除"
                className="flex-1"
                onPress={() => confirmDelete(playlists)}
              />
            </View>
          </Sheet>
        );
      }
    }
  }

  return {
    canImport,
    /** 选新建或导入；不能导入时直接新建 */
    add: () => (canImport ? setStep({ name: "add" }) : create()),
    create,
    importPlaylist,
    more: (playlist: LocalPlaylist) => setStep({ name: "more", playlist }),
    requestUpdate,
    remove,
    // 都是 Sheet，又在同一个位置渲染，所以切换时只换标题和内容，不会闪
    sheets: update.sheets ?? (step ? renderStep(step) : null),
  };
}
