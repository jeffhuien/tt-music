import { TextDecoder } from "@exodus/bytes/encoding.js";
import { Buffer } from "buffer";

import type { IconRef, Importer, PluginManifest, Provider, ProviderImpl } from "../types.ts";
import { asyncGeneratorHelpers, NOT_A_PLUGIN } from "./compile.ts";
import { createContext, type PluginAction, type PluginContext } from "./context.ts";
import type { PluginHost, UpdateRequest, UpdateResult } from "./host.ts";
import { type PluginLogEntry, type PluginLogger, traceCall, traceProvider } from "./log.ts";
import { createModules } from "./modules.ts";

export { COMPILER_VERSION, compilePlugin } from "./compile.ts";
export type { HttpRequest, HttpResponse, PluginHost, UpdateRequest, UpdateResult } from "./host.ts";
export type { PluginLogEntry, PluginLogger } from "./log.ts";

const ACTIVATE_TIMEOUT = 15_000;

export interface LoadedPlugin {
  manifest: PluginManifest;
  /** 按 manifest 里的顺序 */
  providers: Provider[];
  /** 导入来源，按 manifest 里的顺序 */
  importers: Importer[];
  /** App 启动后调用：执行插件登记的 onAppReady，插件在这里检查更新 */
  appReady(): Promise<void>;
  /** 停用：执行插件登记的清理函数 */
  dispose(): Promise<void>;
}

/**
 * 执行 compilePlugin 改写过的插件代码并激活。失败时抛出的错误可以直接显示给用户。
 *
 * 插件和 App 在同一个 JS 环境里运行，没有隔离：它能访问 App 能访问的一切。
 */
export async function loadPlugin(
  code: string,
  host: PluginHost,
  /** 插件要求更新自己时调用：下载新文件并安装 */
  requestUpdate: (pluginId: string, request: UpdateRequest) => Promise<UpdateResult>,
  onLog: (pluginId: string, entry: PluginLogEntry) => void,
): Promise<LoadedPlugin> {
  const { manifest, activate, resources } = evaluate(code, host);
  const record: PluginLogger = (entry) => onLog(manifest.id, entry);
  const { ctx, providers, actions, importers, appReady, dispose } = createContext(
    manifest,
    host,
    requestUpdate,
    record,
  );

  try {
    await withTimeout(activate(ctx));
  } catch (error) {
    await dispose();
    throw new Error(`插件启动失败，${messageOf(error)}`, { cause: error });
  }

  return {
    manifest,
    providers: (manifest.provides?.providers ?? []).flatMap(
      ({ id, name, icon, qualities = [] }) => {
        const registered = providers.get(id);
        const impl = registered && traceProvider(id, registered, record);
        return impl
          ? [
              {
                pluginId: manifest.id,
                id,
                name,
                icon: iconOf(icon, resources),
                qualities,
                impl,
                hotSearch: hotSearchOf(id, impl, actions),
              },
            ]
          : [];
      },
    ),
    importers: (manifest.provides?.importers ?? []).flatMap(({ id, title, ...declaration }) => {
      const impl = importers.get(id);
      return impl
        ? [
            {
              ...declaration,
              id,
              name: title,
              pluginId: manifest.id,
              getTracks: (request, op) =>
                traceCall(record, `${id} getTracks`, op.signal, () => impl.getTracks(request, op)),
            },
          ]
        : [];
    }),
    appReady,
    dispose,
  };
}

/** 宿主图标只返回名字，由界面找对应的图片；插件自带的转成 data 地址，没写 mime 的是 SVG 源码 */
function iconOf(icon: IconRef | undefined, resources: PluginResources) {
  if (icon?.kind !== "asset") return icon?.name;
  const file = resources[icon.resource];
  if (!file) return undefined;
  const { type, value, mime = "image/svg+xml" } = file;
  const base64 = type === "base64" ? value : Buffer.from(value).toString("base64");
  return `data:${mime};base64,${base64}`;
}

/** 热门搜索词。标准接口是 tracks.hotSearch，也有插件只提供 search.hot 动作 */
function hotSearchOf(
  id: string,
  { tracks }: ProviderImpl,
  actions: Map<string, PluginAction>,
): Provider["hotSearch"] {
  if (tracks?.hotSearch) return (op) => tracks.hotSearch!(op);

  const action = actions.get("search.hot");
  if (!action || !tracks?.search) return undefined;
  return async (op) => {
    const result = (await action({ source: id }, op)) as { list?: unknown } | undefined;
    return Array.isArray(result?.list) ? result.list.map(String) : [];
  };
}

type PluginResources = Record<
  string,
  { type: "text" | "base64"; value: string; mime?: string } | undefined
>;

type PluginExports = {
  manifest?: Partial<PluginManifest>;
  activate?: (ctx: PluginContext) => Promise<unknown>;
  resources?: PluginResources;
};

function evaluate(code: string, host: PluginHost) {
  const scope = {
    exports: {} as PluginExports,
    // 手机上自带的 TextDecoder 不支持 gb18030，酷我歌词要用
    TextDecoder,
    // 插件记录的错误是它已经处理过的，用 warn，避免开发时弹出报错盖住界面
    console: Object.assign(Object.create(console), { error: console.warn }),
    ...asyncGeneratorHelpers,
  };
  // 插件约定从这个全局函数取宿主提供的模块
  Object.assign(globalThis, { __ceruRequire: createModules(host) });

  try {
    // 运行插件本来就是执行用户安装的代码
    // oxlint-disable-next-line typescript/no-implied-eval, no-new-func
    const run = new Function(...Object.keys(scope), code);
    run(...Object.values(scope));
  } catch (error) {
    console.warn("插件文件运行失败", error);
    throw new Error(NOT_A_PLUGIN, { cause: error });
  }

  const { manifest, activate, resources = {} } = scope.exports;
  if (!isManifest(manifest) || typeof activate !== "function") throw new Error(NOT_A_PLUGIN);
  const { hostApi, logicRuntime } = manifest.engines;
  if (!/^\D*3(\.|$)/.test(hostApi) || logicRuntime !== "ceru-js@1") {
    throw new Error(`插件需要的宿主版本不受支持（${hostApi}，${logicRuntime}）`);
  }
  return { manifest, activate, resources };
}

function isManifest(value: Partial<PluginManifest> | undefined): value is PluginManifest {
  return (
    value?.manifestVersion === 3 &&
    [value.id, value.name, value.version, value.engines?.hostApi].every(
      (field) => typeof field === "string" && field !== "",
    )
  );
}

async function withTimeout(work: Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("等待超时")), ACTIVATE_TIMEOUT);
  });
  try {
    await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
