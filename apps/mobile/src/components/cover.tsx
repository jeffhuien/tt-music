import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { cn } from "@/lib/cn";

type CoverProps = {
  url?: string;
  /** 设置大小和圆角 */
  className?: string;
};

/** 正方形封面。没有图片或加载中时显示底色 */
export function Cover({ url, className }: CoverProps) {
  return (
    <View className={cn("aspect-square overflow-hidden rounded-cover bg-muted", className)}>
      {url ? (
        <Image
          source={url}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          // 列表复用同一个格子时，先清掉上一张图
          recyclingKey={url}
          accessible={false}
        />
      ) : null}
    </View>
  );
}
