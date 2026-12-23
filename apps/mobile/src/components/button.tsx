import { Pressable, type PressableProps, Text } from "react-native";

import { cn } from "@/lib/cn";

type ButtonProps = Omit<PressableProps, "children" | "className"> & {
  title: string;
  /** 主按钮用主题色 */
  primary?: boolean;
  className?: string;
};

export function Button({ title, primary, className, ...props }: ButtonProps) {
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
          primary ? "text-primary-foreground" : "text-foreground",
        )}
      >
        {title}
      </Text>
    </Pressable>
  );
}
