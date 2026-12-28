import type { ContentEntity, Provider } from "@repo/core";

import { findSame } from "@/music/find-same";
import { findProvider, providerKey, sourcesFor } from "@/music/providers";

import { type Download, settleCached, startDownload } from "./audio-cache";
import { isHigher } from "./quality";
import { PlayError, resolveTrack } from "./resolve";

/** 每个音源最多等这么久，包括搜索、取地址，直到收到音频数据 */
const ATTEMPT_TIMEOUT = 3000;

export type Fetched = {
  download: Download;
  quality: string;
  /** 实际使用的音源 */
  providerKey: string;
  /** 换过源时，新音源的名称 */
  switchedTo?: string;
};

/**
 * 取一首歌的音频：先用它自己的音源，不行就到其他音源里找同一首，全都不行才失败。
 * tried 是已经失败过的音源，不再尝试；新失败的也会加进去。
 */
export async function fetchTrack(
  track: ContentEntity,
  wanted: string,
  tried: Set<string>,
  signal: AbortSignal,
): Promise<Fetched> {
  const errors: PlayError[] = [];
  // 之前有音源失败过，就不能确定音质只有这么高
  let settled = tried.size === 0;
  const sources = sourcesFor(track.ref);
  if (sources.length === 0) throw new PlayError("没有可用的音源，请先安装或启用插件", "auth");

  for (const provider of sources) {
    const key = providerKey(provider);
    if (tried.has(key)) continue;
    const isOwn = provider.id === track.ref.providerId;
    try {
      // 一个一个试，前面的失败了才轮到后面的
      // oxlint-disable-next-line no-await-in-loop, no-loop-func
      return await attempt(provider, signal, async (attemptSignal) => {
        const target = isOwn ? track : await findSame(track, provider, attemptSignal);
        if (!target) throw new PlayError("没有这首歌", "missing");
        const file = await resolveTrack(target, provider, wanted, attemptSignal);
        return {
          download: await startDownload(track.ref, wanted, { ...file, settled }, attemptSignal),
          quality: file.quality,
          providerKey: key,
          switchedTo: isOwn ? undefined : provider.name,
        };
      });
    } catch (error) {
      if (signal.aborted) throw error;
      tried.add(key);
      const failure = error as PlayError;
      errors.push(failure);
      if (failure.kind !== "missing") settled = false;
    }
  }

  const auth = errors.find((error) => error.kind === "auth");
  if (auth) throw auth;
  if (errors.length > 0 && errors.every((error) => error.kind === "offline")) {
    throw new PlayError("所有音源都没有响应，请检查网络", "offline");
  }
  throw new PlayError("所有音源都无法播放", "missing");
}

/**
 * 缓存的音质比想要的低时，问歌曲自己的音源现在有没有更高的，有就重新下载。
 * 没有或没取到时返回 undefined，继续用缓存。
 */
export async function fetchBetter(
  track: ContentEntity,
  wanted: string,
  cachedQuality: string,
  tried: Set<string>,
  signal: AbortSignal,
): Promise<Fetched | undefined> {
  const provider = findProvider(track.ref);
  if (!provider?.impl.tracks?.resolve || tried.has(providerKey(provider))) return undefined;

  try {
    return await attempt(provider, signal, async (attemptSignal) => {
      const file = await resolveTrack(track, provider, wanted, attemptSignal);
      if (!isHigher(file.quality, cachedQuality)) {
        await settleCached(track.ref, wanted);
        return undefined;
      }
      return {
        download: await startDownload(track.ref, wanted, { ...file, settled: true }, attemptSignal),
        quality: file.quality,
        providerKey: providerKey(provider),
      };
    });
  } catch (error) {
    if (signal.aborted) throw error;
    if ((error as PlayError).kind === "missing") await settleCached(track.ref, wanted);
    return undefined;
  }
}

/** 试一个音源，超时就取消。失败时抛出的都是 PlayError，除非是 signal 取消的 */
async function attempt<T>(
  provider: Provider,
  signal: AbortSignal,
  run: (signal: AbortSignal) => Promise<T>,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, ATTEMPT_TIMEOUT);
  // 开始播放后也要保留：切歌时靠它取消下载
  signal.addEventListener("abort", cancel);

  try {
    return await run(controller.signal);
  } catch (error) {
    if (signal.aborted) throw error;
    console.warn(`${provider.name} 播放失败`, controller.signal.aborted ? "超时" : error);
    cancel();
    // 超时，或插件自己出错，都算没有响应
    throw error instanceof PlayError ? error : new PlayError(String(error), "offline");
  } finally {
    clearTimeout(timer);
  }
}
