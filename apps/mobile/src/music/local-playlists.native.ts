import type { ContentEntity } from "@repo/core";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { useSyncExternalStore } from "react";

import type { ImportSource, LocalPlaylist } from "./local-playlists";

// 本地歌单存在 SQLite 里。每首歌存完整的 ContentEntity（含 ref），
// 这样歌曲所属的平台停用后，仍能按原样交给播放器去换源。
// 数据量不大，全部用同步接口，页面里不用处理加载状态。

type PlaylistRow = {
  id: number;
  name: string;
  cover: string | null;
  count: number;
  import_plugin_id: string | null;
  import_id: string | null;
  import_value: string | null;
};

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
  // 导入来源三列是后加的：老数据库没有，补上即可，老歌单这三列为空
  const columns = db.getAllSync<{ name: string }>("PRAGMA table_info(playlists)");
  for (const column of ["import_plugin_id", "import_id", "import_value"]) {
    if (!columns.some(({ name }) => name === column)) {
      db.execSync(`ALTER TABLE playlists ADD COLUMN ${column} TEXT`);
    }
  }
  database = db;
  return db;
}

const toPlaylist = (row: PlaylistRow): LocalPlaylist => ({
  id: row.id,
  name: row.name,
  cover: row.cover ?? undefined,
  count: row.count,
  // 三列要同时有值才算有原链接
  source:
    row.import_plugin_id && row.import_id && row.import_value
      ? { pluginId: row.import_plugin_id, importerId: row.import_id, value: row.import_value }
      : undefined,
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

function insertTracks(db: SQLiteDatabase, id: number, tracks: ContentEntity[]) {
  tracks.forEach((track, position) =>
    db.runSync(
      "INSERT INTO tracks (playlist_id, position, data) VALUES (?, ?, ?)",
      id,
      position,
      JSON.stringify(track),
    ),
  );
}

/** 返回新歌单的 id。通过链接导入的要传 source，之后才能更新 */
export function addLocalPlaylist(
  name: string,
  cover: string | undefined,
  tracks: ContentEntity[],
  source?: ImportSource,
) {
  const db = open();
  let id = 0;
  db.withTransactionSync(() => {
    const { lastInsertRowId } = db.runSync(
      "INSERT INTO playlists (name, cover, count, import_plugin_id, import_id, import_value) VALUES (?, ?, ?, ?, ?, ?)",
      name,
      cover ?? null,
      tracks.length,
      source?.pluginId ?? null,
      source?.importerId ?? null,
      source?.value ?? null,
    );
    insertTracks(db, lastInsertRowId, tracks);
    id = lastInsertRowId;
  });
  changed();
  return id;
}

/** 用新内容整个替换歌单的名称、封面和歌曲。id、导入来源和列表位置不变；一个事务，失败时保持原样 */
export function replaceLocalPlaylist(
  id: number,
  name: string,
  cover: string | undefined,
  tracks: ContentEntity[],
) {
  const db = open();
  db.withTransactionSync(() => {
    db.runSync(
      "UPDATE playlists SET name = ?, cover = ?, count = ? WHERE id = ?",
      name,
      cover ?? null,
      tracks.length,
      id,
    );
    db.runSync("DELETE FROM tracks WHERE playlist_id = ?", id);
    insertTracks(db, id, tracks);
  });
  changed();
}

export function deleteLocalPlaylist(id: number) {
  const db = open();
  db.withTransactionSync(() => {
    db.runSync("DELETE FROM tracks WHERE playlist_id = ?", id);
    db.runSync("DELETE FROM playlists WHERE id = ?", id);
  });
  changed();
}
