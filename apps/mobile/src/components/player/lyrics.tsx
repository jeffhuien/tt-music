import type { LyricLine } from "@repo/core";
import Play from "lucide-react-native/icons/play";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { Icon } from "@/components/icon";
import { formatDuration } from "@/lib/format-duration";
import type { Lyrics } from "@/music/use-lyrics";
import { seek, toggle, usePlayer, useProgress } from "@/player/player";
import { useColors } from "@/theme/use-colors";

/** 当前行停在歌词区域从上往下的这个位置 */
const FOCUS = 0.36;
/** 上下渐隐的范围，占歌词区域高度的比例 */
const FADE = 0.12;
/** 手动滑动后停多久没操作，就回到自动跟随 */
const BROWSE_TIMEOUT = 3000;

type LyricsViewProps = { lyrics: Extract<Lyrics, { status: "timed" | "plain" }> };

/** 播放页的歌词：有时间轴的跟着播放高亮并滚动，只有纯文本的静态显示 */
export function LyricsView({ lyrics }: LyricsViewProps) {
  return lyrics.status === "timed" ? (
    <TimedLyrics lines={lyrics.lines} offsetMs={lyrics.offsetMs} />
  ) : (
    <PlainLyrics text={lyrics.text} />
  );
}

/** 歌词区域上下渐隐要用到的滚动位置和区域高度 */
function useFade() {
  const offset = useSharedValue(0);
  const [height, setHeight] = useState(0);
  const scrollProps = {
    scrollEventThrottle: 16,
    onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      offset.value = event.nativeEvent.contentOffset.y;
    },
    onLayout: (event: { nativeEvent: { layout: { height: number } } }) =>
      setHeight(event.nativeEvent.layout.height),
  };
  // 直接滚到位时不会触发 onScroll，要自己同步滚动位置
  const syncOffset = (y: number) => {
    offset.value = y;
  };
  return { offset, height, scrollProps, syncOffset };
}

type FadeRowProps = {
  offset: SharedValue<number>;
  /** 歌词区域的高度 */
  height: number;
  /** 行量好位置后调用，参数是行顶部在内容里的位置 */
  onTop?: (top: number) => void;
  className?: string;
  children: ReactNode;
};

/**
 * 一行歌词。React Native 没有 mask-image，所以按这一行离上下边缘的距离调透明度，
 * 效果和设计稿一样：顶部 0→12% 渐显，底部 82%→100% 渐隐。
 */
function FadeRow({ offset, height, onTop, className, children }: FadeRowProps) {
  const top = useSharedValue(0);
  const size = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    if (!height) return { opacity: 1 };
    const center = top.value + size.value / 2 - offset.value;
    return {
      opacity: interpolate(
        center,
        [0, height * FADE, height * 0.82, height],
        [0, 1, 1, 0],
        Extrapolation.CLAMP,
      ),
    };
  });

  return (
    <Animated.View
      className={className}
      style={style}
      onLayout={(event) => {
        top.value = event.nativeEvent.layout.y;
        size.value = event.nativeEvent.layout.height;
        onTop?.(event.nativeEvent.layout.y);
      }}
    >
      {children}
    </Animated.View>
  );
}

function PlainLyrics({ text }: { text: string }) {
  const { offset, height, scrollProps } = useFade();
  return (
    <ScrollView
      className="flex-1 px-7"
      showsVerticalScrollIndicator={false}
      {...scrollProps}
      // 顶部、底部各留出渐隐的范围，第一行和最后一行静止时是正常亮度
      contentContainerStyle={{ paddingVertical: height * FADE }}
    >
      {text.split("\n").map((line, i) => (
        // 纯文本歌词没有别的标识，行号就是顺序，不会变
        // oxlint-disable-next-line react/no-array-index-key
        <FadeRow key={i} offset={offset} height={height}>
          <Text className="text-center text-body text-muted-foreground">{line}</Text>
        </FadeRow>
      ))}
    </ScrollView>
  );
}

