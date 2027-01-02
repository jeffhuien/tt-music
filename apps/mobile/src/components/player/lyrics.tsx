import type { LyricLine } from "@repo/core";
import Play from "lucide-react-native/icons/play";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Pressable,
  type PressableProps,
  ScrollView,
  type ScrollViewInstance,
  Text,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  LinearTransition,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { Icon } from "@/components/icon";
import { Skeleton } from "@/components/skeleton";
import { formatDuration } from "@/lib/format-duration";
import { LYRIC_SIZES, type LyricStyle } from "@/music/lyric-style";
import { activeLineIndex, type Lyrics } from "@/music/use-lyrics";
import { seek, toggle, usePlayer, useProgress } from "@/player/player";
import { useColors } from "@/theme/use-colors";

/** 当前行停在歌词区域从上往下的这个位置 */
const FOCUS = 0.36;
/** 上下渐隐的范围，占歌词区域高度的比例 */
const FADE = 0.12;
/** 手动滑动后停多久没操作，就回到自动跟随 */
const BROWSE_TIMEOUT = 3000;
/** 点了高亮条跳转播放后，高亮条再保留多久 */
const PLAYED_TIMEOUT = 1000;

type LyricsViewProps = {
  lyrics: Extract<Lyrics, { status: "timed" | "plain" }>;
  /** 点歌词区域（不是滑动）时调用，播放页用它切回封面页 */
  onPress: () => void;
  lyricStyle: LyricStyle;
};

/** 播放页的歌词：有时间轴的跟着播放高亮并滚动，只有纯文本的静态显示 */
export function LyricsView({ lyrics, onPress, lyricStyle }: LyricsViewProps) {
  return lyrics.status === "timed" ? (
    <TimedLyrics
      lines={lyrics.lines}
      offsetMs={lyrics.offsetMs}
      onPress={onPress}
      lyricStyle={lyricStyle}
    />
  ) : (
    <PlainLyrics text={lyrics.text} onPress={onPress} lyricStyle={lyricStyle} />
  );
}

/**
 * 封面页歌名上面的两行歌词，高度固定，加载中、没有歌词时也占着位置，布局不跳动：
 * 有时间轴显示当前行（高亮）和下一行，纯文本显示前两行。
 */
export function CoverLyrics({ lyrics }: { lyrics: Lyrics }) {
  return (
    <View className="h-15 justify-center">
      {lyrics.status === "timed" ? (
        <TimedCoverLines lines={lyrics.lines} offsetMs={lyrics.offsetMs} />
      ) : lyrics.status === "plain" ? (
        <PlainCoverLines text={lyrics.text} />
      ) : lyrics.status === "none" ? (
        <Text className="text-[18px] leading-[30px] text-muted-foreground">暂无歌词</Text>
      ) : (
        <View className="gap-3.5">
          <Skeleton className="h-3 w-3/5" />
          <Skeleton className="h-3 w-2/5" />
        </View>
      )}
    </View>
  );
}

function TimedCoverLines({ lines, offsetMs }: { lines: LyricLine[]; offsetMs: number }) {
  const { position } = useProgress();
  const active = activeLineIndex(lines, offsetMs, position);
  return <CoverLines current={lines[active]?.text} next={lines[active + 1]?.text} index={active} />;
}

function PlainCoverLines({ text }: { text: string }) {
  const [first, second] = text.split("\n");
  return <CoverLines current={first} next={second} muted />;
}

type CoverLinesProps = {
  current?: string;
  next?: string;
  /** 当前行的行号，换行时靠它做过渡；纯文本不会换行 */
  index?: number;
  /** 纯文本歌词没有当前行，两行都不高亮 */
  muted?: boolean;
};

function CoverLines({ current, next, index = 0, muted }: CoverLinesProps) {
  // 每行用歌词的行号做 key：换行后「下一行」还是同一个元素，上移一格、颜色渐变成高亮色，
  // 原来的当前行淡出，新的下一行从下面淡入
  return (
    <>
      <CoverLine key={index} text={current} highlighted={!muted} />
      <CoverLine key={index + 1} text={next} />
    </>
  );
}

function CoverLine({ text, highlighted }: { text?: string; highlighted?: boolean }) {
  const colors = useColors();
  return (
    <Animated.Text
      entering={FadeIn.duration(350)}
      exiting={FadeOut.duration(200)}
      layout={LinearTransition.duration(350)}
      numberOfLines={1}
      className="h-7.5 text-[18px] leading-[30px] font-medium"
      style={{
        color: highlighted ? colors.primary : colors["muted-foreground"],
        transitionProperty: "color",
        transitionDuration: 350,
      }}
    >
      {text}
    </Animated.Text>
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
  /** 行量好位置后调用，参数是行顶部在内容里的位置和行高 */
  onTop?: (top: number, height: number) => void;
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
        onTop?.(event.nativeEvent.layout.y, event.nativeEvent.layout.height);
      }}
    >
      {children}
    </Animated.View>
  );
}

type PlainLyricsProps = { text: string; onPress: () => void; lyricStyle: LyricStyle };

