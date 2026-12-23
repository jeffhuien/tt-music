import type { LucideIcon } from "lucide-react-native";

export type IconProps = {
  as: LucideIcon;
  /** 用 size-* 设大小，text-* 设颜色 */
  className?: string;
  /** 实心图标，用于播放、暂停、上一首、下一首 */
  solid?: boolean;
  strokeWidth?: number;
};
