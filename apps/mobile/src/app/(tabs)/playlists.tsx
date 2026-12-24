import { Link } from "expo-router";
import Import from "lucide-react-native/icons/import";
import { FlatList, Pressable, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { useImporters } from "@/music/importers";
import { useLocalPlaylists } from "@/music/local-playlists";

export default function PlaylistsScreen() {
  const playlists = useLocalPlaylists();
  // 没有插件提供导入来源时，隐藏导入入口
  const canImport = useImporters().length > 0;

  return (
    <Screen className="pt-safe">
      <View className="between min-h-14 pr-2 pl-gutter">
        <Text accessibilityRole="header" className="text-title text-foreground">
          歌单
        </Text>
        {canImport ? (
          <Link asChild href="/import">
            <Pressable role="button" className="row min-h-hit gap-1.5 px-3 active:opacity-55">
              <Icon as={Import} className="size-4.5" />
              <Text className="text-[15px] font-medium text-foreground">导入</Text>
            </Pressable>
          </Link>
        ) : null}
      </View>
      {playlists.length === 0 ? (
        <Blank
          title="还没有歌单"
          text={
            canImport
              ? "粘贴其他平台的歌单链接导入，\n或在首页、搜索里打开歌单后加入。"
              : "在首页、搜索里打开歌单，\n点「加入本地歌单」保存到这里。"
          }
        >
          {canImport ? (
            <Link asChild href="/import">
              <Button primary title="导入歌单" />
            </Link>
          ) : null}
        </Blank>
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
