import type { AppUpdate } from "./app-update";

// 网页版没有安装包；手机端见 apk.native.ts

export async function downloadApk(
  _url: string,
  _update: AppUpdate,
  _onProgress: (ratio: number) => void,
  _signal: AbortSignal,
): Promise<string> {
  throw new Error("网页版不支持更新");
}

export async function installApk(_uri: string) {}

export function removeApks() {}
