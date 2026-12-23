import { View } from "react-native";

import { cn } from "@/lib/cn";

import type { IconProps } from "./icon-props";

/** 网页版图标：大小和颜色直接由外层的 CSS 类决定，用法与 icon.tsx 相同 */
export function Icon({ as: LucideComponent, className, solid, strokeWidth }: IconProps) {
  return (
    <View className={cn("size-6 text-foreground", className)}>
      <LucideComponent
        size="100%"
        color="currentColor"
        fill={solid ? "currentColor" : "none"}
        strokeWidth={strokeWidth}
      />
    </View>
  );
}
