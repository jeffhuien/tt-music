import { useEffect, useState } from "react";

import { type CoverColors, readCoverColors } from "./cover-colors";

/** 算过的封面颜色，按封面地址记住。迷你播放栏提前算好，打开播放页的第一帧就有颜色可用 */
const cache = new Map<string, CoverColors>();

/**
 * 封面的上下两色。没有封面或取色失败时是 null。
 * 换歌后新颜色还没算出来时，先保持上一首的颜色，算出来再换，背景才能平滑过渡。
 */
export function useCoverColors(url: string | undefined): CoverColors | null {
  const [colors, setColors] = useState<CoverColors | null>(null);
  const cached = url ? cache.get(url) : undefined;

  useEffect(() => {
    if (!url || cache.has(url)) return;
    const controller = new AbortController();
    readCoverColors(url, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        cache.set(url, result);
        setColors(result);
      },
      () => {
        if (!controller.signal.aborted) setColors(null);
      },
    );
    return () => controller.abort();
  }, [url]);

  return url ? (cached ?? colors) : null;
}
