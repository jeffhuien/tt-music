import type { Provider, ResourceRef } from "@repo/core";
import { useSyncExternalStore } from "react";

// 音源注册表。插件加载后调用 registerProvider，停用时执行返回的注销函数

const none: Provider[] = [];
let providers = none;
const listeners = new Set<() => void>();

function update(next: Provider[]) {
  providers = next;
  for (const listener of listeners) listener();
}

export const providerKey = (p: { pluginId: string; id: string }) => `${p.pluginId}/${p.id}`;

export function registerProvider(provider: Provider) {
  const key = providerKey(provider);
  update([...providers.filter((p) => providerKey(p) !== key), provider]);
  return () => update(providers.filter((p) => p !== provider));
}

/** 歌曲所属的音源。聚合搜出来的歌，ref 里是真实平台，由那个平台播放 */
export const findProvider = (ref: ResourceRef) =>
  providers.find((p) => p.id === ref.providerId && (!ref.pluginId || p.pluginId === ref.pluginId));

/** 能播放这首歌的音源：它自己的排最前，其余的用于换源。聚合音源只能搜索，不在其中 */
export function sourcesFor(ref: ResourceRef) {
  const own = findProvider(ref);
  const others = providers.filter(
    ({ id, impl }) => id !== ref.providerId && impl.tracks?.resolve && impl.tracks.search,
  );
  return own?.impl.tracks?.resolve ? [own, ...others] : others;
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
