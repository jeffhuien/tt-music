import Constants, { ExecutionEnvironment } from "expo-constants";
import { fetch } from "expo/fetch";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { getStorage } from "@/lib/local-storage";

import { removeApks } from "./apk";

// 应用内更新：读服务器上的 latest.json，有新版就下载完整的 APK，交给系统安装。
// 只在安卓正式包里启用；测试包在 app.config.ts 里去掉了更新地址

export type AppUpdate = {
  versionCode: number;
  version: string;
  /** 安装包文件名，也是下载后存在本机的名字 */
  file: string;
  /** 完整下载地址，安装包放在别处（比如对象存储）时用。没有就从 latest.json 同目录下载 */
  url?: string;
  size: number;
  sha256: string;
  notes: string[];
  /** 低于这个版本的 App 每次启动都提示，不管之前有没有点过取消 */
  minVersionCode?: number;
};

type Saved = {
  checkedAt: number;
  /** 上次检查到的版本，一天内重开 App 不用再请求 */
  latest?: AppUpdate;
  /** 点过取消的版本，不再自动弹出 */
  dismissed?: number;
};

const STORAGE_KEY = "app-update";
const CHECK_INTERVAL = 24 * 60 * 60 * 1000;
const TIMEOUT = 10_000;

const config = Constants.expoConfig;
const updateUrl: unknown = config?.extra?.updateUrl;
const currentCode = config?.android?.versionCode ?? 0;

/** Expo Go 和开发版里的版本号不是安装包的，不能用来比较 */
export const updateSupported =
  Platform.OS === "android" &&
  !__DEV__ &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  typeof updateUrl === "string" &&
  currentCode > 0;

type State = {
  /** 比当前新的版本 */
  available?: AppUpdate;
  /** 是否显示更新弹层 */
  prompting: boolean;
};

const none: State = { prompting: false };
let saved = updateSupported ? read() : { checkedAt: 0 };
let state: State = { available: newer(saved.latest), prompting: false };
const listeners = new Set<() => void>();

function read(): Saved {
  try {
    const value = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? "{}") as Partial<Saved>;
    return {
      checkedAt: Number(value.checkedAt) || 0,
      latest: value.latest && parseUpdate(value.latest),
      dismissed: value.dismissed,
    };
  } catch {
    return { checkedAt: 0 };
  }
}

function save(next: Partial<Saved>) {
  saved = { ...saved, ...next };
  getStorage().setItem(STORAGE_KEY, JSON.stringify(saved));
}

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function newer(update: AppUpdate | undefined) {
  return update && update.versionCode > currentCode ? update : undefined;
}

/** 内容不对就抛出错误，不要拿残缺的信息去下载 */
function parseUpdate(value: unknown): AppUpdate {
  const { versionCode, version, file, url, size, sha256, notes, minVersionCode } = (value ??
    {}) as Partial<AppUpdate>;
  if (
    !Number.isSafeInteger(versionCode) ||
    typeof version !== "string" ||
    // 文件名会拼进本机路径，不能带目录
    typeof file !== "string" ||
    !/^[\w-][\w.-]*\.apk$/.test(file) ||
    (url !== undefined && !(typeof url === "string" && /^https?:\/\/\S+$/i.test(url))) ||
    !Number.isSafeInteger(size) ||
    typeof sha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(sha256)
  ) {
    throw new Error("服务器返回的版本信息不正确");
  }
  return {
    versionCode: versionCode as number,
    version,
    file,
    url,
    size: size as number,
    sha256,
    notes: Array.isArray(notes) ? notes.filter((note) => typeof note === "string") : [],
    minVersionCode: Number.isSafeInteger(minVersionCode) ? minVersionCode : undefined,
  };
}

export const apkUrl = (update: AppUpdate) =>
  update.url ?? new URL(update.file, updateUrl as string).href;

/** 检查更新，返回比当前新的版本。失败时抛出可以直接显示给用户的错误 */
export async function checkUpdate(): Promise<AppUpdate | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  const fail = () => {
    throw new Error(controller.signal.aborted ? "连接超时" : "请检查网络");
  };
  try {
    const response = await fetch(updateUrl as string, { signal: controller.signal }).catch(fail);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text().catch(fail);
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error("服务器返回的版本信息不正确");
    }
    const latest = parseUpdate(json);
    save({ checkedAt: Date.now(), latest });
    const available = newer(latest);
    setState({ available });
    return available;
  } finally {
    clearTimeout(timer);
  }
}

/** 启动后调用：每天最多请求一次，失败不打扰用户 */
export async function autoCheckUpdate() {
  if (!updateSupported) return;
  const elapsed = Date.now() - saved.checkedAt;
  // 小于 0 说明手机时间往回调过
  if (elapsed < 0 || elapsed >= CHECK_INTERVAL) {
    await checkUpdate().catch((error: unknown) => console.warn("检查更新失败", error));
  }
  const { available } = state;
  if (!available) {
    // 已经是最新版，之前下载的安装包用不上了
    removeApks();
    return;
  }
  const outdated = currentCode < (available.minVersionCode ?? 0);
  if (outdated || available.versionCode !== saved.dismissed) promptUpdate();
}

export const promptUpdate = () => setState({ prompting: true });

/** 关闭更新弹层，这个版本不再自动弹出 */
export function dismissUpdate() {
  save({ dismissed: state.available?.versionCode });
  setState({ prompting: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppUpdate() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => none,
  );
}
