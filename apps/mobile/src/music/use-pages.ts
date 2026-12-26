import type { ContentEntity, OperationContext, Page } from "@repo/core";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { callPlugin } from "./call-plugin";

export type MoreStatus = "idle" | "loading" | "error";

type List = {
  items: ContentEntity[];
  /** 为空表示没有下一页 */
  cursor?: string;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | ({ status: "ready"; more: MoreStatus } & List);

export const entityKey = ({ ref }: ContentEntity) => `${ref.providerId}/${ref.kind}/${ref.id}`;

/** 接上新的一页。插件可能重复返回同一页，要去重，也要避免一直翻不到头 */
export function appendPage({ items, cursor }: List, page: Page<ContentEntity>): List {
  const seen = new Set(items.map(entityKey));
  const fresh = page.items.filter((item) => {
    const key = entityKey(item);
    return !seen.has(key) && seen.add(key);
  });
  const stuck = fresh.length === 0 || page.nextCursor === cursor;
  return { items: [...items, ...fresh], cursor: stuck ? undefined : page.nextCursor };
}

/** 分页列表。只在挂载时加载第一页，换内容时用 key 重新创建组件 */
export function usePages(
  loadPage: (cursor: string | undefined, op: OperationContext) => Promise<Page<ContentEntity>>,
) {
  const [state, setState] = useState<State>({ status: "loading" });
  const controller = useRef(new AbortController());

  async function load(list: List, signal: AbortSignal): Promise<State> {
    const page = await callPlugin(signal, (op) => loadPage(list.cursor, op));
    return { status: "ready", more: "idle", ...appendPage(list, page) };
  }

  async function loadFirst() {
    controller.current.abort();
    const { signal } = (controller.current = new AbortController());
    try {
      setState(await load({ items: [] }, signal));
    } catch (error) {
      if (!signal.aborted) setState({ status: "error", message: (error as Error).message });
    }
  }

  const start = useEffectEvent(loadFirst);
  useEffect(() => {
    void start();
    return () => controller.current.abort();
  }, []);

  function retry() {
    setState({ status: "loading" });
    void loadFirst();
  }

  async function loadMore() {
    if (state.status !== "ready" || state.more === "loading" || !state.cursor) return;
    const { signal } = controller.current;
    setState({ ...state, more: "loading" });
    try {
      setState(await load(state, signal));
    } catch {
      if (!signal.aborted) setState({ ...state, more: "error" });
    }
  }

  /** 把剩下的页都加载完，返回全部内容。中途离开页面返回 undefined，失败时抛出错误 */
  async function loadAll() {
    if (state.status !== "ready" || state.more === "loading") return undefined;
    const { signal } = controller.current;
    let list: List = state;
    try {
      while (list.cursor) {
        // 加载期间 more 保持 loading，避免滚动到底部时重复请求
        const next = await load(list, signal);
        if (next.status !== "ready") break;
        list = next;
        setState({ ...next, more: "loading" });
      }
    } catch (error) {
      if (signal.aborted) return undefined;
      setState({ status: "ready", more: "error", ...list });
      throw error;
    }
    if (signal.aborted) return undefined;
    setState({ status: "ready", more: "idle", ...list });
    return list.items;
  }

  return { state, retry, loadMore, loadAll };
}
