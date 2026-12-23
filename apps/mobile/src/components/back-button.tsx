import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import { Pressable } from "react-native";

import { Icon } from "./icon";

/** onPress 用于页面内部有多层时，先退回上一层 */
export function BackButton({ onPress }: { onPress?: () => void }) {
  const router = useRouter();
  return (
    <Pressable
      role="button"
      aria-label="返回"
      className="size-hit center active:opacity-55"
      // 直接从链接打开时没有上一页，回到首页
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace("/")))}
    >
      <Icon as={ChevronLeft} />
    </Pressable>
  );
}
