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
import type { PluginHost, UpdateRequest, UpdateResult } from "./host.ts";
import { createHttp } from "./http.ts";
import type { PluginLogEntry, PluginLogger } from "./log.ts";
import { createModules } from "./modules.ts";

type Dispose = () => unknown;
type StorageKey = string | { key: string };

/** 插件自己定义的动作，名称和参数由插件决定 */
export type PluginAction = (input: JsonObject, op: OperationContext) => Promise<unknown>;

/** 还没做的注册接口：收下，但不会调用 */
const ignore = () => () => {};

export type PluginContext = ReturnType<typeof createContext>["ctx"];

/** 插件激活时拿到的 ctx。插件会用到、但还没做的接口给空实现，否则激活时会报错 */
export function createContext(
  manifest: PluginManifest,
  host: PluginHost,
  requestUpdate: (pluginId: string, request: UpdateRequest) => Promise<UpdateResult>,
  record: PluginLogger,
) {
  const { id, version } = manifest;
  const providers = new Map<string, ProviderImpl>();
  const actions = new Map<string, PluginAction>();
  const importers = new Map<string, PlaylistImporterImpl>();
  const effects: Dispose[] = [];
  const appReadyHandlers = new Set<() => unknown>();

  // 目前不弹授权窗口：manifest 里声明过的一律允许，没声明的拒绝
  const declared = new Set(manifest.uses?.permissions?.map((permission) => permission.key));
  const status = (key: string) => (declared.has(key) ? "granted" : "undeclared");
  const permissions = {
    query: async ({ key }: { key: string }) => ({ status: status(key) }),
    request: async ({ key }: { key: string }) => ({ status: status(key) }),
  };

  // 插件记录的错误是它已经处理过的，控制台用 warn，避免开发时弹出全屏报错；运行日志里仍记为 error
  const log =
    (level: NonNullable<PluginLogEntry["level"]>) =>
    (message: string, ...data: unknown[]) => {
      console[level === "error" ? "warn" : level](`[${manifest.name}] ${message}`, ...data);
      const failed = level === "error";
      record({
        time: Date.now(),
        kind: "log",
        title: message,
        ok: !failed,
        level,
        detail: failed ? message : undefined,
      });
    };

  const storageKey = (key: StorageKey) =>
    `plugin-data:${id}:${typeof key === "string" ? key : key.key}`;

  const ctx = {
    plugin: { id, version, manifest },
    config: { get: async (): Promise<JsonObject> => ({ ...manifest.config }) },
    permissions,
    http: createHttp(host, (key) => status(key) === "granted", record),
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
    log: { debug: log("debug"), info: log("info"), warn: log("warn"), error: log("error") },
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
    // 只有 onAppReady 会被调用（见 appReady），其余登记后不会触发
    lifecycle: new Proxy(
      {},
      {
        get: (_, name) =>
          name === "onAppReady"
            ? (handler: () => unknown) => {
                appReadyHandlers.add(handler);
                return () => appReadyHandlers.delete(handler);
              }
            : ignore,
      },
    ),
    ui: {
      toast: async ({ message }: { message: string }) => log("info")(message),
      playlistImport: { open: async () => {} },
      pluginUpdate: { request: (request: UpdateRequest) => requestUpdate(id, request) },
    },
  };

  /** App 启动后调用，执行插件登记的 onAppReady（插件在这里检查更新）。某一个出错不影响其余的 */
  async function appReady() {
    await Promise.all(
      [...appReadyHandlers].map(async (handler) => {
        try {
          await handler();
        } catch (error) {
          ctx.log.warn("onAppReady 出错", error);
        }
      }),
    );
  }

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
    appReadyHandlers.clear();
  }

  return { ctx, providers, actions, importers, appReady, dispose };
}
