import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { Segment } from "@/components/segment";
import { Sheet } from "@/components/sheet";
import { LYRIC_SIZES, type LyricAlign, type LyricSize, type LyricStyle } from "@/music/lyric-style";

const sizes = (Object.keys(LYRIC_SIZES) as LyricSize[]).map((value) => ({
  value,
  label: LYRIC_SIZES[value].label,
}));
const aligns: { value: LyricAlign; label: string }[] = [
  { value: "left", label: "左对齐" },
  { value: "center", label: "居中" },
];

type LyricStyleSheetProps = {
  value: LyricStyle;
  onChange: (value: LyricStyle) => void;
  onClose: () => void;
};

/** 歌词调整：字号和对齐。点了立刻生效，不压暗页面，可以看着上面的歌词调 */
export function LyricStyleSheet({ value, onChange, onClose }: LyricStyleSheetProps) {
  return (
    <Sheet title="歌词调整" clear onClose={onClose}>
      <View className="pb-3">
        <Row label="字号">
          <Segment
            aria-label="字号"
            options={sizes}
            value={value.size}
            onChange={(size) => onChange({ ...value, size })}
          />
        </Row>
        <Row label="对齐">
          <Segment
            aria-label="对齐"
            options={aligns}
            value={value.align}
            onChange={(align) => onChange({ ...value, align })}
          />
        </Row>
      </View>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="row pl-gutter">
      <Text className="pb-1 text-[15px] leading-6 text-muted-foreground">{label}</Text>
      <View className="flex-1">{children}</View>
    </View>
  );
}
