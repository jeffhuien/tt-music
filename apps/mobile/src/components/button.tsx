import { Pressable, type PressableProps, Text } from "react-native";

import { cn } from "@/lib/cn";

type ButtonProps = Omit<PressableProps, "children" | "className"> & {
  title: string;
  /** 主按钮用主题色 */
  primary?: boolean;
  /** 删除等有破坏性的操作，文字用警示色 */
  danger?: boolean;
  className?: string;
};

export function Button({ title, primary, danger, className, ...props }: ButtonProps) {
  return (
    <Pressable
      role="button"
      className={cn(
        "min-h-hit center rounded-control px-6 active:opacity-55",
        primary ? "bg-primary" : "bg-muted",
        className,
      )}
      {...props}
    >
      <Text
        className={cn(
          "text-body font-semibold",
          primary ? "text-primary-foreground" : danger ? "text-destructive" : "text-foreground",
        )}
      >
        {title}
      </Text>
    </Pressable>
  );
}
