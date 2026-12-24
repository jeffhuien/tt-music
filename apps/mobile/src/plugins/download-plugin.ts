import { fetch } from "expo/fetch";

const TIMEOUT = 20_000;
const MAX_SIZE = 20 * 1024 * 1024;

/** 下载插件文件，返回内容。失败时抛出可以直接显示给用户的错误 */
export async function downloadPlugin(url: string) {
  const address = url.trim();
  if (!/^https?:\/\/\S+$/i.test(address)) throw new Error("请输入 http 或 https 开头的链接");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  const fail = () => {
    throw new Error(controller.signal.aborted ? "下载超时" : "无法打开这个链接，请检查网络");
  };
  try {
    const response = await fetch(address, { signal: controller.signal }).catch(fail);
    if (!response.ok) throw new Error(`下载失败（HTTP ${response.status}）`);
    const text = await response.text().catch(fail);
    if (text.length > MAX_SIZE) throw new Error("文件太大，不是插件");
    return text;
  } finally {
    clearTimeout(timer);
  }
}
