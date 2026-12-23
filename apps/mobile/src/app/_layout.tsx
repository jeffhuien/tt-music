import "@/global.css";

import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaListener } from "react-native-safe-area-context";
import { Uniwind, useUniwind } from "uniwind";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AppTabs from "@/components/app-tabs";
// 启动时恢复上次选的主题色
import "@/theme/accent";
import { useColors } from "@/theme/use-colors";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // 把安全区数值交给 Uniwind，pt-safe、pb-safe 这类类名才会生效
    <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
      <NavigationTheme>
        <AnimatedSplashOverlay />
        <AppTabs />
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
