import { useEffect, useEffectEvent, useRef, useState } from "react";

import { callPlugin } from "./call-plugin";
import type { ContentEntity, Page, Provider, ProviderImpl } from "./types";

type Feed = {
  charts: ContentEntity[];
  playlists: ContentEntity[];
  /** 为空表示没有下一页 */
  cursor?: string;
};

type State =
  | { status: "loading" }
  | { status: "error" }
  | ({ status: "ready"; more: "idle" | "loading" | "error" } & Feed);

export const entityKey = ({ ref }: ContentEntity) => `${ref.providerId}/${ref.kind}/${ref.id}`;

/** 接上新的一页。插件可能重复返回同一页，要去重，也要避免一直翻不到头 */
function append(feed: Feed, page: Page<ContentEntity>): Feed {
  const seen = new Set(feed.playlists.map(entityKey));
  const fresh = page.items.filter((item) => {
    const key = entityKey(item);
    return !seen.has(key) && seen.add(key);
  });
  const stuck = fresh.length === 0 || page.nextCursor === feed.cursor;
  return {
    charts: feed.charts,
    playlists: [...feed.playlists, ...fresh],
    cursor: stuck ? undefined : page.nextCursor,
  };
}

async function loadFirst(impl: ProviderImpl, signal: AbortSignal): Promise<State> {
  const [charts, playlists] = await Promise.allSettled([
    callPlugin(signal, async (op) => impl.charts?.list?.(op)),
    callPlugin(signal, async (op) => impl.playlists?.list?.(undefined, undefined, op)),
  ]);
  const chartItems = charts.status === "fulfilled" ? (charts.value?.items ?? []) : [];
  const page = playlists.status === "fulfilled" ? playlists.value : undefined;
  const failed = charts.status === "rejected" || playlists.status === "rejected";

  // 只坏了一个分区时，照常显示另一个
  if (failed && chartItems.length === 0 && !page?.items.length) return { status: "error" };

  return {
    status: "ready",
    more: playlists.status === "rejected" ? "error" : "idle",
    ...append({ charts: chartItems, playlists: [] }, page ?? { items: [] }),
  };
}

/** 首页数据：排行榜和推荐歌单。音源没实现的分区直接留空 */
export function useHomeFeed({ impl }: Provider) {
  const [state, setState] = useState<State>({ status: "loading" });
  const controller = useRef(new AbortController());

  function load() {
    controller.current.abort();
    const { signal } = (controller.current = new AbortController());
    void loadFirst(impl, signal).then((next) => {
      if (!signal.aborted) setState(next);
    });
  }

  const start = useEffectEvent(load);
  useEffect(() => {
    start();
    return () => controller.current.abort();
  }, []);

  function retry() {
    setState({ status: "loading" });
    load();
  }

  async function loadMore() {
    const { signal } = controller.current;
    if (state.status !== "ready" || state.more === "loading") return;
    // 第一页就失败时没有游标，仍可以重试
    if (!state.cursor && state.more !== "error") return;

    setState({ ...state, more: "loading" });
    try {
      const page = await callPlugin(signal, async (op) =>
        impl.playlists?.list?.(undefined, state.cursor, op),
      );
      setState({ status: "ready", more: "idle", ...append(state, page ?? { items: [] }) });
    } catch {
      if (!signal.aborted) setState({ ...state, more: "error" });
    }
  }

  return { state, retry, loadMore };
}
