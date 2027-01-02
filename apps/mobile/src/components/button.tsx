import type { LucideIcon } from "lucide-react-native";
import { Pressable, type PressableProps, Text } from "react-native";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

type ButtonProps = Omit<PressableProps, "children" | "className"> & {
  title: string;
  /** 文字前面的图标 */
  icon?: LucideIcon;
  /** 主按钮用主题色 */
  primary?: boolean;
  /** 删除等有破坏性的操作，文字用警示色 */
  danger?: boolean;
  className?: string;
};

export function Button({ title, icon, primary, danger, className, ...props }: ButtonProps) {
  const color = primary
    ? "text-primary-foreground"
    : danger
      ? "text-destructive"
      : "text-foreground";
  return (
    <Pressable
      role="button"
      className={cn(
        "min-h-hit flex-row center gap-2 rounded-control px-6 active:opacity-55",
        primary ? "bg-primary" : "bg-muted",
        className,
      )}
      {...props}
    >
      {icon ? <Icon as={icon} className={cn("size-5", color)} /> : null}
      <Text className={cn("text-body font-semibold", color)}>{title}</Text>
    </Pressable>
  );
}
