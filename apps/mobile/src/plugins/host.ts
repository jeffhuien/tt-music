import type { PluginHost } from "@repo/core";
import { getRandomBytes } from "expo-crypto";
import { fetch } from "expo/fetch";

import { getStorage } from "@/lib/local-storage";

/** 插件需要的手机端能力。网页版受浏览器限制，插件能加载，但多数请求会失败 */
export const host: PluginHost = {
  async request({ url, method, headers, body, signal }) {
    const response = await fetch(url, {
      method,
      headers,
      body,
      signal,
      // 插件自己处理重定向和 Cookie
      redirect: "manual",
      credentials: "omit",
    });
    return {
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body: await response.arrayBuffer(),
    };
  },
  storage: {
    get: (key) => getStorage().getItem(key),
    set: (key, value) => getStorage().setItem(key, value),
    delete: (key) => getStorage().removeItem(key),
  },
  randomBytes: getRandomBytes,
};
