import { useSyncExternalStore } from "react";

import type { Provider } from "./types";

// 音源注册表。插件宿主激活插件时调用 registerProvider，停用时执行返回的注销函数

const none: Provider[] = [];
let providers = none;
const listeners = new Set<() => void>();

function update(next: Provider[]) {
  providers = next;
  for (const listener of listeners) listener();
}

export const providerKey = (p: Provider) => `${p.pluginId}/${p.id}`;

export function registerProvider(provider: Provider) {
  const key = providerKey(provider);
  update([...providers.filter((p) => providerKey(p) !== key), provider]);
  return () => update(providers.filter((p) => p !== provider));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useProviders() {
  return useSyncExternalStore(
    subscribe,
    () => providers,
    () => none,
  );
}
