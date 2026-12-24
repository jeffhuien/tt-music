import type {
  JsonObject,
  JsonValue,
  MusicFault,
  OperationContext,
  PlaylistImporterImpl,
  PluginManifest,
  ProviderImpl,
  ResolveResult,
} from "../types.ts";
import type { PluginHost } from "./host.ts";
import { createHttp } from "./http.ts";
import { createModules } from "./modules.ts";

type Dispose = () => unknown;
type StorageKey = string | { key: string };

/** 插件自己定义的动作，名称和参数由插件决定 */
export type PluginAction = (input: JsonObject, op: OperationContext) => Promise<unknown>;

/** 还没做的注册接口：收下，但不会调用 */
const ignore = () => () => {};

/** 用户修改过的配置存放的位置，只保存修改后的完整配置 */
export const configKey = (pluginId: string) => `plugin-config:${pluginId}`;
/** 插件自己用 ctx.storage 存的数据的前缀 */
export const dataKeyPrefix = (pluginId: string) => `plugin-data:${pluginId}:`;

/** 插件当前的配置：用户保存过的，没有就用 manifest 里的默认值 */
export function readConfig(manifest: PluginManifest, storage: PluginHost["storage"]): JsonObject {
  const saved = storage.get(configKey(manifest.id));
  return { ...manifest.config, ...(saved === null ? {} : (JSON.parse(saved) as JsonObject)) };
}

export type PluginContext = ReturnType<typeof createContext>["ctx"];

/** 插件激活时拿到的 ctx。插件会用到、但还没做的接口给空实现，否则激活时会报错 */
export function createContext(manifest: PluginManifest, host: PluginHost) {
  const { id, version } = manifest;
  const providers = new Map<string, ProviderImpl>();
  const actions = new Map<string, PluginAction>();
  const importers = new Map<string, PlaylistImporterImpl>();
  const effects: Dispose[] = [];

  // 目前不弹授权窗口：manifest 里声明过的一律允许，没声明的拒绝
  const declared = new Set(manifest.uses?.permissions?.map((permission) => permission.key));
  const status = (key: string) => (declared.has(key) ? "granted" : "undeclared");
  const permissions = {
    query: async ({ key }: { key: string }) => ({ status: status(key) }),
    request: async ({ key }: { key: string }) => ({ status: status(key) }),
  };

  // 插件记录的错误是它已经处理过的，用 warn，避免开发时弹出全屏报错
  const log =
    (level: "debug" | "info" | "warn") =>
    (message: string, ...data: unknown[]) =>
      console[level](`[${manifest.name}] ${message}`, ...data);

  const storageKey = (key: StorageKey) =>
    `${dataKeyPrefix(id)}${typeof key === "string" ? key : key.key}`;

  const ctx = {
    plugin: { id, version, manifest },
    // 每次都重新读取，保存配置后不用重启插件就能拿到新值
    config: { get: async (): Promise<JsonObject> => readConfig(manifest, host.storage) },
    permissions,
    http: createHttp(host, (key) => status(key) === "granted"),
    providers: {
      register(providerId: string, impl: ProviderImpl) {
        providers.set(providerId, impl);
        return () => {
          if (providers.get(providerId) === impl) providers.delete(providerId);
        };
      },
    },
    actions: {
      register(actionId: string, action: PluginAction) {
        actions.set(actionId, action);
        return () => {
          if (actions.get(actionId) === action) actions.delete(actionId);
        };
      },
    },
    effects: { add: (effect: Dispose) => void effects.push(effect) },
    modules: { require: createModules(host) },
    playback: { failure: (error: MusicFault): ResolveResult => ({ ok: false, error }) },
    log: { debug: log("debug"), info: log("info"), warn: log("warn"), error: log("warn") },
    storage: {
      async get(key: StorageKey): Promise<JsonValue> {
        return JSON.parse(host.storage.get(storageKey(key)) ?? "null") as JsonValue;
      },
      set: async (key: StorageKey, value: JsonValue) =>
        host.storage.set(storageKey(key), JSON.stringify(value)),
      delete: async (key: StorageKey) => host.storage.delete(storageKey(key)),
    },

    playlistImporters: {
      register(importerId: string, impl: PlaylistImporterImpl) {
        importers.set(importerId, impl);
        return () => {
          if (importers.get(importerId) === impl) importers.delete(importerId);
        };
      },
    },

    // 以下还没做
    lyricConverters: { register: ignore },
    services: { register: ignore },
    streams: { registerTransform: ignore },
    server: {
      url: undefined,
      serve: async () => {
        throw new Error("App 不支持插件的本地服务");
      },
    },
    lifecycle: new Proxy({}, { get: () => ignore }),
    ui: {
      toast: async ({ message }: { message: string }) => log("info")(message),
      playlistImport: { open: async () => {} },
      pluginUpdate: { request: async () => ({ accepted: false, updated: false }) },
    },
  };

  /** 后登记的先清理。某一个出错不影响其余的 */
  async function dispose() {
    for (const effect of effects.splice(0).toReversed()) {
      try {
        // oxlint-disable-next-line no-await-in-loop
        await effect();
      } catch (error) {
        ctx.log.warn("清理时出错", error);
      }
    }
    providers.clear();
    actions.clear();
    importers.clear();
  }

  return { ctx, providers, actions, importers, dispose };
}
