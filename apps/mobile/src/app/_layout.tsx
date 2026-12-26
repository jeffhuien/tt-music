import "@/global.css";

import { isRunningInExpoGo } from "expo";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { initialWindowMetrics, SafeAreaListener } from "react-native-safe-area-context";
import { Uniwind, useUniwind } from "uniwind";

import { ToastHost } from "@/components/toast";
import { UpdatePrompt } from "@/components/update-sheet";
import { restorePlugins } from "@/plugins/plugins";
// 启动时恢复上次选的主题色
import "@/theme/accent";
import { useColors } from "@/theme/use-colors";

// 安卓收起启动图时默认有 400 毫秒淡出，这里关掉。Expo Go 不支持这个设置，调用会报警告
if (!isRunningInExpoGo()) SplashScreen.setOptions({ duration: 0 });

// 第一帧就要有安全区数值，等下面的 SafeAreaListener 通知会晚一步，骨架屏会先顶到状态栏里
if (initialWindowMetrics) Uniwind.updateInsets(initialWindowMetrics.insets);

export default function RootLayout() {
  const colors = useColors();
  // 加载插件会占住 JS 线程，要等首页第一帧（骨架屏）画好、启动图收起后再开始，否则两者都会被它拖慢
  useEffect(() => {
    requestAnimationFrame(() => {
      SplashScreen.hide();
      restorePlugins();
    });
  }, []);
  // 窗口最底层的底色也跟主题走，否则转场的空隙里深色模式会闪白
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return (
    // 把安全区数值交给 Uniwind，pt-safe、pb-safe 这类类名才会生效
    <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
      <NavigationTheme>
        {/* 图标颜色跟随深浅色。不设的话打包后一直是白色，浅色背景上看不见 */}
        {/* oxlint-disable-next-line react/style-prop-object -- 这里的 style 是样式名，不是样式对象 */}
        <StatusBar style="auto" />
        {/* 左滑手势要求根部有这个容器 */}
        <GestureHandlerRootView className="flex-1">
          {/* 二级页面统一从右侧滑入，返回时反向滑出；播放页在下面单独设为从底部。
              页面底色跟主题走，转场中不会露出白底 */}
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "ios_from_right",
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            {/* 透明弹层：打开和下拖关闭时，下面的页面都留在原地，不露底色。
                页面底色要单独设成透明，不然会盖住下面的页面，下拖时露出一片空白 */}
            <Stack.Screen
              name="player"
              options={{
                presentation: "transparentModal",
                animation: "slide_from_bottom",
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
          </Stack>
        </GestureHandlerRootView>
        <ToastHost />
        <UpdatePrompt />
      </NavigationTheme>
    </SafeAreaListener>
  );
}

/** 让导航自带的界面（页面底色、标题栏）也使用当前主题色 */
function NavigationTheme({ children }: { children: React.ReactNode }) {
  const { theme } = useUniwind();
  const colors = useColors();
  const base = theme === "dark" ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.background,
          text: colors.foreground,
          border: colors.border,
          notification: colors.destructive,
        },
      }}
    >
      {children}
    </ThemeProvider>
  );
}
