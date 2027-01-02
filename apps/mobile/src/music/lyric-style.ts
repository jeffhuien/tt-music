import { getStorage } from "@/lib/local-storage";

/** 歌词页的歌词字号：小、中、大 */
export type LyricSize = "small" | "medium" | "large";
export type LyricAlign = "left" | "center";
/** 歌词页的歌词样式，用户在「歌词调整」里选，存在本机 */
export type LyricStyle = { size: LyricSize; align: LyricAlign };

/** 歌词和翻译的字号、行高。中是原来的大小 */
export const LYRIC_SIZES: Record<
  LyricSize,
  { label: string; text: number; line: number; translation: number }
> = {
  small: { label: "小", text: 20, line: 28, translation: 13 },
  medium: { label: "中", text: 24, line: 34, translation: 16 },
  large: { label: "大", text: 28, line: 40, translation: 19 },
};

const SIZE_KEY = "lyric-size";
const ALIGN_KEY = "lyric-align";
// 网页版在服务端渲染时没有存储
const isServer = typeof window === "undefined";

export function readLyricStyle(): LyricStyle {
  const size = isServer ? null : getStorage().getItem(SIZE_KEY);
  const align = isServer ? null : getStorage().getItem(ALIGN_KEY);
  return {
    size: size === "small" || size === "large" ? size : "medium",
    align: align === "center" ? "center" : "left",
  };
}

export function saveLyricStyle({ size, align }: LyricStyle) {
  getStorage().setItem(SIZE_KEY, size);
  getStorage().setItem(ALIGN_KEY, align);
}
