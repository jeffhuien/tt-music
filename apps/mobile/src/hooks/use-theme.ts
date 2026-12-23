import { useColors } from "@/theme/use-colors";

/** 模板自带组件（ThemedText、ThemedView）用的颜色名，映射到同一套主题变量。新页面直接用类名。 */
export function useTheme() {
  const colors = useColors();

  return {
    text: colors.foreground,
    background: colors.background,
    backgroundElement: colors.muted,
    backgroundSelected: colors.border,
    textSecondary: colors["muted-foreground"],
  };
}

export type ThemeColor = keyof ReturnType<typeof useTheme>;
