import type { ContentEntity, Provider } from "@repo/core";

import { callPlugin } from "./call-plugin";

/** 时长相差超过这么多，就当成另一个版本（现场、伴奏、片段） */
const MAX_DURATION_GAP = 5000;

/** 在另一个音源里找同一首歌，用于换源。找不到时返回 undefined */
export async function findSame(track: ContentEntity, provider: Provider, signal: AbortSignal) {
  const query = [track.title, track.metadata?.artists[0]].filter(Boolean).join(" ");
  const { items } = await callPlugin(signal, (op) =>
    provider.impl.tracks!.search!({ query, kinds: ["track"], filters: {}, limit: 20 }, op),
  );
  return items.find((item) => isSame(item, track));
}

/** 宁可找不到，也不要换成翻唱或别的版本 */
function isSame(a: ContentEntity, b: ContentEntity) {
  if (simplify(a.title) !== simplify(b.title)) return false;

  const artists = (b.metadata?.artists ?? []).map(simplify);
  if (artists.length > 0 && !a.metadata?.artists.some((name) => artists.includes(simplify(name)))) {
    return false;
  }

  const [x, y] = [durationOf(a), durationOf(b)];
  return !x || !y || Math.abs(x - y) <= MAX_DURATION_GAP;
}

const durationOf = ({ metadata, durationMs }: ContentEntity) => metadata?.durationMs ?? durationMs;

/** 忽略大小写、全半角、空格和标点的区别 */
const simplify = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll(/[\s\-_·.,。、!?'"‘’“”()[\]【】《》&/:]/g, "");
