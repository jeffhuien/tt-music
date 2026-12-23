import { View } from "react-native";

import { PlaylistGridSkeleton } from "@/components/playlist-grid";
import { Skeleton } from "@/components/skeleton";

export function HomeSkeleton() {
  return (
    <View className="flex-1 overflow-hidden" aria-busy aria-label="加载中">
      <View className="px-gutter pt-5 pb-3">
        <Skeleton className="my-0.5 h-6 w-20" />
      </View>
      <View className="flex-row gap-3 px-gutter">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="size-26 shrink-0" />
        ))}
      </View>
      <View className="px-gutter pt-5 pb-3">
        <Skeleton className="my-0.5 h-6 w-26" />
      </View>
      <PlaylistGridSkeleton />
    </View>
  );
}
