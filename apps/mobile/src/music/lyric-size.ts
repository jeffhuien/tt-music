import { getStorage } from "@/lib/local-storage";

/** 歌词页的歌词字号：小、中、大 */
export type LyricSize = "small" | "medium" | "large";

/** 歌词和翻译的字号、行高。中是原来的大小 */
export const LYRIC_SIZES: Record<
  LyricSize,
  { label: string; text: number; line: number; translation: number }
> = {
  small: { label: "小", text: 20, line: 28, translation: 13 },
  medium: { label: "中", text: 24, line: 34, translation: 16 },
  large: { label: "大", text: 28, line: 40, translation: 19 },
};

const SIZES = Object.keys(LYRIC_SIZES) as LyricSize[];
const DEFAULT_SIZE: LyricSize = "medium";
const STORAGE_KEY = "lyric-size";
// 网页版在服务端渲染时没有存储
const isServer = typeof window === "undefined";

export function readLyricSize(): LyricSize {
  const saved = isServer ? null : getStorage().getItem(STORAGE_KEY);
  return SIZES.find((size) => size === saved) ?? DEFAULT_SIZE;
}

export const saveLyricSize = (size: LyricSize) => getStorage().setItem(STORAGE_KEY, size);

/** 点一下按钮后换成的字号：小 → 中 → 大 → 小 */
export const sizeAfter = (size: LyricSize) => SIZES[(SIZES.indexOf(size) + 1) % SIZES.length];
