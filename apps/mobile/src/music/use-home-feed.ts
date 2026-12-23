import type { ContentEntity, OperationContext, Page, Provider, ResourceRef } from "@repo/core";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { callPlugin } from "./call-plugin";

type Feed = {
  charts: ContentEntity[];
  playlists: ContentEntity[];
  /** 歌单所属的分类，翻页时要用同一个 */
  category?: ResourceRef;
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
    ...feed,
    playlists: [...feed.playlists, ...fresh],
    cursor: stuck ? undefined : page.nextCursor,
  };
}

/** 推荐歌单取第一个分类，一般是「热门」 */
async function firstCategory({ pluginId, id, impl }: Provider, op: OperationContext) {
  const categories = await impl.playlists?.categories?.(op);
  // 有的音源不提供分类，但 list 仍然需要一个 ref
  const hot = { pluginId, providerId: id, kind: "playlist-category", id: "hot" };
  return categories?.items[0]?.ref ?? hot;
}

/** 加载一页歌单，接在 feed 后面 */
async function loadPlaylists(provider: Provider, feed: Feed, signal: AbortSignal): Promise<Feed> {
  const { playlists } = provider.impl;
  if (!playlists?.list) return feed;
  return callPlugin(signal, async (op) => {
    const category = feed.category ?? (await firstCategory(provider, op));
    const page = await playlists.list!(category, feed.cursor, op);
    return { ...append(feed, page), category };
  });
}

async function loadFirst(provider: Provider, signal: AbortSignal): Promise<State> {
  const [charts, playlists] = await Promise.allSettled([
    callPlugin(signal, async (op) => (await provider.impl.charts?.list?.(op))?.items ?? []),
    loadPlaylists(provider, { charts: [], playlists: [] }, signal),
  ]);
  const feed: Feed = {
    playlists: [],
    ...(playlists.status === "fulfilled" ? playlists.value : undefined),
    charts: charts.status === "fulfilled" ? charts.value : [],
  };
  const failed = charts.status === "rejected" || playlists.status === "rejected";

  // 只坏了一个分区时，照常显示另一个
  if (failed && feed.charts.length === 0 && feed.playlists.length === 0) {
    return { status: "error" };
  }
  return { status: "ready", more: playlists.status === "rejected" ? "error" : "idle", ...feed };
}

/** 首页数据：排行榜和推荐歌单。音源没实现的分区直接留空 */
export function useHomeFeed(provider: Provider) {
  const [state, setState] = useState<State>({ status: "loading" });
  const controller = useRef(new AbortController());

  function load() {
    controller.current.abort();
    const { signal } = (controller.current = new AbortController());
    void loadFirst(provider, signal).then((next) => {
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
      const feed = await loadPlaylists(provider, state, signal);
      setState({ ...feed, status: "ready", more: "idle" });
    } catch {
      if (!signal.aborted) setState({ ...state, more: "error" });
    }
  }

  return { state, retry, loadMore };
}
