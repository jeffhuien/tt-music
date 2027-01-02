import type { ContentEntity } from "@repo/core";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import Heart from "lucide-react-native/icons/heart";
import ListMusic from "lucide-react-native/icons/list-music";
import ListPlus from "lucide-react-native/icons/list-plus";
import Pause from "lucide-react-native/icons/pause";
import Play from "lucide-react-native/icons/play";
import Repeat from "lucide-react-native/icons/repeat";
import Repeat1 from "lucide-react-native/icons/repeat-1";
import Shuffle from "lucide-react-native/icons/shuffle";
import SkipBack from "lucide-react-native/icons/skip-back";
import SkipForward from "lucide-react-native/icons/skip-forward";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import { Fragment, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ScopedTheme, useUniwind } from "uniwind";

import { useAddToPlaylist } from "@/components/add-to-playlist";
import { Blank } from "@/components/blank";
import { Icon } from "@/components/icon";
import { PlayerBackdrop } from "@/components/player/backdrop";
import { LyricStyleSheet } from "@/components/player/lyric-style-sheet";
import { CoverLyrics, LyricsView } from "@/components/player/lyrics";
import { QualitySheet } from "@/components/player/quality-sheet";
import { QueueSheet } from "@/components/player/queue-sheet";
import { SeekBar } from "@/components/player/seek-bar";
import { DragZone, useDragClose } from "@/components/player/use-drag-close";
import { Screen } from "@/components/screen";
import { showToast } from "@/components/toast";
import { toggleLiked } from "@/components/toggle-liked";
import { useIsLiked } from "@/music/liked";
import { type LyricStyle, readLyricStyle, saveLyricStyle } from "@/music/lyric-style";
import { findProvider, providerKey } from "@/music/providers";
import { addSearch } from "@/music/search-history";
import { useCoverColors } from "@/music/use-cover-colors";
import { useLyrics } from "@/music/use-lyrics";
import { next, type Notice, previous, retry, switchMode, toggle, usePlayer } from "@/player/player";
import { cn } from "@/lib/cn";
import { useColors } from "@/theme/use-colors";

