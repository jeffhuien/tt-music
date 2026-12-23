import { File } from "expo-file-system";

/**
 * 打开系统文件选择器，返回文件内容。取消时返回 undefined。
 * 不用 expo-document-picker：它复制出来的文件在 Expo Go 里没有读取权限。
 */
export async function pickPluginFile() {
  // 各系统给 .js 的类型不一致，不能按类型过滤
  const { result } = await File.pickFileAsync({});
  if (!result) return undefined;
  if (result.size > 20 * 1024 * 1024) throw new Error("文件太大，不是插件");
  return result.text();
}
