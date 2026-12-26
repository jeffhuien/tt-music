import { type BottomTabBarProps, Tabs } from "expo-router/js-tabs";

import { TabBar } from "@/components/tab-bar";
import { useColors } from "@/theme/use-colors";

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // 标签之间只做 150 毫秒淡入，比二级页面的滑入轻
        animation: "fade",
        transitionSpec: { animation: "timing", config: { duration: 150 } },
        sceneStyle: { backgroundColor: colors.background },
      }}
      tabBar={renderTabBar}
    >
      <Tabs.Screen name="index" options={{ title: "首页" }} />
      <Tabs.Screen name="playlists" options={{ title: "歌单" }} />
      <Tabs.Screen name="mine" options={{ title: "我的" }} />
    </Tabs>
  );
}