export default function PlayerScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { track, notice, loading } = usePlayer();
  const lyrics = useLyrics(track, loading);
  const colors = useCoverColors(track?.metadata?.artworkUrl);
  const appTheme = useUniwind().theme;
  // 背景由封面决定，字和图标的深浅跟着背景走，不跟 App 主题；没有封面颜色时用 App 主题
  const theme = colors ? (colors.darkBackground ? "dark" : "light") : appTheme;
  const [queueOpen, setQueueOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const hasLyrics = lyrics.status === "timed" || lyrics.status === "plain";
  const pager = useRef<ScrollViewInstance>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const { page, scrollX, onPagerScroll } = usePagerScroll(pageWidth);
  // 状态栏图标和收起箭头同色，看它们背后的颜色：封面页看封面顶部，歌词页看背景（和字色一样跟着背景走）
  const headerTheme = page === 0 && colors ? (colors.coverTopDark ? "dark" : "light") : theme;
  const addTo = useAddToPlaylist();
  const [lyricStyle, setLyricStyle] = useState(readLyricStyle);
  const [lyricStyleOpen, setLyricStyleOpen] = useState(false);
  const { height } = useWindowDimensions();
  // 封面撑到两行歌词上面：从页面顶部一直到封面页上方空白区的下沿
  const [pagerTop, setPagerTop] = useState(0);
  const [coverEnd, setCoverEnd] = useState(0);
  // 直接从链接打开时没有上一页，回到首页。收起按钮和下滑关闭都走这里
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const { style: dragStyle, drag } = useDragClose(close);
  const showCover = () => pager.current?.scrollTo({ x: 0 });
  const showLyrics = () => pager.current?.scrollTo({ x: pageWidth });
  const changeLyricStyle = (style: LyricStyle) => {
    setLyricStyle(style);
    saveLyricStyle(style);
  };

  return (
    // 本页是透明弹层：下拖时页面整体下移，露出下面的页面
    <Animated.View className="flex-1" style={dragStyle}>
      <Screen glow={false} className="pt-safe pb-safe">
        <PlayerBackdrop
          colors={colors}
          url={track?.metadata?.artworkUrl}
          coverHeight={pagerTop + coverEnd}
          scrollX={scrollX}
          width={pageWidth}
          height={height}
        />
        {/* 打开搜索等页面时本页还在下面，状态栏图标要还给上面的页面 */}
        {focused ? <StatusBar style={headerTheme === "dark" ? "light" : "dark"} /> : null}
        <ScopedTheme theme={theme}>
          <DragZone drag={drag}>
            <View className="between min-h-13 px-2">
              <Pressable
                role="button"
                aria-label="收起"
                className="size-hit center active:opacity-55"
                onPress={close}
              >
                <HeaderIcon icon={ChevronDown} theme={headerTheme} />
              </Pressable>
              {track ? (
                <>
                  <ScopedTheme theme={headerTheme}>
                    <PageDots page={page} />
                  </ScopedTheme>
                  <Pressable
                    role="button"
                    aria-label="加入歌单"
                    className="size-hit center active:opacity-55"
                    onPress={() => addTo.add([track])}
                  >
                    <HeaderIcon icon={ListPlus} theme={headerTheme} />
                  </Pressable>
                </>
              ) : null}
            </View>
          </DragZone>

          {track ? (
            <>
              <View
                className="min-h-0 flex-1"
                onLayout={(e) => {
                  setPageWidth(e.nativeEvent.layout.width);
                  setPagerTop(e.nativeEvent.layout.y);
                }}
              >
                <ScrollView
                  ref={pager}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  scrollEventThrottle={16}
                  onScroll={onPagerScroll}
                >
                  {/* 量出宽度后再显示，两页各占满一屏 */}
                  {pageWidth ? (
                    <>
                      <DragZone drag={drag}>
                        <View style={{ width: pageWidth }} className="px-8">
                          {/* 封面画在背景里，这里只是封面上方的空白，点一下看歌词 */}
                          <Pressable
                            role="button"
                            aria-label="查看歌词"
                            onPress={showLyrics}
                            className="min-h-0 flex-1"
                            onLayout={(e) =>
                              setCoverEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)
                            }
                          />
                          <Pressable role="button" aria-label="查看歌词" onPress={showLyrics}>
                            <CoverLyrics lyrics={lyrics} />
                          </Pressable>
                          {/* 往右多伸 12，爱心图标和进度条右端对齐 */}
                          <View className="-mr-3 row gap-3">
                            <View className="flex-1 items-start pt-5">
                              <TrackTitle
                                track={track}
                                numberOfLines={2}
                                className="text-[20px] leading-[28px]"
                              />
                              <TrackArtists track={track} className="text-[15px] leading-[22px]" />
                            </View>
                            <LikeButton track={track} className="mt-5" />
                          </View>
                        </View>
                      </DragZone>
                      <View style={{ width: pageWidth }}>
                        <DragZone drag={drag}>
                          {/* 左边距和歌词一样，对齐方式也跟着歌词；居中时左边多留出爱心的宽度，才和歌词对得齐 */}
                          <View
                            className={cn(
                              "row gap-3 pr-2",
                              lyricStyle.align === "center" ? "pl-17" : "pl-11",
                            )}
                          >
                            <View
                              className={cn(
                                "flex-1 pt-2",
                                lyricStyle.align === "center" ? "items-center" : "items-start",
                              )}
                            >
                              <TrackTitle
                                track={track}
                                numberOfLines={1}
                                className="text-[18px] leading-[25px]"
                              />
                              <TrackArtists track={track} className="text-sub" />
                            </View>
                            {/* 上面就是「加入歌单」，隔开一点免得误点 */}
                            <LikeButton track={track} className="mt-2" />
                          </View>
                        </DragZone>
                        {hasLyrics ? (
                          <View className="flex-1">
                            <LyricsView
                              lyrics={lyrics}
                              onPress={showCover}
                              lyricStyle={lyricStyle}
                            />
                            <Pressable
                              role="button"
                              aria-label="歌词调整"
                              className="absolute right-2 bottom-1 size-hit center active:opacity-55"
                              onPress={() => setLyricStyleOpen(true)}
                            >
                              <Icon
                                as={SlidersHorizontal}
                                className="size-5 text-muted-foreground"
                              />
                            </Pressable>
                          </View>
                        ) : (
                          // 没有歌词时这块空白区域也能点回封面页、往下拖关闭
                          <DragZone drag={drag}>
                            <View className="flex-1">
                              <Pressable className="flex-1 pt-8" onPress={showCover}>
                                <Text
                                  className="px-11 text-sub text-muted-foreground"
                                  style={{ textAlign: lyricStyle.align }}
                                >
                                  {lyrics.status === "loading" ? "歌词加载中…" : "暂无歌词"}
                                </Text>
                              </Pressable>
                            </View>
                          </DragZone>
                        )}
                      </View>
                    </>
                  ) : null}
                </ScrollView>
              </View>
              {notice ? <NoticeBar notice={notice} /> : null}
              <SeekBar onOpenQuality={() => setQualityOpen(true)} />
              <Controls onOpenQueue={() => setQueueOpen(true)} />
            </>
          ) : (
            <Blank title="没有正在播放的歌曲" />
          )}
        </ScopedTheme>
        {/* 弹层不跟着封面变深浅，留在 ScopedTheme 外面 */}
        {queueOpen ? <QueueSheet onClose={() => setQueueOpen(false)} /> : null}
        {qualityOpen ? <QualitySheet onClose={() => setQualityOpen(false)} /> : null}
        {lyricStyleOpen ? (
          <LyricStyleSheet
            value={lyricStyle}
            onChange={changeLyricStyle}
            onClose={() => setLyricStyleOpen(false)}
          />
        ) : null}
        {addTo.sheets}
      </Screen>
    </Animated.View>
  );
}

