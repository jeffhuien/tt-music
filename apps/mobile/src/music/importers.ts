import type { Importer } from "@repo/core";
import { useSyncExternalStore } from "react";

// 导入来源注册表。插件加载后调用 registerImporter，停用时执行返回的注销函数

const none: Importer[] = [];
let importers = none;
const listeners = new Set<() => void>();

function update(next: Importer[]) {
  importers = next;
  for (const listener of listeners) listener();
}

const sameImporter = (a: Importer, b: Importer) => a.pluginId === b.pluginId && a.id === b.id;

export function registerImporter(importer: Importer) {
  update([...importers.filter((i) => !sameImporter(i, importer)), importer]);
  return () => update(importers.filter((i) => i !== importer));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useImporters() {
  return useSyncExternalStore(
    subscribe,
    () => importers,
    () => none,
  );
}
