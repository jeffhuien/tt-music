import type { ContentEntity } from "@repo/core";

import { getStorage } from "@/lib/local-storage";
import { entityKey } from "@/music/use-pages";

// 记住播放队列和进度，下次打开 App 时接着放。
// 队列可能很长，进度又经常变，所以分开存，存进度时不用重写整个队列

const QUEUE_KEY = "player-queue";
const POSITION_KEY = "player-position";
// 网页版在服务端渲染时没有存储
const isServer = typeof window === "undefined";

type SavedQueue = { queue: ContentEntity[]; index: number };
/** track 是歌曲的 key，和队列里的当前歌曲对不上时作废 */
type SavedPosition = { track: string; position: number; quality?: string };

export function readSaved() {
  const saved = read<SavedQueue>(QUEUE_KEY);
  const track = saved?.queue?.[saved.index];
  if (!saved || !track) return undefined;

  const progress = read<SavedPosition>(POSITION_KEY);
  const matched = progress?.track === entityKey(track) ? progress : undefined;
  return { ...saved, position: matched?.position ?? 0, quality: matched?.quality };
}

export const saveQueue = (saved: SavedQueue) => write(QUEUE_KEY, saved);

export function savePosition(track: ContentEntity, position: number, quality?: string) {
  write(POSITION_KEY, { track: entityKey(track), position, quality } satisfies SavedPosition);
}

function read<T>(key: string): T | undefined {
  if (isServer) return undefined;
  try {
    return JSON.parse(getStorage().getItem(key) ?? "null") ?? undefined;
  } catch {
    // 内容损坏，当作没有
    return undefined;
  }
}

function write(key: string, value: unknown) {
  if (!isServer) getStorage().setItem(key, JSON.stringify(value));
}
