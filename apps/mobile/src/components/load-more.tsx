import { Pressable, Text } from "react-native";

import type { MoreStatus } from "@/music/use-pages";

type LoadMoreProps = {
  status: MoreStatus;
  /** 已经到最后一页，显示“没有更多了” */
  end?: boolean;
  onRetry: () => void;
};

/** 列表底部的加载状态 */
export function LoadMore({ status, end, onRetry }: LoadMoreProps) {
  if (status === "error") {
    return (
      <Pressable role="button" className="min-h-hit center active:opacity-55" onPress={onRetry}>
        <Text className="text-sub text-muted-foreground">加载失败，点击重试</Text>
      </Pressable>
    );
  }
  const text = status === "loading" ? "正在加载更多…" : end ? "没有更多了" : undefined;
  return text ? (
    <Text className="p-4 text-center text-sub text-muted-foreground">{text}</Text>
  ) : null;
}
