import { View } from "react-native";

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
      {[0, 1].map((row) => (
        <View key={row} className="mb-5 flex-row gap-3.5 px-gutter">
          {[0, 1].map((i) => (
            <View key={i} className="flex-1">
              <Skeleton className="aspect-square" />
              <Skeleton className="mt-3 h-4 w-4/5" />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
