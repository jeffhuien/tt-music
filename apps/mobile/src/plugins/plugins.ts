import {
  compilePlugin,
  COMPILER_VERSION,
  configKey,
  dataKeyPrefix,
  type JsonObject,
  type LoadedPlugin,
  loadPlugin,
  type PluginManifest,
} from "@repo/core";
import { useSyncExternalStore } from "react";

import { getStorage } from "@/lib/local-storage";
import { registerImporter } from "@/music/importers";
import { registerProvider } from "@/music/providers";

import { host } from "./host";

// 已安装的插件：安装、启用、停用、改配置、移除，并在启动时恢复

export type InstalledPlugin = {
  id: string;
  name: string;
  version: string;
  providerCount: number;
  enabled: boolean;
  /** 详情页用。旧版本安装的没有，下次加载成功时补上 */
  manifest?: PluginManifest;
};

type State = {
  /** 启动时启用的插件还没加载完 */
  restoring: boolean;
  plugins: InstalledPlugin[];
  /** 启用了但没能加载的插件，值是原因 */
  errors: Record<string, string | undefined>;
};

const LIST_KEY = "plugins";
const sourceKey = (id: string) => `plugin-source:${id}`;
const compiledKey = (id: string) => `plugin-compiled:${id}`;
/** 缓存的第一行是改写规则的版本 */
const compiledHeader = `//${COMPILER_VERSION}\n`;

const initial: State = { restoring: true, plugins: [], errors: {} };
let state = initial;
const listeners = new Set<() => void>();
/** 正在运行的插件，值是停止函数 */
const running = new Map<string, () => Promise<void>>();

function update(next: Partial<State>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function savePlugins(plugins: InstalledPlugin[]) {
  getStorage().setItem(LIST_KEY, JSON.stringify(plugins));
  update({ plugins });
}

const setError = (id: string, message: string | undefined) =>
  update({ errors: { ...state.errors, [id]: message } });

function run({ manifest, providers, importers, dispose }: LoadedPlugin) {
  // 旧版本安装的插件没有保存 manifest，趁这次加载补上
  if (state.plugins.some((p) => p.id === manifest.id && !p.manifest)) {
    savePlugins(state.plugins.map((p) => (p.id === manifest.id ? { ...p, manifest } : p)));
  }
  const unregister = [...providers.map(registerProvider), ...importers.map(registerImporter)];
  running.set(manifest.id, async () => {
    running.delete(manifest.id);
    for (const remove of unregister) remove();
    await dispose();
  });
}

const stop = async (id: string) => running.get(id)?.();

function saveCompiled(id: string, code: string) {
  try {
    getStorage().setItem(compiledKey(id), compiledHeader + code);
  } catch {
    // 只是缓存，存不下就每次启动重新改写
    getStorage().removeItem(compiledKey(id));
  }
}

function readCompiled(id: string) {
  const cached = getStorage().getItem(compiledKey(id));
  if (cached?.startsWith(compiledHeader)) return cached;
  const source = getStorage().getItem(sourceKey(id));
  if (source === null) throw new Error("插件文件丢失，请重新安装");
  const code = compilePlugin(source);
  saveCompiled(id, code);
  return code;
}

/** 加载已保存的插件。失败时记下原因，不抛出 */
async function start(id: string) {
  try {
    run(await loadPlugin(readCompiled(id), host));
    setError(id, undefined);
  } catch (error) {
    console.warn(`插件 ${id} 加载失败`, error);
    setError(id, (error as Error).message);
  }
}

/** 安装、启停依次执行，避免同一个插件同时被加载和停止 */
let queue: Promise<unknown> = Promise.resolve();
function enqueue(task: () => Promise<void>) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

let restored = false;

/** 启动时调用一次 */
export function restorePlugins() {
  if (restored) return;
  restored = true;
  const plugins = JSON.parse(getStorage().getItem(LIST_KEY) ?? "[]") as InstalledPlugin[];
  update({ plugins });
  void enqueue(async () => {
    for (const { id, enabled } of plugins) {
      // oxlint-disable-next-line no-await-in-loop
      if (enabled) await start(id);
    }
    update({ restoring: false });
  });
}

/** 安装插件。已经装过同一个插件时替换成新的。失败时抛出，原来的不受影响 */
export function installPlugin(source: string) {
  return enqueue(async () => {
    const code = compilePlugin(source);
    const loaded = await loadPlugin(code, host);
    const { id, name, version } = loaded.manifest;
    const plugin = {
      id,
      name,
      version,
      providerCount: loaded.providers.length,
      enabled: true,
      manifest: loaded.manifest,
    };
    const exists = state.plugins.some((p) => p.id === id);
    try {
      getStorage().setItem(sourceKey(id), source);
      saveCompiled(id, code);
      savePlugins(
        exists ? state.plugins.map((p) => (p.id === id ? plugin : p)) : [...state.plugins, plugin],
      );
    } catch (error) {
      await loaded.dispose();
      throw new Error("保存失败，存储空间可能不足", { cause: error });
    }

    await stop(id);
    run(loaded);
    setError(id, undefined);
  });
}

export function setPluginEnabled(id: string, enabled: boolean) {
  // 开关立即变化，加载在后面排队
  savePlugins(state.plugins.map((p) => (p.id === id ? { ...p, enabled } : p)));
  return enqueue(async () => {
    // 排队期间可能又被切换过，以最新的为准
    const wanted = state.plugins.find((p) => p.id === id)?.enabled;
    if (!wanted) await stop(id);
    else if (!running.has(id)) await start(id);
  });
}

/** 保存配置。插件在运行时重新加载一次，让只在启动时读配置的插件也能用上新值 */
export function savePluginConfig(id: string, config: JsonObject) {
  getStorage().setItem(configKey(id), JSON.stringify(config));
  return enqueue(async () => {
    // 启用了但加载失败的插件（如卡密失效）也要重试
    if (!state.plugins.find((p) => p.id === id)?.enabled) return;
    await stop(id);
    await start(id);
  });
}

/** 移除插件：停止运行，并删除它的文件、配置和它自己存的数据 */
export function removePlugin(id: string) {
  return enqueue(async () => {
    await stop(id);
    const storage = getStorage();
    const prefix = dataKeyPrefix(id);
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) {
      if (key?.startsWith(prefix)) storage.removeItem(key);
    }
    for (const key of [sourceKey(id), compiledKey(id), configKey(id)]) storage.removeItem(key);
    savePlugins(state.plugins.filter((p) => p.id !== id));
    setError(id, undefined);
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePlugins() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
}
