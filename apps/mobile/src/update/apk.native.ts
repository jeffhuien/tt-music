import { Directory, File, Paths } from "expo-file-system";

import type { AppUpdate } from "./app-update";

const directory = new Directory(Paths.cache, "update");

/** 删除下载过的安装包 */
export function removeApks() {
  try {
    if (directory.exists) directory.delete();
  } catch (error) {
    console.warn("删除安装包失败", error);
  }
}

async function intact(file: File, { size, sha256 }: AppUpdate) {
  return file.exists && file.size === size && (await file.digest("SHA-256")) === sha256;
}

/** 下载并校验安装包，返回文件地址。之前下载好的直接用，不重新下载 */
export async function downloadApk(
  url: string,
  update: AppUpdate,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const file = new File(directory, update.file);
  if (await intact(file, update)) return file.uri;

  removeApks();
  directory.create({ intermediates: true, idempotent: true });
  try {
    await File.downloadFileAsync(url, file, {
      signal,
      idempotent: true,
      onProgress: ({ bytesWritten }) => onProgress(Math.min(bytesWritten / update.size, 1)),
    });
  } catch (error) {
    // 可能留下只有一半的文件
    removeApks();
    if (!signal.aborted) console.warn("下载安装包失败", error);
    throw new Error("下载失败，请检查网络后重试", { cause: error });
  }
  if (!(await intact(file, update))) {
    removeApks();
    throw new Error("安装包校验失败，请重试");
  }
  return file.uri;
}

/** 打开系统的安装界面。第一次会先要求允许本应用安装未知应用 */
export async function installApk(uri: string) {
  await new File(uri).preview({ mimeType: "application/vnd.android.package-archive" });
}
