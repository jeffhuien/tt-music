import type { LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

type OptionRowProps = {
  icon: LucideIcon;
  title: string;
  sub?: string;
  /** 删除等有破坏性的操作用警示色 */
  danger?: boolean;
  /** 和歌单列表的行一样高，图标一样大 */
  tall?: boolean;
  onPress: () => void;
};

/** 一行一个操作：左边图标，右边名称和说明。多用在弹层里 */
export function OptionRow({ icon, title, sub, danger, tall, onPress }: OptionRowProps) {
  const color = danger ? "text-destructive" : "text-foreground";
  return (
    <Pressable
      role="button"
      className={cn("row gap-3 px-gutter py-2 active:opacity-55", tall ? "min-h-20" : "min-h-16")}
      onPress={onPress}
    >
      <View className={cn("center rounded-control bg-muted", tall ? "size-16" : "size-hit")}>
        <Icon as={icon} className={color} />
      </View>
      <View className="flex-1">
        <Text className={cn("text-body", color)}>{title}</Text>
        {sub ? <Text className="text-sub text-muted-foreground">{sub}</Text> : null}
      </View>
    </Pressable>
  );
}
