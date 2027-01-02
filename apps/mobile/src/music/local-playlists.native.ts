import type { ContentEntity, ResourceRef } from "@repo/core";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { useSyncExternalStore } from "react";

import type { LocalPlaylist, PlaylistSource } from "./local-playlists";
import { entityKey } from "./use-pages";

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
  source_ref: string | null;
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
  // 来源列是后加的：老数据库没有，补上即可，老歌单这些列为空。
  // 前三列是链接导入的来源；source_ref 是 JSON 的 ResourceRef，在线歌单、排行榜用
  const columns = db.getAllSync<{ name: string }>("PRAGMA table_info(playlists)");
  for (const column of ["import_plugin_id", "import_id", "import_value", "source_ref"]) {
    if (!columns.some(({ name }) => name === column)) {
      db.execSync(`ALTER TABLE playlists ADD COLUMN ${column} TEXT`);
    }
  }
  database = db;
  return db;
}

function toSource(row: PlaylistRow): PlaylistSource | undefined {
  if (row.source_ref) return { kind: "ref", ref: JSON.parse(row.source_ref) as ResourceRef };
  // 三列要同时有值才算有原链接
  if (row.import_plugin_id && row.import_id && row.import_value) {
    return {
      kind: "import",
      pluginId: row.import_plugin_id,
      importerId: row.import_id,
      value: row.import_value,
    };
  }
  return undefined;
}

const toPlaylist = (row: PlaylistRow): LocalPlaylist => ({
  id: row.id,
  name: row.name,
  cover: row.cover ?? undefined,
  count: row.count,
  source: toSource(row),
});

// 没有自带封面的歌单（cover 为空），封面用第一首歌的
const SELECT_PLAYLIST = `
  SELECT p.id, p.name, p.count, p.import_plugin_id, p.import_id, p.import_value, p.source_ref,
    COALESCE(p.cover, json_extract(t.data, '$.metadata.artworkUrl')) AS cover
  FROM playlists p
  LEFT JOIN tracks t ON t.playlist_id = p.id AND t.position = 0`;

// 列表缓存在内存里，增删后清掉并通知页面
let playlists: LocalPlaylist[] | undefined;
const listeners = new Set<() => void>();

function getPlaylists() {
  playlists ??= open()
    .getAllSync<PlaylistRow>(`${SELECT_PLAYLIST} ORDER BY p.id DESC`)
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
  const row = db.getFirstSync<PlaylistRow>(`${SELECT_PLAYLIST} WHERE p.id = ?`, id);
  if (!row) return undefined;
  const tracks = db
    .getAllSync<{ data: string }>(
      "SELECT data FROM tracks WHERE playlist_id = ? ORDER BY position",
      id,
    )
    .map(({ data }) => JSON.parse(data) as ContentEntity);
  return { ...toPlaylist(row), tracks };
}

/** 从位置 start 开始依次写入 */
function insertTracks(db: SQLiteDatabase, id: number, tracks: ContentEntity[], start = 0) {
  tracks.forEach((track, i) =>
    db.runSync(
      "INSERT INTO tracks (playlist_id, position, data) VALUES (?, ?, ?)",
      id,
      start + i,
      JSON.stringify(track),
    ),
  );
}

/** 返回新歌单的 id。链接导入、在线歌单、排行榜加入的要传 source，之后才能更新 */
export function addLocalPlaylist(
  name: string,
  cover: string | undefined,
  tracks: ContentEntity[],
  source?: PlaylistSource,
) {
  const db = open();
  let id = 0;
  db.withTransactionSync(() => {
    const { lastInsertRowId } = db.runSync(
      "INSERT INTO playlists (name, cover, count, import_plugin_id, import_id, import_value, source_ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
      name,
      cover ?? null,
      tracks.length,
      source?.kind === "import" ? source.pluginId : null,
      source?.kind === "import" ? source.importerId : null,
      source?.kind === "import" ? source.value : null,
      source?.kind === "ref" ? JSON.stringify(source.ref) : null,
    );
    insertTracks(db, lastInsertRowId, tracks);
    id = lastInsertRowId;
  });
  changed();
  return id;
}

/**
 * 把歌曲按顺序加到歌单末尾。歌单里已经有同一首（按 ref 的平台、类型、id 判断）的不加，返回实际加了几首。
 * 歌单自带的封面不动；没有自带封面的歌单用第一首歌的，所以空歌单加歌后封面自动变成第一首的
 */
export function addLocalPlaylistTracks(id: number, tracks: ContentEntity[]) {
  const existing = readLocalPlaylist(id);
  if (!existing) return 0;
  const seen = new Set(existing.tracks.map(entityKey));
  const fresh = tracks.filter((track) => {
    const key = entityKey(track);
    return !seen.has(key) && seen.add(key);
  });
  if (fresh.length === 0) return 0;
  const db = open();
  db.withTransactionSync(() => {
    // 位置从 0 连续排列，所以新歌从现有歌曲数开始排
    insertTracks(db, id, fresh, existing.tracks.length);
    db.runSync("UPDATE playlists SET count = count + ? WHERE id = ?", fresh.length, id);
  });
  changed();
  return fresh.length;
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

/**
 * 删掉歌单里指定位置的歌（从 0 数），后面的歌往前补位；歌曲数同步变化。一个事务，失败时保持原样。
 * 歌单自带的封面不动。老歌单导入时把第一首歌的封面也存成了 cover：删第一首时，
 * 如果 cover 正是它的封面，就清空，改用新的第一首
 */
export function removeLocalPlaylistTracks(id: number, indexes: number[]) {
  const db = open();
  db.withTransactionSync(() => {
    const first = db.getFirstSync<{ data: string; cover: string | null }>(
      "SELECT t.data, p.cover FROM playlists p JOIN tracks t ON t.playlist_id = p.id AND t.position = 0 WHERE p.id = ?",
      id,
    );
    if (indexes.includes(0) && first?.cover) {
      const removed = JSON.parse(first.data) as ContentEntity;
      if (removed.metadata?.artworkUrl === first.cover) {
        db.runSync("UPDATE playlists SET cover = NULL WHERE id = ?", id);
      }
    }
    const { changes } = db.runSync(
      "DELETE FROM tracks WHERE playlist_id = ? AND position IN (SELECT value FROM json_each(?))",
      id,
      JSON.stringify(indexes),
    );
    // 剩下的歌重新从 0 连续排列。位置是主键的一部分，直接改可能临时重复：先改成负数，再改成新位置
    db.runSync("UPDATE tracks SET position = -position WHERE playlist_id = ?", id);
    db.runSync(
      `UPDATE tracks SET position = ranked.next
        FROM (
          SELECT position AS old, ROW_NUMBER() OVER (ORDER BY position DESC) - 1 AS next
          FROM tracks WHERE playlist_id = ?
        ) AS ranked
        WHERE playlist_id = ? AND position = ranked.old`,
      id,
      id,
    );
    db.runSync("UPDATE playlists SET count = count - ? WHERE id = ?", changes, id);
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