/** 封面页 / 歌词页的翻页位置。0 是封面页，1 是歌词页；scrollX 给背景里的封面用，让它跟着封面页一起滑走 */
function usePagerScroll(pageWidth: number) {
  const [page, setPage] = useState(0);
  const scrollX = useSharedValue(0);
  const onPagerScroll = (e: { nativeEvent: { contentOffset: { x: number } } }) => {
    const x = e.nativeEvent.contentOffset.x;
    scrollX.value = x;
    setPage(x > pageWidth / 2 ? 1 : 0);
  };
  return { page, scrollX, onPagerScroll };
}

/** 顶部栏的图标。深色、浅色两个叠在一起，换颜色时一个淡出一个淡入，不会闪 */
function HeaderIcon({ icon, theme }: { icon: typeof ChevronDown; theme: "light" | "dark" }) {
  return (["light", "dark"] as const).map((name) => (
    <ScopedTheme key={name} theme={name}>
      <Animated.View
        className="absolute"
        style={{
          opacity: name === theme ? 1 : 0,
          transitionProperty: "opacity",
          transitionDuration: 250,
        }}
      >
        <Icon as={icon} className="size-5.5" />
      </Animated.View>
    </ScopedTheme>
  ));
}

/** 两个小圆点，当前页的拉长，颜色和顶部栏图标一样 */
function PageDots({ page }: { page: number }) {
  return (
    <View className="row gap-1.5">
      {[0, 1].map((i) => (
        <Animated.View
          key={i}
          className={cn(
            "h-1.5 rounded-full",
            i === page ? "w-4 bg-foreground" : "w-1.5 bg-foreground/40",
          )}
          style={{ transitionProperty: ["width", "backgroundColor"], transitionDuration: 250 }}
        />
      ))}
    </View>
  );
}

type TrackProps = { track: ContentEntity; className?: string };

/** 点歌名、歌手：在这首歌所属的音源里搜，直接看结果，返回时回到播放页 */
function useSearchFrom(track: ContentEntity) {
  const router = useRouter();
  return (query: string) => {
    const provider = findProvider(track.ref);
    addSearch(query);
    router.push({
      pathname: "/search",
      params: { query, provider: provider && providerKey(provider) },
    });
  };
}

/** 歌名，点一下搜这首歌 */
function TrackTitle({ track, numberOfLines, className }: TrackProps & { numberOfLines: number }) {
  const search = useSearchFrom(track);
  return (
    <Pressable
      role="button"
      aria-label={`搜索歌曲：${track.title}`}
      hitSlop={{ top: 12 }}
      className="active:opacity-55"
      onPress={() => search(track.title)}
    >
      <Text numberOfLines={numberOfLines} className={cn("font-bold text-foreground", className)}>
        {track.title}
      </Text>
    </Pressable>
  );
}

