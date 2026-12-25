import type { ContentEntity } from "@repo/core";

// 本地歌单。网页版没有存储，手机端见 local-playlists.native.ts

/** 通过链接导入时的来源：哪个插件的哪个导入来源，和用户输入的原链接 */
export type ImportSource = {
  pluginId: string;
  importerId: string;
  value: string;
};

export type LocalPlaylist = {
  id: number;
  name: string;
  cover?: string;
  count: number;
  /** 没有表示不能更新：老歌单，或从在线歌单加入的 */
  source?: ImportSource;
};

const unsupported = () => new Error("网页版暂不支持本地歌单");

const none: LocalPlaylist[] = [];

/** 全部本地歌单，新加的排最前 */
export const useLocalPlaylists = () => none;

/** 打开一个歌单：信息和全部歌曲。歌单不存在时返回 undefined */
export function readLocalPlaylist(
  _id: number,
): (LocalPlaylist & { tracks: ContentEntity[] }) | undefined {
  return undefined;
}

export function addLocalPlaylist(
  _name: string,
  _cover: string | undefined,
  _tracks: ContentEntity[],
  _source?: ImportSource,
): number {
  throw unsupported();
}

export function replaceLocalPlaylist(
  _id: number,
  _name: string,
  _cover: string | undefined,
  _tracks: ContentEntity[],
) {
  throw unsupported();
}

/** 把一首歌加到歌单末尾；歌单里已经有这首时不加，返回 false */
export function addLocalPlaylistTrack(_id: number, _track: ContentEntity): boolean {
  throw unsupported();
}

/** 删掉第 index 首歌（从 0 数） */
export function removeLocalPlaylistTrack(_id: number, _index: number) {}

export function deleteLocalPlaylist(_id: number) {}
