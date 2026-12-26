import { Directory, DownloadTask, File, Paths } from "expo-file-system";

import type { AppUpdate } from "./app-update";

const directory = new Directory(Paths.cache, "update");

/** 连续这么多次一点都没下到，才算失败 */
const MAX_FAILURES = 4;
const RETRY_DELAY = 2000;

/** 删除下载过的安装包 */
export function removeApks() {
  try {
    if (directory.exists) directory.delete();
  } catch (error) {
    console.warn("删除安装包失败", error);
  }
}

const intact = async (file: File, { size, sha256 }: AppUpdate) =>
  file.size === size && (await file.digest("SHA-256")) === sha256;

const sizeOf = (file: File) => (file.exists ? file.size : 0);

/** 下载一次。本地有没下完的部分时，从断开的地方接着下 */
function download(
  url: string,
  file: File,
  total: number,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
) {
  const options = {
    signal,
    onProgress: ({ bytesWritten }: { bytesWritten: number }) =>
      onProgress(Math.min(bytesWritten / total, 1)),
  };
  const size = sizeOf(file);
  if (!size) return File.createDownloadTask(url, file, options).downloadAsync();
  return DownloadTask.fromSavable(
    { url, fileUri: file.uri, isDirectory: false, resumeData: String(size) },
    options,
  ).resumeAsync();
}

/**
 * 下载并校验安装包，返回文件地址。
 * 安装包大、线路差时经常断，所以断了自动接着下；失败或取消后也留着已下载的部分，下次继续。
 */
export async function downloadApk(
  url: string,
  update: AppUpdate,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const file = new File(directory, update.file);
  directory.create({ intermediates: true, idempotent: true });
  // 其他版本的安装包用不上了
  for (const item of directory.list()) if (item.name !== file.name) item.delete();

  for (let failures = 0; sizeOf(file) < update.size;) {
    const before = sizeOf(file);
    try {
      await download(url, file, update.size, onProgress, signal);
      // 下完了但比预期小，说明服务器上的文件不对，不用再试
      break;
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn("下载安装包中断", error);
      failures = sizeOf(file) > before ? 1 : failures + 1;
      if (failures >= MAX_FAILURES) {
        throw new Error("下载中断，请检查网络后重试，会接着下载", { cause: error });
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
      if (signal.aborted) throw error;
    }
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
