import type { ContentEntity } from "@repo/core";

// 本地歌单。网页版没有存储，手机端见 local-playlists.native.ts

export type LocalPlaylist = {
  id: number;
  name: string;
  cover?: string;
  count: number;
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
): number {
  throw unsupported();
}

export function deleteLocalPlaylist(_id: number) {}
