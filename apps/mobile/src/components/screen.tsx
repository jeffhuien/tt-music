import { useId } from "react";
import { type DimensionValue, View, type ViewProps } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { cn } from "@/lib/cn";
import { useColors } from "@/theme/use-colors";

type ScreenProps = ViewProps & {
  /** 光晕高度，false 表示不要光晕（播放页自己画背景） */
  glow?: DimensionValue | false;
};

/** 页面外壳：底色 + 右上角光晕。每个页面的最外层都用它。 */
export function Screen({ glow = 340, className, children, ...props }: ScreenProps) {
  return (
    <View className={cn("flex-1 bg-background", className)} {...props}>
      {glow === false ? null : <Glow height={glow} />}
      {children}
    </View>
  );
}

/** 两团相邻色相的径向渐变，画法与 design/assets/app.css 的 .phone::before 一致 */
function Glow({ height }: { height: DimensionValue }) {
  const colors = useColors();
  // 网页版多个页面会同时在 DOM 里，渐变 id 不能重复
  const id = useId().replace(/\W/g, "");
  return (
    <View className="absolute inset-x-0 top-0" style={{ height }} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={`${id}b`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors["glow-b"]} stopOpacity={1} />
            <Stop offset="0.5" stopColor={colors["glow-b"]} stopOpacity={0.45} />
            <Stop offset="1" stopColor={colors["glow-b"]} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}a`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors["glow-a"]} stopOpacity={1} />
            <Stop offset="0.3" stopColor={colors["glow-a"]} stopOpacity={0.7} />
            <Stop offset="0.65" stopColor={colors["glow-a"]} stopOpacity={0.24} />
            <Stop offset="1" stopColor={colors["glow-a"]} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {/* 圆心分别在顶边 58% 处和右上角，超出屏幕的部分会被裁掉 */}
        <Rect x="-14%" y="-62%" width="144%" height="124%" fill={`url(#${id}b)`} />
        <Rect x="22%" y="-88%" width="156%" height="176%" fill={`url(#${id}a)`} />
      </Svg>
    </View>
  );
}
