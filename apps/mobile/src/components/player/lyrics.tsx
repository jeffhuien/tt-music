import type { LyricLine } from "@repo/core";
import { useEffect, useRef, useState } from "react";
import { ScrollView, type ScrollViewInstance, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { Lyrics } from "@/music/use-lyrics";
import { useProgress } from "@/player/player";
import { useColors } from "@/theme/use-colors";

/** 当前行停在歌词区域从上往下的这个位置 */
const FOCUS = 0.36;

type LyricsViewProps = { lyrics: Extract<Lyrics, { status: "timed" | "plain" }> };

/** 播放页的歌词：有时间轴的跟着播放高亮并滚动，只有纯文本的静态显示 */
export function LyricsView({ lyrics }: LyricsViewProps) {
  return lyrics.status === "timed" ? (
    <TimedLyrics lines={lyrics.lines} offsetMs={lyrics.offsetMs} />
  ) : (
    <ScrollView className="flex-1 px-7" showsVerticalScrollIndicator={false}>
      <Text className="py-4 text-center text-body text-muted-foreground">{lyrics.text}</Text>
    </ScrollView>
  );
}

function TimedLyrics({ lines, offsetMs }: { lines: LyricLine[]; offsetMs: number }) {
  const { position } = useProgress();
  const colors = useColors();
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef<number[]>([]);
  const scrolled = useRef(false);
  const [height, setHeight] = useState(0);

  // offsetMs 为正表示歌词提前出现
  const now = position * 1000 + offsetMs;
  // 歌词已按时间排好，当前行是最后一行开始时间不晚于现在的
  let active = -1;
  while (active + 1 < lines.length && lines[active + 1].startTimeMs <= now) active++;

  // 把当前行滚到固定位置。行的位置可能还没量好（刚显示、内边距刚变），所以量好后也要再滚一次
  function scrollToActive() {
    const top = tops.current[active];
    if (top === undefined || !height) return;
    // 第一次直接到位，之后平滑滚动
    scroll.current?.scrollTo({ y: top - height * FOCUS, animated: scrolled.current });
    scrolled.current = true;
  }
  useEffect(scrollToActive, [scrollToActive]);

  return (
    <ScrollView
      ref={scroll}
      className="flex-1 px-7"
      showsVerticalScrollIndicator={false}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      // 首句和末句也能滚到高亮位置
      contentContainerStyle={{ paddingTop: height * FOCUS, paddingBottom: height * (1 - FOCUS) }}
    >
      {lines.map((line, i) => (
        <View
          // 同一时间可能有多行，不能只用时间做 key
          key={`${line.startTimeMs}-${i}`}
          className="py-2"
          onLayout={(event) => {
            tops.current[i] = event.nativeEvent.layout.y;
            if (i === active) scrollToActive();
          }}
        >
          <Animated.Text
            className="text-[24px] leading-[34px] font-bold"
            style={{
              color: i === active ? colors.primary : colors["muted-foreground"],
              transitionProperty: "color",
              transitionDuration: 250,
            }}
          >
            {line.text}
          </Animated.Text>
          {line.translation ? (
            <Text className="pt-1 text-body text-muted-foreground">{line.translation}</Text>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
