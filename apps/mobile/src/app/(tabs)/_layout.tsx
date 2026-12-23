import { type BottomTabBarProps, Tabs } from "expo-router/js-tabs";

import { TabBar } from "@/components/tab-bar";

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={renderTabBar}>
      <Tabs.Screen name="index" options={{ title: "首页" }} />
      <Tabs.Screen name="playlists" options={{ title: "歌单" }} />
      <Tabs.Screen name="mine" options={{ title: "我的" }} />
    </Tabs>
  );
}
