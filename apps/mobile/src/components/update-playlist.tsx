import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";

import { importPlaylist, loadRefPlaylist } from "@/music/import-playlist";
import { useImporters } from "@/music/importers";
import { type LocalPlaylist, replaceLocalPlaylist } from "@/music/local-playlists";
import { findProvider, useProviders } from "@/music/providers";

import { Button } from "./button";
import { Sheet, SheetCancel } from "./sheet";

type Updating = { got: number; total?: number };

/**
 * 更新有来源的本地歌单（链接导入的，或从在线歌单、排行榜加入的）：确认 → 进度（可取消）→ 结果提示，歌单详情页和歌单列表页共用。
 * 返回 request 和 sheets：request 开始一次更新，sheets 是要渲染的弹层。
 * 取消或失败时歌单保持原样。
 */
export function useUpdatePlaylist(
  showToast: (content: { text: string }) => void,
  onUpdated?: () => void,
) {
  // 等待确认的歌单
  const [confirming, setConfirming] = useState<LocalPlaylist>();
  // 有值表示正在更新
  const [updating, setUpdating] = useState<Updating>();
  const controller = useRef<AbortController>(undefined);
  const importers = useImporters();
  // 订阅音源变化，停用或启用插件后，是否可更新会跟着变
  useProviders();

  // 离开页面时取消还在进行的更新
  useEffect(() => () => controller.current?.abort(), []);

  /** 按来源重新取回整个歌单；对应的插件不可用时返回 undefined */
  function fetchSource(playlist: LocalPlaylist, signal: AbortSignal) {
    const { source } = playlist;
    if (source?.kind === "import") {
      const importer = importers.find(
        (i) => i.pluginId === source.pluginId && i.id === source.importerId,
      );
      return importer && importPlaylist(importer, source.value, signal, setUpdating);
    }
    const provider = source && findProvider(source.ref);
    return provider && loadRefPlaylist(provider, source.ref, signal, setUpdating);
  }

  /** 没有来源的歌单不要调用；来源对应的插件停用后不能更新 */
  function request(playlist: LocalPlaylist) {
    const { source } = playlist;
    const available =
      source?.kind === "import"
        ? importers.some((i) => i.pluginId === source.pluginId && i.id === source.importerId)
        : source && findProvider(source.ref);
    if (available) setConfirming(playlist);
    else showToast({ text: "更新来源不可用，请先启用插件" });
  }

  /** 重新取回，整个读完才替换 */
  async function start() {
    const playlist = confirming;
    if (!playlist) return;
    const { signal } = (controller.current = new AbortController());
    setConfirming(undefined);
    setUpdating({ got: 0 });
    try {
      const result = await fetchSource(playlist, signal);
      if (!result) throw new Error("更新来源不可用，请先启用插件");
      // 取消后插件可能仍然返回了结果，不能替换成残缺的内容
      if (signal.aborted) return;
      // 在线歌单、排行榜的插件不一定返回名称，没有就保持原名
      replaceLocalPlaylist(playlist.id, result.name ?? playlist.name, result.cover, result.tracks);
      setUpdating(undefined);
      onUpdated?.();
      showToast({ text: `已更新，共 ${result.tracks.length} 首` });
    } catch (error) {
      if (signal.aborted) return;
      setUpdating(undefined);
      showToast({ text: `更新失败：${(error as Error).message}` });
    }
  }

  function cancel() {
    controller.current?.abort();
    setUpdating(undefined);
  }

  // 确认和进度共用一个 Sheet，切换时不会闪
  const sheets =
    confirming || updating ? (
      <Sheet
        title={confirming ? "更新这个歌单？" : "正在更新"}
        onClose={confirming ? () => setConfirming(undefined) : cancel}
      >
        {confirming ? (
          <>
            <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
              会用原歌单的最新内容替换当前歌曲。
            </Text>
            <View className="row gap-3 px-gutter pb-4">
              <SheetCancel />
              <Button primary title="更新" className="flex-1" onPress={start} />
            </View>
          </>
        ) : updating ? (
          <>
            <Text
              className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {updating.total
                ? `已获取 ${updating.got} / ${updating.total} 首`
                : `已获取 ${updating.got} 首`}
            </Text>
            <View className="row px-gutter pb-4">
              <Button title="取消" className="flex-1" onPress={cancel} />
            </View>
          </>
        ) : null}
      </Sheet>
    ) : null;

  return { request, sheets };
}
