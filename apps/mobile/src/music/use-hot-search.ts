import type { Provider } from "@repo/core";
import { useEffect, useEffectEvent, useState } from "react";

import { callPlugin } from "./call-plugin";
import { providerKey } from "./providers";

const MAX = 20;
/** 热搜变化不快，这段时间内再打开搜索页不重新请求 */
const FRESH_TIME = 10 * 60_000;

type HotSearch = { provider: Provider; words: string[] };
type State = { status: "loading" } | ({ status: "ready" } & HotSearch) | { status: "none" };

const cache = new Map<string, { at: number; words: string[] }>();

async function fetchWords(provider: Provider, signal: AbortSignal) {
  const key = providerKey(provider);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < FRESH_TIME) return cached.words;

  const all = await callPlugin(signal, (op) => provider.hotSearch!(op));
  const words = [...new Set(all.map((word) => word.trim()).filter(Boolean))].slice(0, MAX);
  cache.set(key, { at: Date.now(), words });
  return words;
}

/** 依次尝试，直到有音源给出热搜。有的平台不提供，有的会失败 */
async function firstAvailable(
  providers: Provider[],
  signal: AbortSignal,
): Promise<HotSearch | undefined> {
  for (const provider of providers) {
    // 前一个没有才试下一个
    // oxlint-disable-next-line no-await-in-loop
    const words = await fetchWords(provider, signal).catch(() => []);
    if (signal.aborted) return undefined;
    if (words.length > 0) return { provider, words };
  }
  return undefined;
}

/** 热门搜索，优先用 preferred 的，它没有时用其他音源的。只加载一次，音源变化时用 key 重新创建 */
export function useHotSearch(providers: Provider[], preferred: Provider): State {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useEffectEvent((signal: AbortSignal) => {
    const candidates = [preferred, ...providers.filter((p) => p !== preferred)];
    const supported = candidates.filter((p) => p.hotSearch);
    void firstAvailable(supported, signal).then((hot) => {
      if (!signal.aborted) setState(hot ? { status: "ready", ...hot } : { status: "none" });
    });
  });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, []);

  return state;
}
