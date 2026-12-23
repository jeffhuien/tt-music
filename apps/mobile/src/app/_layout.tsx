import "@/global.css";

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { SafeAreaListener } from "react-native-safe-area-context";
import { Uniwind, useUniwind } from "uniwind";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { restorePlugins } from "@/plugins/plugins";
// 启动时恢复上次选的主题色
import "@/theme/accent";
import { useColors } from "@/theme/use-colors";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(restorePlugins, []);

  return (
    // 把安全区数值交给 Uniwind，pt-safe、pb-safe 这类类名才会生效
    <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
      <NavigationTheme>
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="player" options={{ animation: "slide_from_bottom" }} />
        </Stack>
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
