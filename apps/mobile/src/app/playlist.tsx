import { useLocalSearchParams } from "expo-router";

import { Blank } from "@/components/blank";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";

// 占位，页面还没做。ref 是 JSON 字符串，解析后原样传给 playlists.get 或 charts.getTracks
export default function PlaylistScreen() {
  const { title = "歌单" } = useLocalSearchParams<{ ref: string; title: string }>();
  return (
    <Screen className="pt-safe pb-safe">
      <NavBar title={title} />
      <Blank title="这个页面还没有做" />
    </Screen>
  );
}
