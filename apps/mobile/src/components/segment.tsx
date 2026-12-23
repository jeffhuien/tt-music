import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";

type SegmentProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  "aria-label": string;
};

/** 分段控件 */
export function Segment<T extends string>({ options, value, onChange, ...props }: SegmentProps<T>) {
  return (
    <View
      role="tablist"
      className="mx-gutter mt-1 mb-2 shrink-0 flex-row rounded-control bg-muted p-0.5"
      {...props}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="tab"
            aria-selected={active}
            className={cn(
              "min-h-11 flex-1 center rounded-[10px] active:opacity-55",
              active && "bg-raised shadow-xs",
            )}
            onPress={() => onChange(option.value)}
          >
            <Text
              className={cn(
                "text-[15px] leading-6",
                active ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
