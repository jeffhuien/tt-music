import type { ContentEntity } from "@repo/core";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { useSyncExternalStore } from "react";

import type { LocalPlaylist } from "./local-playlists";

// 本地歌单存在 SQLite 里。每首歌存完整的 ContentEntity（含 ref），
// 这样歌曲所属的平台停用后，仍能按原样交给播放器去换源。
// 数据量不大，全部用同步接口，页面里不用处理加载状态。

type PlaylistRow = { id: number; name: string; cover: string | null; count: number };

let database: SQLiteDatabase | undefined;

function open() {
  if (database) return database;
  const db = openDatabaseSync("local-playlists.db");
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      cover TEXT,
      count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tracks (
      playlist_id INTEGER NOT NULL,
      position INTEGER NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (playlist_id, position)
    );
  `);
  database = db;
  return db;
}

const toPlaylist = ({ cover, ...rest }: PlaylistRow): LocalPlaylist => ({
  ...rest,
  cover: cover ?? undefined,
});

// 列表缓存在内存里，增删后清掉并通知页面
let playlists: LocalPlaylist[] | undefined;
const listeners = new Set<() => void>();

function getPlaylists() {
  playlists ??= open()
    .getAllSync<PlaylistRow>("SELECT * FROM playlists ORDER BY id DESC")
    .map(toPlaylist);
  return playlists;
}

function changed() {
  playlists = undefined;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useLocalPlaylists = () => useSyncExternalStore(subscribe, getPlaylists);

export function readLocalPlaylist(id: number) {
  const db = open();
  const row = db.getFirstSync<PlaylistRow>("SELECT * FROM playlists WHERE id = ?", id);
  if (!row) return undefined;
  const tracks = db
    .getAllSync<{ data: string }>(
      "SELECT data FROM tracks WHERE playlist_id = ? ORDER BY position",
      id,
    )
    .map(({ data }) => JSON.parse(data) as ContentEntity);
  return { ...toPlaylist(row), tracks };
}

/** 返回新歌单的 id */
export function addLocalPlaylist(name: string, cover: string | undefined, tracks: ContentEntity[]) {
  const db = open();
  let id = 0;
  db.withTransactionSync(() => {
    const { lastInsertRowId } = db.runSync(
      "INSERT INTO playlists (name, cover, count) VALUES (?, ?, ?)",
      name,
      cover ?? null,
      tracks.length,
    );
    tracks.forEach((track, position) =>
      db.runSync(
        "INSERT INTO tracks (playlist_id, position, data) VALUES (?, ?, ?)",
        lastInsertRowId,
        position,
        JSON.stringify(track),
      ),
    );
    id = lastInsertRowId;
  });
  changed();
  return id;
}

export function deleteLocalPlaylist(id: number) {
  const db = open();
  db.withTransactionSync(() => {
    db.runSync("DELETE FROM tracks WHERE playlist_id = ?", id);
    db.runSync("DELETE FROM playlists WHERE id = ?", id);
  });
  changed();
}