/** 歌手，点一下搜这位歌手；有多位时各点各的 */
function TrackArtists({ track, className }: TrackProps) {
  const search = useSearchFrom(track);
  const artists = track.metadata?.artists ?? [];
  return (
    // 上下内边距也能点，不用正好点在字上
    <Text numberOfLines={1} className={cn("pt-1 pb-3 text-muted-foreground", className)}>
      {artists.length
        ? artists.map((artist, i) => (
            <Fragment key={artist}>
              {i ? "、" : null}
              <Text role="link" onPress={() => search(artist)}>
                {artist}
              </Text>
            </Fragment>
          ))
        : track.subtitle}
    </Text>
  );
}

/** 爱心：点一下喜欢，放大再弹回并填满；再点一次取消 */
function LikeButton({ track, className }: TrackProps) {
  const liked = useIsLiked(track);
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      role="button"
      aria-label={liked ? "取消喜欢" : "喜欢"}
      className={cn("size-hit center active:opacity-55", className)}
      onPress={() => {
        if (!liked) {
          scale.set(
            withSequence(withTiming(1.3, { duration: 125 }), withTiming(1, { duration: 125 })),
          );
        }
        toggleLiked(track);
      }}
    >
      <Animated.View style={style}>
        <Icon as={Heart} solid={liked} className={cn(liked && "text-primary")} />
      </Animated.View>
    </Pressable>
  );
}

const modes = {
  list: { icon: Repeat, label: "列表循环" },
  one: { icon: Repeat1, label: "单曲循环" },
  shuffle: { icon: Shuffle, label: "随机播放" },
};

/** 点一下换一种播放模式 */
function ModeButton() {
  const { mode } = usePlayer();
  const { icon, label } = modes[mode];
  return (
    <Pressable
      role="button"
      aria-label={`播放模式：${label}`}
      className="size-hit center active:opacity-55"
      onPress={() => {
        const switched = modes[switchMode()];
        showToast({ text: switched.label, icon: switched.icon });
      }}
    >
      <Icon as={icon} className="size-5 text-muted-foreground" />
    </Pressable>
  );
}

function NoticeBar({ notice }: { notice: Notice }) {
  const router = useRouter();
  const actions = {
    retry: { title: "重试", onPress: retry },
    settings: {
      title: "去检查",
      // 没有具体插件时（如还没装插件），回到「我的」页
      onPress: () =>
        notice.pluginId
          ? router.navigate({ pathname: "/plugin", params: { id: notice.pluginId } })
          : router.navigate("/mine"),
    },
  };
  const action = notice.action && actions[notice.action];

  return (
    <View role="alert" className="row mx-8 mb-1 min-h-11 gap-2 rounded-control bg-muted px-3">
      <Icon as={CircleAlert} className="size-4.5 text-muted-foreground" />
      <Text className="flex-1 py-2 text-sub text-foreground">{notice.text}</Text>
      {action ? (
        <Pressable
          role="button"
          className="min-h-hit center px-1 active:opacity-55"
          onPress={action.onPress}
        >
          <Text className="text-sub font-semibold text-primary">{action.title}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Controls({ onOpenQueue }: { onOpenQueue: () => void }) {
  const { playing, loading } = usePlayer();
  const colors = useColors();

  return (
    <View className="between px-5 pt-4 pb-9">
      <ModeButton />
      <SkipButton icon={SkipBack} label="上一首" onPress={previous} />
      <Pressable
        role="button"
        aria-label={playing ? "暂停" : "播放"}
        aria-busy={loading}
        className="size-14 center rounded-full bg-primary active:opacity-55"
        onPress={toggle}
      >
        {loading && playing ? (
          <ActivityIndicator color={colors["primary-foreground"]} />
        ) : (
          <Icon as={playing ? Pause : Play} solid className="size-6 text-primary-foreground" />
        )}
      </Pressable>
      <SkipButton icon={SkipForward} label="下一首" onPress={next} />
      <Pressable
        role="button"
        aria-label="播放队列"
        className="size-hit center active:opacity-55"
        onPress={onOpenQueue}
      >
        <Icon as={ListMusic} className="size-5 text-muted-foreground" />
      </Pressable>
    </View>
  );
}

type SkipButtonProps = {
  icon: typeof SkipBack;
  label: string;
  onPress: () => void;
};

function SkipButton({ icon, label, onPress }: SkipButtonProps) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className="size-hit center active:opacity-55"
      onPress={onPress}
    >
      <Icon as={icon} solid className="size-6" />
    </Pressable>
  );
}
