import { Pressable, Text, View } from "react-native";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { cn } from "@/lib/cn";
import { setAccent, useAccent } from "@/theme/accent";
import { accentNames, accents } from "@/theme/accents";

/** 主题色选择，设置页直接使用。选择结果会保存到本机。 */
export function AccentPicker() {
  const current = useAccent();
  const scheme = useColorScheme();

  return (
    <View className="flex-row px-3" role="radiogroup" aria-label="主题色">
      {accentNames.map((name) => {
        const selected = name === current;
        const color = accents[name][scheme === "dark" ? "dark" : "light"]["--color-primary"];
        return (
          <Pressable
            key={name}
            className="min-h-18 flex-1 center gap-1 active:opacity-60"
            role="radio"
            aria-checked={selected}
            aria-label={accents[name].label}
            onPress={() => setAccent(name)}
          >
            <View
              className="size-10.5 center rounded-full border-2"
              style={{ borderColor: selected ? color : "transparent" }}
            >
              <View className="size-8 rounded-full" style={{ backgroundColor: color }} />
            </View>
            <Text
              className={cn(
                "text-label text-muted-foreground",
                selected && "font-semibold text-foreground",
              )}
            >
              {accents[name].label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
