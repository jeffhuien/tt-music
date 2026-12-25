import { useId, useState } from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import type { CoverColors } from "@/music/cover-colors";
import { useColors } from "@/theme/use-colors";

type Gradient = Pick<CoverColors, "top" | "bottom">;

/**
 * 播放页背景：封面上半部分的主色渐变到下半部分的主色，铺满整个页面。
 * 没有封面时用页面底色。换颜色时新背景淡入，盖在旧背景上，中间不会透出别的颜色。
 */
export function Backdrop({ colors }: { colors: Gradient | null }) {
  const { background } = useColors();
  const next = colors ?? { top: background, bottom: background };
  const [layers, setLayers] = useState<Gradient[]>([]);

  // 只留最新的两层：旧的在下面不动，新的淡入
  const current = layers.at(-1);
  if (current?.top !== next.top || current?.bottom !== next.bottom) {
    setLayers(current ? [current, next] : [next]);
  }

  return layers.map((layer) => <GradientLayer key={`${layer.top}/${layer.bottom}`} {...layer} />);
}

function GradientLayer({ top, bottom }: Gradient) {
  const id = useId().replace(/\W/g, "");
  return (
    <Animated.View className="fill" pointerEvents="none" entering={FadeIn.duration(600)}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}
