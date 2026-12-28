import type { ResourceRef } from "@repo/core";
import { isRunningInExpoGo } from "expo";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { Platform } from "react-native";

import type { Download } from "./audio-cache";
import type { AudioFile } from "./resolve";

// 听过的歌存在本机，再次播放时不走网络。
// 音频文件放在系统的缓存目录里，SQLite 只记录有哪些文件。空间不足时系统可能会清掉文件，
// 所以用之前要检查文件还在不在。

/** 总大小上限，超过时先删最久没听的 */
const MAX_SIZE = 1024 ** 3;
/** 比这还小的多半不是音频，而是服务器返回的报错内容 */
const MIN_SIZE = 50 * 1024;

/**
 * 播放器能不能边下边播：读到已下载的末尾时，等后面的数据，不当作播完。
 * expo-audio 本来不能，由 patches/ 里的补丁加上，只有安卓。Expo Go 里没有补丁，要等全部下完。
 */
const CAN_STREAM = Platform.OS === "android" && !isRunningInExpoGo();

type Row = { key: string; file: string; quality: string; size: number };

const directory = new Directory(Paths.cache, "audio");
let database: SQLiteDatabase | undefined;
let downloads = Date.now();

function open() {
  if (database) return database;
  const db = openDatabaseSync("audio-cache.db");
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS audio (
      key TEXT PRIMARY KEY,
      file TEXT NOT NULL,
      quality TEXT NOT NULL,
      size INTEGER NOT NULL,
      used_at INTEGER NOT NULL
    );
  `);
  directory.create({ intermediates: true, idempotent: true });
  // 清掉没有记录的文件，比如下载到一半时 App 被关掉留下的
  const known = new Set(db.getAllSync<Row>("SELECT file FROM audio").map((row) => row.file));
  for (const file of directory.list()) if (!known.has(file.name)) file.delete();
  database = db;
  return db;
}

/**
 * 歌曲 + 想要的音质，换音质就是另一份缓存。
 * 用想要的而不是实际的音质：歌曲没有这一档而降级时，下次也能直接命中，不用再问插件。
 */
const cacheKey = ({ pluginId, providerId, kind, id }: ResourceRef, wanted: string) =>
  digestStringAsync(
    CryptoDigestAlgorithm.SHA256,
    JSON.stringify([pluginId, providerId, kind, id, wanted]),
  );

export async function findCached(ref: ResourceRef, wanted: string): Promise<AudioFile | undefined> {
  const db = open();
  const key = await cacheKey(ref, wanted);
  const row = await db.getFirstAsync<Row>("SELECT * FROM audio WHERE key = ?", key);
  if (!row) return undefined;

  const file = new File(directory, row.file);
  if (!file.exists || file.size !== row.size) {
    await remove(row);
    return undefined;
  }
  await db.runAsync("UPDATE audio SET used_at = ? WHERE key = ?", Date.now(), key);
  return { uri: file.uri, quality: row.quality };
}

/**
 * 下载音频，收到数据后返回。播放器直接播放正在下载的文件，不用另外再请求一次。
 * 全部下完才记录到数据库；中途取消或失败就删掉，下次重新请求。
 */
export async function startDownload(
  ref: ResourceRef,
  wanted: string,
  { uri, headers, quality }: AudioFile,
  signal: AbortSignal,
): Promise<Download> {
  const db = open();
  const key = await cacheKey(ref, wanted);
  // iOS 要靠扩展名识别格式
  const extension = /\.(mp3|flac|m4a|mp4|aac|ogg|wav)$/i.exec(new URL(uri).pathname)?.[0];
  // 加上编号，避免和同一首歌刚取消的下载用同一个文件
  const name = `${key}-${++downloads}${extension?.toLowerCase() ?? (quality.endsWith("k") ? ".mp3" : ".flac")}`;
  const file = new File(directory, name);

  let started = false;
  let loaded = 0;
  /** 文件的总大小，服务器没说时是 -1 */
  let total = -1;
  let failure: Error | undefined;
  const waiting = new Set<() => void>();
  const wake = () => {
    for (const check of waiting) check();
  };
  const until = (ready: () => boolean) =>
    new Promise<void>((resolve, reject) => {
      const check = () => {
        if (!failure && !ready()) return;
        waiting.delete(check);
        if (failure) reject(failure);
        else resolve();
      };
      waiting.add(check);
      check();
    });

  async function run() {
    await File.downloadFileAsync(uri, file, {
      headers,
      signal,
      idempotent: true,
      onProgress({ bytesWritten, totalBytes }) {
        started ||= bytesWritten > 0;
        total = totalBytes;
        if (total > 0) loaded = Math.min(bytesWritten / total, 0.99);
        wake();
      },
    });
    const { size } = file;
    if (size < MIN_SIZE) throw new Error("下载到的不是音频");
    await db.runAsync(
      "INSERT OR REPLACE INTO audio (key, file, quality, size, used_at) VALUES (?, ?, ?, ?, ?)",
      [key, name, quality, size, Date.now()],
    );
    started = true;
    loaded = 1;
    wake();
    await evict();
  }

  run().catch((error: Error) => {
    if (loaded === 1) return console.warn("清理缓存出错", error);
    failure = error;
    if (file.exists) file.delete();
    wake();
  });

  await until(() => started);
  // 播放器要知道总大小，才分得清是播完了还是没下完。服务器没说时，只能等全部下完
  const streaming = CAN_STREAM && total > 0;
  return {
    uri: streaming ? `${file.uri}?size=${total}` : file.uri,
    get loaded() {
      return loaded;
    },
    ready: () => until(() => streaming || loaded === 1),
  };
}

/** 缓存的文件播放不了时删掉 */
export async function removeCached(ref: ResourceRef, wanted: string) {
  const key = await cacheKey(ref, wanted);
  const row = await open().getFirstAsync<Row>("SELECT * FROM audio WHERE key = ?", key);
  if (row) await remove(row);
}

async function remove({ key, file }: Row) {
  await open().runAsync("DELETE FROM audio WHERE key = ?", key);
  const target = new File(directory, file);
  if (target.exists) target.delete();
}

async function evict() {
  const rows = await open().getAllAsync<Row>("SELECT * FROM audio ORDER BY used_at DESC");
  let total = 0;
  const expired = rows.filter((row) => (total += row.size) > MAX_SIZE);
  await Promise.all(expired.map(remove));
}

/** 已缓存的总大小，单位字节 */
export async function cacheSize() {
  const row = await open().getFirstAsync<{ total: number | null }>(
    "SELECT SUM(size) AS total FROM audio",
  );
  return row?.total ?? 0;
}

/** 清空缓存。keepUri 是正在播放的文件，留着不删。它后面可能带着 ?size= */
export async function clearCache(keepUri?: string) {
  const rows = await open().getAllAsync<Row>("SELECT * FROM audio");
  const removable = rows.filter((row) => !keepUri?.startsWith(new File(directory, row.file).uri));
  await Promise.all(removable.map(remove));
}
