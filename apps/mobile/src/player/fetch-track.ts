import type { ContentEntity } from "@repo/core";

import { findSame } from "@/music/find-same";
import { providerKey, sourcesFor } from "@/music/providers";

import { type Download, startDownload } from "./audio-cache";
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
  const sources = sourcesFor(track.ref);
  if (sources.length === 0) throw new PlayError("没有可用的音源，请先安装或启用插件", "auth");

  for (const provider of sources) {
    const key = providerKey(provider);
    if (tried.has(key)) continue;
    const isOwn = provider.id === track.ref.providerId;
    const attempt = new AbortController();
    const cancel = () => attempt.abort();
    const timer = setTimeout(cancel, ATTEMPT_TIMEOUT);
    // 开始播放后也要保留：切歌时靠它取消下载
    signal.addEventListener("abort", cancel);

    try {
      // 一个一个试，前面的失败了才轮到后面的
      /* oxlint-disable no-await-in-loop */
      const target = isOwn ? track : await findSame(track, provider, attempt.signal);
      if (!target) throw new PlayError("没有这首歌", "missing");
      const file = await resolveTrack(target, provider, wanted, attempt.signal);
      const download = await startDownload(track.ref, wanted, file, attempt.signal);
      /* oxlint-enable no-await-in-loop */
      return {
        download,
        quality: file.quality,
        providerKey: key,
        switchedTo: isOwn ? undefined : provider.name,
      };
    } catch (error) {
      if (signal.aborted) throw error;
      tried.add(key);
      // 超时，或插件自己出错，都算没有响应
      errors.push(error instanceof PlayError ? error : new PlayError(String(error), "offline"));
      console.warn(`${provider.name} 播放失败`, attempt.signal.aborted ? "超时" : error);
      cancel();
    } finally {
      clearTimeout(timer);
    }
  }

  const auth = errors.find((error) => error.kind === "auth");
  if (auth) throw auth;
  if (errors.length > 0 && errors.every((error) => error.kind === "offline")) {
    throw new PlayError("所有音源都没有响应，请检查网络", "offline");
  }
  throw new PlayError("所有音源都无法播放", "missing");
}
