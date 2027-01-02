import { readLocalPlaylist } from "@/music/local-playlists";
import { playAll } from "@/player/player";

/** 播放整个本地歌单，和歌单里的「播放全部」一样：替换播放队列，从第一首开始 */
export function playPlaylist(id: number) {
  const playlist = readLocalPlaylist(id);
  if (playlist) playAll(playlist.tracks);
}
