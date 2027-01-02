import Check from "lucide-react-native/icons/check";
import Animated, { FadeIn, FadeInLeft, FadeOutLeft } from "react-native-reanimated";

import { cn } from "@/lib/cn";

import { Icon } from "./icon";

/** 多选时行左侧的圆形勾选框 */
export function CheckCircle({ checked }: { checked: boolean }) {
  return (
    <Animated.View
      entering={FadeInLeft.duration(180)}
      exiting={FadeOutLeft.duration(120)}
      className={cn(
        "size-5.5 center rounded-full border-2",
        checked ? "border-primary bg-primary" : "border-input",
      )}
    >
      {checked ? (
        <Animated.View entering={FadeIn.duration(120)}>
          <Icon as={Check} strokeWidth={3} className="size-3.5 text-primary-foreground" />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
