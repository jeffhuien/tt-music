import "@/global.css";

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaListener } from "react-native-safe-area-context";
import { Uniwind, useUniwind } from "uniwind";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
// 启动时恢复上次选的主题色
import "@/theme/accent";
import { useColors } from "@/theme/use-colors";

// 插件宿主还没做，开发时先用示例音源；正式包里没有
if (__DEV__) require("@/music/sample");

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // 把安全区数值交给 Uniwind，pt-safe、pb-safe 这类类名才会生效
    <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
      <NavigationTheme>
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShown: false }} />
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
