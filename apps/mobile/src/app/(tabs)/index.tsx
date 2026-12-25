import { Link, useRouter } from "expo-router";
import Search from "lucide-react-native/icons/search";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { HomeFeed } from "@/components/home/home-feed";
import { HomeSkeleton } from "@/components/home/home-skeleton";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { SourceTabs } from "@/components/source-tabs";
import { providerKey, useProviders } from "@/music/providers";
import { usePlugins } from "@/plugins/plugins";

/** 聚合音源：它加载首页时会向所有平台各请求一遍，所以不作为默认选中的音源 */
const AGGREGATE_ID = "mix";

export default function HomeScreen() {
  const router = useRouter();
  const { restoring } = usePlugins();
  const [selectedKey, setSelectedKey] = useState<string>();
  const providers = useProviders().filter((p) => p.impl.charts?.list || p.impl.playlists?.list);
  // 还没选过，或选中的音源被停用时，用第一个不是聚合的；只有聚合时用聚合
  const selected =
    providers.find((p) => providerKey(p) === selectedKey) ??
    providers.find((p) => p.id !== AGGREGATE_ID) ??
    providers[0];

  if (!selected && restoring) {
    return (
      <Screen className="pt-safe">
        <HomeSkeleton />
      </Screen>
    );
  }

  if (!selected) {
    return (
      <Screen className="pt-safe">
        <Blank title="还没有音源" text={"安装插件后，\n这里会显示音源推荐的歌单和排行榜。"}>
          <Button primary title="去安装插件" onPress={() => router.navigate("/mine")} />
        </Blank>
      </Screen>
    );
  }

  return (
    <Screen className="pt-safe">
      <View className="px-gutter py-1.5">
        <Link asChild href={{ pathname: "/search", params: { provider: providerKey(selected) } }}>
          <Pressable className="row h-11 gap-2 rounded-control bg-muted px-3 active:opacity-55">
            <Icon as={Search} className="size-5 text-muted-foreground" />
            <Text className="text-body text-muted-foreground">搜索歌曲、歌单</Text>
          </Pressable>
        </Link>
      </View>
      <SourceTabs
        providers={providers}
        selected={selected}
        onSelect={(provider) => setSelectedKey(providerKey(provider))}
      />
      {/* 换音源时重新创建，回到顶部并重新加载 */}
      <HomeFeed key={providerKey(selected)} provider={selected} />
    </Screen>
  );
}
