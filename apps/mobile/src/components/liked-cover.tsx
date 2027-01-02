import Heart from "lucide-react-native/icons/heart";
import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

type LikedCoverProps = {
  /** 设置大小 */
  className: string;
  /** 爱心的大小 */
  iconClassName: string;
};

/** 「我喜欢」的封面：主题色底上一颗实心爱心 */
export function LikedCover({ className, iconClassName }: LikedCoverProps) {
  return (
    <View className={cn("shrink-0 center rounded-cover bg-primary", className)}>
      <Icon as={Heart} solid className={cn("text-primary-foreground", iconClassName)} />
    </View>
  );
}
