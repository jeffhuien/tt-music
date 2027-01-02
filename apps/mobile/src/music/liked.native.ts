import type { ContentEntity } from "@repo/core";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { useSyncExternalStore } from "react";

import { entityKey } from "./use-pages";

// 「我喜欢」单独存一个数据库，不和本地歌单放在一起：它不能改名、删除、更新，
// 歌曲从最前面加，也不用改动老用户已有的歌单数据。
// 每首歌存完整的 ContentEntity，原因同 local-playlists.native.ts

let database: SQLiteDatabase | undefined;

function open() {
  if (database) return database;
  const db = openDatabaseSync("liked.db");
  // id 越大表示越新喜欢的；key 是 entityKey，保证同一首不重复
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS liked (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      data TEXT NOT NULL
    );
  `);
  database = db;
  return db;
}

// 全部放在内存里，第一次用到时读取。列表里每一行都要查是否喜欢，keys 让它不用遍历
let liked: { tracks: ContentEntity[]; keys: Set<string> } | undefined;
const listeners = new Set<() => void>();

const withKeys = (tracks: ContentEntity[]) => ({ tracks, keys: new Set(tracks.map(entityKey)) });

function getLiked() {
  liked ??= withKeys(
    open()
      .getAllSync<{ data: string }>("SELECT data FROM liked ORDER BY id DESC")
      .map(({ data }) => JSON.parse(data) as ContentEntity),
  );
  return liked;
}

function update(tracks: ContentEntity[]) {
  liked = withKeys(tracks);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useLikedTracks = () => useSyncExternalStore(subscribe, () => getLiked().tracks);

export const isLiked = (track: ContentEntity) => getLiked().keys.has(entityKey(track));

export const useIsLiked = (track: ContentEntity) =>
  useSyncExternalStore(subscribe, () => isLiked(track));

export function addLiked(tracks: ContentEntity[]) {
  const { tracks: existing, keys } = getLiked();
  const seen = new Set(keys);
  const fresh = tracks.filter((track) => {
    const key = entityKey(track);
    return !seen.has(key) && seen.add(key);
  });
  if (fresh.length === 0) return 0;
  const db = open();
  db.withTransactionSync(() => {
    // 倒着写入，第一首的 id 最大，读出来时排最前
    for (const track of fresh.toReversed()) {
      db.runSync(
        "INSERT INTO liked (key, data) VALUES (?, ?)",
        entityKey(track),
        JSON.stringify(track),
      );
    }
  });
  update([...fresh, ...existing]);
  return fresh.length;
}

export function removeLiked(tracks: ContentEntity[]) {
  const removed = new Set(tracks.map(entityKey));
  open().runSync(
    "DELETE FROM liked WHERE key IN (SELECT value FROM json_each(?))",
    JSON.stringify([...removed]),
  );
  update(getLiked().tracks.filter((track) => !removed.has(entityKey(track))));
}