function PlainLyrics({ text, onPress, lyricStyle }: PlainLyricsProps) {
  const font = LYRIC_SIZES[lyricStyle.size];
  const { offset, height, scrollProps } = useFade();
  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      {...scrollProps}
      contentContainerClassName="grow"
    >
      {/* 点哪里都算点歌词，所以左右、上下内边距都放在这里面，铺满整个歌词区域。
          顶部、底部各留出渐隐的范围，第一行和最后一行静止时是正常亮度 */}
      <LyricsPressable onPress={onPress} style={{ paddingVertical: height * FADE }}>
        {text.split("\n").map((line, i) => (
          // 纯文本歌词没有别的标识，行号就是顺序，不会变
          // oxlint-disable-next-line react/no-array-index-key
          <FadeRow key={i} className="py-2" offset={offset} height={height}>
            <Text
              className="font-bold text-muted-foreground"
              style={{ fontSize: font.text, lineHeight: font.line, textAlign: lyricStyle.align }}
            >
              {line}
            </Text>
          </FadeRow>
        ))}
      </LyricsPressable>
    </ScrollView>
  );
}

/** 歌词区域里可点的一层。不设无障碍标签，读屏软件仍然逐行读歌词 */
function LyricsPressable({ onPress, style, children }: PressableProps) {
  return (
    <Pressable accessible={false} className="grow px-11" onPress={onPress} style={style}>
      {children}
    </Pressable>
  );
}

type TimedLyricsProps = {
  lines: LyricLine[];
  offsetMs: number;
  onPress: () => void;
  lyricStyle: LyricStyle;
};

function TimedLyrics({ lines, offsetMs, onPress, lyricStyle }: TimedLyricsProps) {
  const font = LYRIC_SIZES[lyricStyle.size];
  const { position } = useProgress();
  const { playing } = usePlayer();
  const colors = useColors();
  const { offset, height, scrollProps, syncOffset } = useFade();
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef<number[]>([]);
  const rowHeights = useRef<number[]>([]);
  // 每一行对准焦点位置时的滚动位置（松手后歌词停在最近的一个上，每次都正好对齐一行）和每一行的高度
  const [snap, setSnap] = useState<{ offsets: number[]; heights: number[] }>({
    offsets: [],
    heights: [],
  });
  const snapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scrolled = useRef(false);
  // 用户手动滑动时，焦点位置对准的那一行；没有在滑动时是 undefined
  const [target, setTarget] = useState<number>();
  const browsing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const active = activeLineIndex(lines, offsetMs, position);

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
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(snapTimer.current);
    },
    [],
  );

  /** 行的位置变了（刚显示、换字号）：等所有行都量完，一次性更新对齐位置 */
  function updateSnapOffsets() {
    clearTimeout(snapTimer.current);
    snapTimer.current = setTimeout(
      () =>
        setSnap({
          offsets: tops.current.map((top) => Math.max(0, top - height * FOCUS)),
          heights: [...rowHeights.current],
        }),
      50,
    );
  }

  /** 回到自动跟随（滑动停了一会儿，或点了高亮条后过了一会儿） */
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
    // 高亮条和时间再留一会儿，让人看到跳到了哪一行，之后恢复自动跟随
    clearTimeout(timer.current);
    timer.current = setTimeout(stopBrowsing, PLAYED_TIMEOUT);
  }

  /** 点歌词区域：没在滑动时切回封面页；在滑动时只有高亮条右边的播放按钮能点 */
  function pressLyrics() {
    if (target === undefined) onPress();
  }

  return (
    <View className="flex-1">
      <ScrollView
        ref={scroll}
        className="flex-1"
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
        contentContainerClassName="grow"
        snapToOffsets={snap.offsets}
        decelerationRate="fast"
      >
        {/* 内边距放在可点的这一层里：首句和末句也能滚到高亮位置，点空白处也算点歌词 */}
        <LyricsPressable
          onPress={pressLyrics}
          style={{ paddingTop: height * FOCUS, paddingBottom: height * (1 - FOCUS) }}
        >
          {lines.map((line, i) => (
            <FadeRow
              // 同一时间可能有多行，不能只用时间做 key
              key={`${line.startTimeMs}-${i}`}
              className="py-2"
              offset={offset}
              height={height}
              onTop={(top, rowHeight) => {
                tops.current[i] = top;
                rowHeights.current[i] = rowHeight;
                updateSnapOffsets();
                if (i === active) scrollToActive();
              }}
            >
              <Animated.Text
                className="font-bold"
                style={{
                  fontSize: font.text,
                  lineHeight: font.line,
                  textAlign: lyricStyle.align,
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
                <Text
                  className="pt-1 text-muted-foreground"
                  style={{
                    fontSize: font.translation,
                    lineHeight: font.translation * 1.5,
                    textAlign: lyricStyle.align,
                  }}
                >
                  {line.translation}
                </Text>
              ) : null}
            </FadeRow>
          ))}
        </LyricsPressable>
      </ScrollView>
      {targetLine ? (
        // 通栏高亮条，盖住对准焦点的那一整行（有翻译的行更高）。左边是这一行的开始时间，
        // 右边是播放按钮。条本身不拦截触摸（否则从它上面开始的滑动滚不动歌词），只有按钮能点
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(150)}
          pointerEvents="box-none"
          className="absolute inset-x-1.5 row rounded-control bg-foreground/10 pl-2"
          style={{ top: height * FOCUS, height: snap.heights[target ?? 0] }}
        >
          <Text className="w-12 text-label text-muted-foreground">
            {formatDuration(targetLine.startTimeMs - offsetMs)}
          </Text>
          <View className="flex-1" pointerEvents="none" />
          <Pressable
            role="button"
            aria-label="从这一行开始播放"
            className="h-full w-14 center active:opacity-55"
            onPress={playTarget}
          >
            <Icon as={Play} solid className="size-5 text-foreground" />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}
