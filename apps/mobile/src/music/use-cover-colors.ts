import { useEffect, useState } from "react";

import { type CoverColors, readCoverColors } from "./cover-colors";

/** 算过的封面颜色，按封面地址记住。迷你播放栏、播放页和前后两首的预算都用它 */
const cache = new Map<string, CoverColors>();
/** 正在算的，同一张封面只算一次 */
const pending = new Map<string, Promise<CoverColors>>();

/** 取色最多等这么久，超时当作失败，背景回到默认色，不一直停在上一首的颜色上 */
const TIMEOUT = 8000;

function loadCoverColors(url: string) {
  const cached = cache.get(url);
  if (cached) return Promise.resolve(cached);
  let task = pending.get(url);
  if (!task) {
    // 几张小图，算起来很快，不随页面卸载取消，免得别处等着的人拿不到结果；只在超时时取消
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    task = readCoverColors(url, controller.signal)
      .then((result) => {
        cache.set(url, result);
        return result;
      })
      .finally(() => {
        clearTimeout(timer);
        pending.delete(url);
      });
    pending.set(url, task);
  }
  return task;
}

/** 提前算好封面颜色放进缓存，切到这首歌时直接用。失败不用管，真切过去时会再算一次 */
export function preloadCoverColors(url: string | undefined) {
  if (url) loadCoverColors(url).catch(() => {});
}

/**
 * 封面的上下两色。没有封面或取色失败时是 null。
 * 换歌后新颜色还没算出来时，先保持上一首的颜色，算出来再换，背景才能从旧颜色直接过渡到新颜色。
 */
export function useCoverColors(url: string | undefined): CoverColors | null {
  // 最近一次用过的颜色，新颜色没算好时顶替
  const [shown, setShown] = useState<CoverColors | null>(null);
  const cached = url ? cache.get(url) : undefined;
  if (cached && cached !== shown) setShown(cached);

  useEffect(() => {
    if (!url) return;
    // 缓存里有也要走一遍：渲染之后、副作用执行之前预算刚好算完时，不会再有别的通知，漏掉就一直停在上一首的颜色
    let stale = false;
    loadCoverColors(url).then(
      (result) => {
        if (!stale) setShown(result);
      },
      () => {
        if (!stale) setShown(null);
      },
    );
    return () => {
      stale = true;
    };
  }, [url]);

  return url ? (cached ?? shown) : null;
}