function TimedLyrics({ lines, offsetMs }: { lines: LyricLine[]; offsetMs: number }) {
  const { position } = useProgress();
  const { playing } = usePlayer();
  const colors = useColors();
  const { offset, height, scrollProps, syncOffset } = useFade();
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef<number[]>([]);
  const scrolled = useRef(false);
  // 用户手动滑动时，焦点位置对准的那一行；没有在滑动时是 undefined
  const [target, setTarget] = useState<number>();
  const browsing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // offsetMs 为正表示歌词提前出现
  const now = position * 1000 + offsetMs;
  // 歌词已按时间排好，当前行是最后一行开始时间不晚于现在的
  let active = -1;
  while (active + 1 < lines.length && lines[active + 1].startTimeMs <= now) active++;

  // 把当前行滚到固定位置。行的位置可能还没量好（刚显示、内边距刚变），所以量好后也要再滚一次
  function scrollToActive() {
    const top = tops.current[active];
    // 用户正在滑动，不和他抢
    if (top === undefined || !height || target !== undefined) return;
    // 第一次直接到位，之后平滑滚动
    const y = Math.max(0, top - height * FOCUS);
    if (!scrolled.current) syncOffset(y);
    scroll.current?.scrollTo({ y, animated: scrolled.current });
    scrolled.current = true;
  }
  useEffect(scrollToActive, [scrollToActive]);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** 回到自动跟随（滑动停了一会儿，或点了播放按钮） */
  function stopBrowsing() {
    clearTimeout(timer.current);
    browsing.current = false;
    setTarget(undefined);
  }
  function waitThenStop() {
    clearTimeout(timer.current);
    if (browsing.current) timer.current = setTimeout(stopBrowsing, BROWSE_TIMEOUT);
  }
  /** 焦点位置对准的行：行顶部离焦点最近的那一行 */
  function lineAt(y: number) {
    let nearest = 0;
    let gap = Infinity;
    tops.current.forEach((top, i) => {
      const distance = Math.abs(top - (y + height * FOCUS));
      if (distance < gap) [nearest, gap] = [i, distance];
    });
    return nearest;
  }

  // 跳转用的时间和高亮行的判断是同一套规则：位置 * 1000 + offsetMs >= 开始时间
  const targetLine = target === undefined ? undefined : lines[target];
  function playTarget() {
    if (!targetLine) return;
    if (!playing) toggle();
    // 多加 1 毫秒，避免浮点误差让高亮停在上一行
    seek(Math.max(0, (targetLine.startTimeMs - offsetMs + 1) / 1000));
    stopBrowsing();
  }

  return (
    <View className="flex-1">
      <ScrollView
        ref={scroll}
        className="flex-1 px-7"
        showsVerticalScrollIndicator={false}
        {...scrollProps}
        onScroll={(event) => {
          scrollProps.onScroll(event);
          if (browsing.current) setTarget(lineAt(event.nativeEvent.contentOffset.y));
        }}
        onScrollBeginDrag={(event) => {
          clearTimeout(timer.current);
          browsing.current = true;
          setTarget(lineAt(event.nativeEvent.contentOffset.y));
        }}
        onScrollEndDrag={waitThenStop}
        onMomentumScrollBegin={() => clearTimeout(timer.current)}
        onMomentumScrollEnd={waitThenStop}
        // 首句和末句也能滚到高亮位置
        contentContainerStyle={{ paddingTop: height * FOCUS, paddingBottom: height * (1 - FOCUS) }}
      >
        {lines.map((line, i) => (
          <FadeRow
            // 同一时间可能有多行，不能只用时间做 key
            key={`${line.startTimeMs}-${i}`}
            className="py-2"
            offset={offset}
            height={height}
            onTop={(top) => {
              tops.current[i] = top;
              if (i === active) scrollToActive();
            }}
          >
            <Animated.Text
              className="text-[24px] leading-[34px] font-bold"
              style={{
                color:
                  i === active
                    ? colors.primary
                    : i === target
                      ? colors.foreground
                      : colors["muted-foreground"],
                transitionProperty: "color",
                transitionDuration: 250,
              }}
            >
              {line.text}
            </Animated.Text>
            {line.translation ? (
              <Text className="pt-1 text-body text-muted-foreground">{line.translation}</Text>
            ) : null}
          </FadeRow>
        ))}
      </ScrollView>
      {targetLine ? (
        // 跟高亮行同一个位置：行顶部离焦点 FOCUS，再往下 8 是第一行文字（py-2）
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(150)}
          pointerEvents="box-none"
          className="absolute right-3 h-[34px] flex-row items-center gap-1.5"
          style={{ top: height * FOCUS + 8 }}
        >
          <Text className="text-label text-muted-foreground">
            {formatDuration(targetLine.startTimeMs - offsetMs)}
          </Text>
          <Pressable
            role="button"
            aria-label="从这一行开始播放"
            className="size-8 center rounded-full bg-primary active:opacity-55"
            onPress={playTarget}
          >
            <Icon as={Play} solid className="size-3.5 text-primary-foreground" />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}
