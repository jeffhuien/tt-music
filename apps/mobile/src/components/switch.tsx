import { Pressable, type PressableProps, View } from "react-native";

import { cn } from "@/lib/cn";

type SwitchProps = Omit<PressableProps, "children" | "className" | "onPress"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** 开关。必须传 aria-label */
export function Switch({ checked, onChange, ...props }: SwitchProps) {
  return (
    <Pressable
      role="switch"
      aria-checked={checked}
      className="h-hit w-13 justify-center active:opacity-55"
      onPress={() => onChange(!checked)}
      {...props}
    >
      <View
        className={cn(
          "h-7.5 rounded-full p-0.5",
          checked ? "items-end bg-primary" : "items-start bg-track",
        )}
      >
        <View
          className={cn("size-6.5 rounded-full bg-white", checked && "dark:bg-primary-foreground")}
        />
      </View>
    </Pressable>
  );
}
