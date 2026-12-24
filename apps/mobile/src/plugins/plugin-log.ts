import type { PluginLogEntry } from "@repo/core";
import { useSyncExternalStore } from "react";

// 插件运行日志：只在内存里，每个插件留最近 MAX 条，重启 App 后清空

const MAX = 300;

/** id 递增，做列表的 key */
export type StoredLog = PluginLogEntry & { id: number };

const none: StoredLog[] = [];
let nextId = 0;
/** 新的在前 */
let logs: Record<string, StoredLog[] | undefined> = {};
const listeners = new Set<() => void>();

export function recordLog(pluginId: string, entry: PluginLogEntry) {
  const stored = { ...entry, id: nextId++ };
  logs = { ...logs, [pluginId]: [stored, ...(logs[pluginId] ?? none)].slice(0, MAX) };
  for (const listener of listeners) listener();
}

export function clearLog(pluginId: string) {
  logs = { ...logs, [pluginId]: undefined };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePluginLog(pluginId: string) {
  return useSyncExternalStore(
    subscribe,
    () => logs[pluginId] ?? none,
    () => none,
  );
}
