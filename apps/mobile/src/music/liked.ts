import type { ContentEntity } from "@repo/core";

// 「我喜欢」。网页版没有存储，手机端见 liked.native.ts

const none: ContentEntity[] = [];

/** 全部喜欢的歌，最新喜欢的排最前 */
export const useLikedTracks = () => none;

/** 这首歌是否已喜欢，变化时更新 */
export const useIsLiked = (_track: ContentEntity) => false;

export const isLiked = (_track: ContentEntity) => false;

/** 加到最前面，几首歌之间保持原来的顺序；已经喜欢的跳过，返回实际加了几首 */
export function addLiked(_tracks: ContentEntity[]): number {
  throw new Error("网页版暂不支持我喜欢");
}

export function removeLiked(_tracks: ContentEntity[]) {}
