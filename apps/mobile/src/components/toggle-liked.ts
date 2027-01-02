import type { ContentEntity } from "@repo/core";
import Heart from "lucide-react-native/icons/heart";

import { addLiked, isLiked, removeLiked } from "@/music/liked";

import { showToast } from "./toast";

/** 喜欢或取消喜欢一首歌，并弹出提示。播放页的爱心和歌曲行左滑共用 */
export function toggleLiked(track: ContentEntity) {
  if (isLiked(track)) {
    removeLiked([track]);
    showToast({ text: "已取消喜欢" });
  } else {
    addLiked([track]);
    showToast({ text: "已加入我喜欢", icon: Heart, solid: true });
  }
}
