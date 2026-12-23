import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { usePlayer, useProgress } from "@/player/player";
import { qualityLabel } from "@/player/quality";

import { formatSeconds, ProgressSlider } from "./progress-slider";
import { QualitySheet } from "./quality-sheet";

/** 播放页的进度条，下方是时间和音质 */
export function SeekBar() {
  const { position, duration } = useProgress();
  const [dragging, setDragging] = useState<number>();

  return (
    <View className="px-8">
      <ProgressSlider className="h-8" dragging={dragging} onDrag={setDragging} />
      <View className="row">
        <Text className="flex-1 text-[11px] text-muted-foreground tabular-nums">
          {formatSeconds(dragging ?? position)}
        </Text>
        <QualityButton />
        <Text className="flex-1 text-right text-[11px] text-muted-foreground tabular-nums">
          {formatSeconds(duration)}
        </Text>
      </View>
    </View>
  );
}

function QualityButton() {
  const { quality } = usePlayer();
  const [open, setOpen] = useState(false);
  const label = quality && qualityLabel(quality);

  return (
    <>
      <Pressable
        role="button"
        aria-label={label ? `音质：${label}，点击切换` : "切换音质"}
        // 看起来小，但能点的范围有 48 高
        hitSlop={{ top: 12, bottom: 16, left: 20, right: 20 }}
        className="h-5 center rounded-[5px] border border-foreground/20 px-1.5 active:opacity-55"
        onPress={() => setOpen(true)}
      >
        <Text className="text-[10px] leading-[14px] text-muted-foreground">{label ?? "音质"}</Text>
      </Pressable>
      {open ? <QualitySheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}
