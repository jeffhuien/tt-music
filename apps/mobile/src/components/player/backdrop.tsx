import { Image } from "expo-image";
import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useColors } from "@/theme/use-colors";

/** 播放页背景：虚化的封面，向下渐隐到页面底色。每首歌的颜色都不同 */
export function Backdrop({ url }: { url?: string }) {
  const { background } = useColors();
  const id = useId().replace(/\W/g, "");
  if (!url) return null;

  return (
    <View className="absolute inset-x-0 top-0 h-3/4 overflow-hidden" pointerEvents="none">
      {/* 放大一些，虚化后的边缘不会露出来 */}
      <View className="absolute -inset-[20%] opacity-50 dark:opacity-70">
        <Image
          source={url}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={60}
          transition={400}
          accessible={false}
        />
      </View>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={background} stopOpacity={0.15} />
            <Stop offset="0.5" stopColor={background} stopOpacity={0.5} />
            <Stop offset="1" stopColor={background} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
