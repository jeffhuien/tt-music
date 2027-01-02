import type { ContentEntity } from "@repo/core";
import { useSyncExternalStore } from "react";

import { getStorage } from "@/lib/local-storage";

import { entityKey } from "./use-pages";

// 播放历史，最近听的在最前，存在本机

export type Played = {
  track: ContentEntity;
  /** 最后一次播放的时间，毫秒 */
  playedAt: number;
};

const STORAGE_KEY = "play-history";
const MAX = 200;
const none: Played[] = [];
// 网页版在服务端渲染时没有存储
const isServer = typeof window === "undefined";

let history = read();
const listeners = new Set<() => void>();

function read(): Played[] {
  if (isServer) return none;
  try {
    return JSON.parse(getStorage().getItem(STORAGE_KEY) ?? "null") ?? none;
  } catch {
    // 内容损坏，当作没有
    return none;
  }
}

function update(next: Played[]) {
  history = next;
  getStorage().setItem(STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

const without = (track: ContentEntity) =>
  history.filter((item) => entityKey(item.track) !== entityKey(track));

/** 听过的歌再听一次时移到最前，不重复记录 */
export const addPlayed = (track: ContentEntity) =>
  update([{ track, playedAt: Date.now() }, ...without(track)].slice(0, MAX));

export const removePlayed = (track: ContentEntity) => update(without(track));

export const clearPlayed = () => update(none);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePlayHistory() {
  return useSyncExternalStore(
    subscribe,
    () => history,
    () => none,
  );
}
