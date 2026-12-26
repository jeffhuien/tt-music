import type { ResourceRef } from "@repo/core";

import type { AudioFile } from "./resolve";

// 网页版不缓存，由浏览器直接播放地址；手机端见 audio-cache.native.ts

/** 正在下载的音频，下载完之前就可以播放 */
export type Download = {
  uri: string;
  headers?: Record<string, string>;
  /** 已下载的比例，完整存好后才是 1 */
  readonly loaded: number;
  /** 等到下载了这么多。下载失败时抛出错误 */
  reach(ratio: number): Promise<void>;
};

export async function findCached(
  _ref: ResourceRef,
  _wanted: string,
): Promise<AudioFile | undefined> {
  return undefined;
}

export async function startDownload(
  _ref: ResourceRef,
  _wanted: string,
  { uri, headers }: AudioFile,
  _signal: AbortSignal,
): Promise<Download> {
  return { uri, headers, loaded: 1, reach: async () => {} };
}

export async function removeCached(_ref: ResourceRef, _wanted: string) {}

export async function cacheSize() {
  return 0;
}

export async function clearCache(_keepUri?: string) {}
