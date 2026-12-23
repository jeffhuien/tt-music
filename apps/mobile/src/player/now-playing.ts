import { useSyncExternalStore } from "react";

import type { ContentEntity } from "@/music/types";

/** 迷你播放栏需要的播放状态。播放器还没做，做好后由它调用 setNowPlaying 更新 */
export interface NowPlaying {
  track: ContentEntity;
  playing: boolean;
  /** 0 到 1 */
  progress: number;
  toggle: () => void;
  next: () => void;
}

let current: NowPlaying | null = null;
const listeners = new Set<() => void>();

export function setNowPlaying(next: NowPlaying | null) {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNowPlaying() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
