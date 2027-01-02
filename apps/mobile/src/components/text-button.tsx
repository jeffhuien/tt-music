import { Pressable, Text } from "react-native";

/** 标题栏里的文字按钮 */
export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable role="button" className="min-h-hit center px-3 active:opacity-55" onPress={onPress}>
      <Text className="text-[15px] font-medium text-foreground">{label}</Text>
    </Pressable>
  );
}
