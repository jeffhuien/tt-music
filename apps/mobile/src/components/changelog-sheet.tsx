import { ScrollView, Text, View } from "react-native";

import changelog from "@/update/changelog.json";

import { Sheet } from "./sheet";

/** 当前版本的更新日志，内容是 git 提交记录，由 scripts/changelog.py 生成 */
export function ChangelogSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="更新日志" count={changelog.version} onClose={onClose}>
      <ScrollView className="shrink grow-0" contentContainerClassName="px-gutter pb-4">
        {changelog.commits.map(({ title, hash, date }) => (
          <View key={hash} className="py-2">
            <Text className="text-[15px] leading-[22px] text-foreground">{title}</Text>
            <Text className="text-label leading-[18px] text-muted-foreground">
              <Text style={{ fontFamily: "monospace" }}>{hash}</Text>
              {/* 2026-12-26 只显示 12-26 */}
              {` · ${date.slice(5)}`}
            </Text>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
