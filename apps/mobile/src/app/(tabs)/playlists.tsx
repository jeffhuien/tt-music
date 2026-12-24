import { Link } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { Cover } from "@/components/cover";
import { Screen } from "@/components/screen";
import { useLocalPlaylists } from "@/music/local-playlists";

export default function PlaylistsScreen() {
  const playlists = useLocalPlaylists();

  return (
    <Screen className="pt-safe">
      <View className="min-h-14 justify-center px-gutter">
        <Text accessibilityRole="header" className="text-title text-foreground">
          歌单
        </Text>
      </View>
      {playlists.length === 0 ? (
        <Blank
          title="还没有歌单"
          text={"在首页、搜索里打开歌单，\n点「加入本地歌单」保存到这里。"}
        />
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <Link asChild href={{ pathname: "/playlist", params: { local: String(item.id) } }}>
              <Pressable
                role="button"
                aria-label={item.name}
                className="row min-h-20 gap-3 px-gutter active:opacity-55"
              >
                <Cover url={item.cover} className="size-16 shrink-0" />
                <View className="flex-1">
                  <Text numberOfLines={1} className="text-body text-foreground">
                    {item.name}
                  </Text>
                  <Text numberOfLines={1} className="text-sub text-muted-foreground">
                    {item.count} 首
                  </Text>
                </View>
              </Pressable>
            </Link>
          )}
        />
      )}
    </Screen>
  );
}
