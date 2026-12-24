import type { ContentEntity, Importer } from "@repo/core";

import { callPlugin } from "./call-plugin";
import { appendPage } from "./use-pages";

const PAGE_SIZE = 50;

export type ImportedPlaylist = {
  name: string;
  cover?: string;
  tracks: ContentEntity[];
};

type Progress = { got: number; total?: number };

/**
 * 按插件给的链接或 ID 逐页取回整个歌单。取消或失败时抛出错误，不会留下残缺的结果。
 * 翻页停止的条件见 appendPage：没有下一页、某页没有新歌曲、或下一页游标和这一页相同
 */
export async function importPlaylist(
  importer: Importer,
  value: string,
  signal: AbortSignal,
  onProgress: (progress: Progress) => void,
): Promise<ImportedPlaylist> {
  let list: { items: ContentEntity[]; cursor?: string } = { items: [] };
  let name: string | undefined;
  let cover: string | undefined;
  let total: number | undefined;

  do {
    const { cursor } = list;
    // oxlint-disable-next-line no-await-in-loop
    const page = await callPlugin(signal, (op) =>
      importer.getTracks({ value, cursor, limit: PAGE_SIZE }, op),
    );
    name ??= page.name;
    cover ??= page.playlist?.artworkUrl;
    total ??= page.playlist?.trackCount ?? page.totalEstimate;
    list = appendPage(list, page);
    onProgress({ got: list.items.length, total });
  } while (list.cursor);

  if (list.items.length === 0) throw new Error("没有获取到歌曲，请确认歌单是公开的");
  return {
    name: name || `${importer.name}歌单`,
    cover: cover ?? list.items[0]?.metadata?.artworkUrl,
    tracks: list.items,
  };
}
