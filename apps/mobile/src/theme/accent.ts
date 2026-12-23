// 必须先引入：样式表初始化会重置颜色变量，要在它之后才能恢复主题色
import "@/global.css";
import { useSyncExternalStore } from "react";
import { Uniwind } from "uniwind";

import { getStorage } from "@/lib/local-storage";

import { type AccentName, accents, defaultAccent } from "./accents";

const STORAGE_KEY = "accent";
// 网页版在服务端渲染时没有 window，此时只用 global.css 里的默认色
const isServer = typeof window === "undefined";

const listeners = new Set<() => void>();

function readAccent(): AccentName {
  if (isServer) return defaultAccent;
  const saved = getStorage().getItem(STORAGE_KEY);
  return saved && saved in accents ? (saved as AccentName) : defaultAccent;
}

function applyAccent(name: AccentName) {
  if (isServer) return;
  // 深浅两套都更新，系统切换深浅色时不用再处理
  Uniwind.updateCSSVariables("light", accents[name].light);
  Uniwind.updateCSSVariables("dark", accents[name].dark);
}

let current = readAccent();
// 在首次渲染前生效，启动时不会先闪一下默认色
if (current !== defaultAccent) applyAccent(current);

export function setAccent(name: AccentName) {
  if (name === current) return;
  current = name;
  applyAccent(name);
  getStorage().setItem(STORAGE_KEY, name);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 当前主题色的名称。只是取颜色时不需要它，直接用 bg-primary 这类类名。 */
export function useAccent() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => defaultAccent,
  );
}
