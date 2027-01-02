import { Pressable, Text } from "react-native";

import { cn } from "@/lib/cn";

type TextButtonProps = {
  label: string;
  /** 灰色，用于内容区里的次要操作 */
  muted?: boolean;
  onPress: () => void;
};

/** 标题栏和分区标题右边的文字按钮 */
export function TextButton({ label, muted, onPress }: TextButtonProps) {
  return (
    <Pressable role="button" className="min-h-hit center px-3 active:opacity-55" onPress={onPress}>
      <Text
        className={cn(
          "text-[15px] font-medium",
          muted ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
