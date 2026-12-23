// 示例音源，只在开发环境加载（见 app/_layout.tsx），插件宿主做好后删掉这个文件和 assets/sample。
// 歌单和榜单都是虚构的，与设计稿相同。
import { Image, Platform } from "react-native";

import { registerProvider } from "./providers";
import type { ContentEntity } from "./types";

const sources = {
  tx: "QQ音乐",
  wy: "网易云音乐",
  kg: "酷狗音乐",
  kw: "酷我音乐",
  mg: "咪咕音乐",
  qs: "汽水音乐",
};

const charts: [string, number][] = [
  ["热歌榜", require("@/assets/sample/chart-1.svg")],
  ["新歌榜", require("@/assets/sample/chart-2.svg")],
  ["飙升榜", require("@/assets/sample/chart-3.svg")],
  ["原创榜", require("@/assets/sample/chart-4.svg")],
  ["民谣榜", require("@/assets/sample/chart-5.svg")],
];

const playlists: [string, number][] = [
  ["深夜写字楼，适合戴耳机的 50 首", require("@/assets/sample/05.svg")],
  ["通勤路上的一点好心情", require("@/assets/sample/08.svg")],
  ["华语民谣｜把日子唱慢", require("@/assets/sample/10.svg")],
  ["一个人开车时听", require("@/assets/sample/01.svg")],
  ["下雨天，窗边，热咖啡", require("@/assets/sample/03.svg")],
  ["器乐：专注两小时", require("@/assets/sample/06.svg")],
  ["旧唱片里的城市", require("@/assets/sample/11.svg")],
  ["睡前半小时", require("@/assets/sample/09.svg")],
];

const PAGE_SIZE = 8;
const PAGES = 3;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 打包进来的图片转成网址，与真实音源返回的 artworkUrl 形式一致 */
function toUrl(asset: number | { uri: string }) {
  if (typeof asset === "object") return asset.uri;
  return Platform.OS === "web" ? undefined : Image.resolveAssetSource(asset)?.uri;
}

function entity(providerId: string, kind: string, id: string, [title, cover]: [string, number]) {
  return {
    ref: { pluginId: "sample", providerId, kind, id },
    title,
    capabilities: [],
    playlist: { artworkUrl: toUrl(cover) },
  } satisfies ContentEntity;
}

Object.entries(sources).forEach(([id, name], offset) => {
  registerProvider({
    pluginId: "sample",
    id,
    name,
    impl: {
      charts: {
        async list() {
          await wait(500);
          return { items: charts.map((chart, i) => entity(id, "chart", String(i), chart)) };
        },
      },
      playlists: {
        async list(_ref, cursor) {
          await wait(700);
          const page = Number(cursor ?? 0);
          const items = Array.from({ length: PAGE_SIZE }, (_, i) =>
            // 每个音源错开顺序，切换时能看出变化
            entity(
              id,
              "playlist",
              String(page * PAGE_SIZE + i),
              playlists[(i + offset) % playlists.length],
            ),
          );
          return { items, nextCursor: page + 1 < PAGES ? String(page + 1) : undefined };
        },
      },
    },
  });
});
