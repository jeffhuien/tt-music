import { Image } from "expo-image";
import { useEffect, useId, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { FadeIn, type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import type { CoverColors } from "@/music/cover-colors";
import { useColors } from "@/theme/use-colors";

/** 封面最高是页面宽度的多少倍。比这再高就不拉伸了，封面下面留出背景色，免得封面左右裁得太多 */
const COVER_MAX_RATIO = 1.15;
/** 换颜色时新背景淡入多久 */
const BLEND_DURATION = 600;
/** 封面顶部压暗的高度，盖住状态栏和收起按钮 */
const TOP_SCRIM_HEIGHT = 144;

type Gradient = Pick<CoverColors, "top" | "bottom">;

type PlayerBackdropProps = {
  /** 封面算出的上下两色；没有封面或取色失败时是 null，用页面底色 */
  colors: Gradient | null;
  /** 封面图。没有封面时不画 */
  url?: string;
  /** 封面页上方空白区的下沿，封面最多铺到这里，下沿融进背景色 */
  coverHeight: number;
  /** 左右翻页的滚动位置，封面跟着封面页一起滑走 */
  scrollX: SharedValue<number>;
  /** 播放页的宽度（一页的宽度） */
  width: number;
  /** 整个屏幕的高度 */
  height: number;
};

/**
 * 播放页背景，和酷狗一样封面与背景融为一体：
 * 底下是封面上半、下半两个主色的渐变，铺满整个页面（歌词页只看到这一层）；
 * 封面页上，封面撑满页面顶部，下半段渐渐融进背景的下半色。
 * 没有封面时用页面底色。要放在页面内容的最下面，不拦截触摸。
 *
 * 换颜色时新背景淡入，盖在旧背景上，中间不会透出别的颜色（react-native-svg 的色标不支持动画）。
 */
export function PlayerBackdrop({
  colors,
  url,
  coverHeight,
  scrollX,
  width,
  height,
}: PlayerBackdropProps) {
  const { background } = useColors();
  const next = colors ?? { top: background, bottom: background };
  const [layers, setLayers] = useState<Gradient[]>([]);

  // 只留最新的两层：旧的在下面不动，新的淡入
  const current = layers.at(-1);
  if (current?.top !== next.top || current?.bottom !== next.bottom) {
    setLayers(current ? [current, next] : [next]);
  }

  const imageHeight = Math.min(coverHeight, width * COVER_MAX_RATIO);
  // 淡入完成后丢掉旧的一层。封面上的渐变是半透明的，旧的留着会透出来
  useEffect(() => {
    if (layers.length < 2) return;
    const timer = setTimeout(() => setLayers((all) => all.slice(-1)), BLEND_DURATION + 100);
    return () => clearTimeout(timer);
  }, [layers]);

  // 背景渐变在封面的下沿刚好变成下半色，封面融进去时两边颜色是一样的
  const blendAt = height ? Math.min(1, imageHeight / height) : 1;
  const coverStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -scrollX.value }] }));

  return (
    <>
      {layers.map((layer) => (
        <BackgroundLayer key={`${layer.top}/${layer.bottom}`} {...layer} blendAt={blendAt} />
      ))}
      {url && coverHeight && width ? (
        <Animated.View
          pointerEvents="none"
          className="absolute top-0 left-0 overflow-hidden"
          style={[{ width, height: imageHeight }, coverStyle]}
        >
          <Image
            source={url}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={400}
            accessible={false}
          />
          <TopScrim />
          {layers.map((layer) => (
            <CoverFadeLayer key={`${layer.top}/${layer.bottom}`} color={layer.bottom} />
          ))}
        </Animated.View>
      ) : null}
    </>
  );
}

function BackgroundLayer({ top, bottom, blendAt }: Gradient & { blendAt: number }) {
  const id = useId().replace(/\W/g, "");
  return (
    <Animated.View pointerEvents="none" className="fill" entering={FadeIn.duration(BLEND_DURATION)}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset={blendAt} stopColor={bottom} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** 封面顶部压暗一层：封面顶上是白的也能看清状态栏和收起按钮的浅色图标 */
function TopScrim() {
  const id = useId().replace(/\W/g, "");
  return (
    <Svg width="100%" height={TOP_SCRIM_HEIGHT} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="black" stopOpacity={0.55} />
          <Stop offset="0.55" stopColor="black" stopOpacity={0.4} />
          <Stop offset="1" stopColor="black" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** 封面下半段渐渐盖上背景的下半色，封面的下沿就看不出来了 */
function CoverFadeLayer({ color }: { color: string }) {
  const id = useId().replace(/\W/g, "");
  return (
    <Animated.View pointerEvents="none" className="fill" entering={FadeIn.duration(BLEND_DURATION)}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.5" stopColor={color} stopOpacity={0} />
            <Stop offset="0.75" stopColor={color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={color} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}
