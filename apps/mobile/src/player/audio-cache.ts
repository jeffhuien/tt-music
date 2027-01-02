import type { ResourceRef } from "@repo/core";

import type { AudioFile } from "./resolve";

// 网页版不缓存，由浏览器直接播放地址；手机端见 audio-cache.native.ts

/**
 * 缓存里的音频。settled 表示音质已经确认过：音源明确没有更高的，不用再问。
 * 没确认过的（上次超时、限流而换源），音质可能还能更高。
 */
export type CachedFile = AudioFile & { settled: boolean };

/** 正在下载的音频 */
export type Download = {
  uri: string;
  headers?: Record<string, string>;
  /** 已下载的比例，完整存好后才是 1 */
  readonly loaded: number;
  /** 等到播放器可以打开。下载失败时抛出错误 */
  ready(): Promise<void>;
};

export async function findCached(
  _ref: ResourceRef,
  _wanted: string,
): Promise<CachedFile | undefined> {
  return undefined;
}

export async function startDownload(
  _ref: ResourceRef,
  _wanted: string,
  { uri, headers }: CachedFile,
  _signal: AbortSignal,
): Promise<Download> {
  return { uri, headers, loaded: 1, ready: async () => {} };
}

/** 这首歌按想要的音质是否已经缓存，给列表标对勾用 */
export const useCached = (_ref: ResourceRef, _wanted: string) => false;

export async function settleCached(_ref: ResourceRef, _wanted: string) {}

export async function removeCached(_ref: ResourceRef, _wanted: string) {}

export async function cacheSize() {
  return 0;
}

export async function clearCache(_keepUri?: string) {}
