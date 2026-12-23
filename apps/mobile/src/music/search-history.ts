import { useSyncExternalStore } from "react";

import { getStorage } from "@/lib/local-storage";

// 搜索历史，最近的在最前，存在本机

const STORAGE_KEY = "search-history";
const MAX = 20;
const none: string[] = [];
// 网页版在服务端渲染时没有存储
const isServer = typeof window === "undefined";

let history = read();
const listeners = new Set<() => void>();

function read(): string[] {
  if (isServer) return none;
  try {
    const saved: unknown = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : none;
  } catch {
    return none;
  }
}

function update(next: string[]) {
  history = next;
  getStorage().setItem(STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

/** 搜过的词再搜一次时移到最前，不重复记录 */
export const addSearch = (query: string) =>
  update([query, ...history.filter((item) => item !== query)].slice(0, MAX));

export const removeSearch = (query: string) => update(history.filter((item) => item !== query));

export const clearSearches = () => update(none);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSearchHistory() {
  return useSyncExternalStore(
    subscribe,
    () => history,
    () => none,
  );
}
