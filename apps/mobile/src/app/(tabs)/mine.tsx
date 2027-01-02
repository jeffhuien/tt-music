import type { ContentEntity } from "@repo/core";
import { Link, useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import FileUp from "lucide-react-native/icons/file-up";
import LinkIcon from "lucide-react-native/icons/link";
import Play from "lucide-react-native/icons/play";
import Plus from "lucide-react-native/icons/plus";
import Puzzle from "lucide-react-native/icons/puzzle";
import Settings from "lucide-react-native/icons/settings";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { LikedCard } from "@/components/liked-card";
import { usePlaylistActions } from "@/components/playlist-actions";
import { PlaylistRow } from "@/components/playlist-row";
import { usePluginSheet } from "@/components/plugin-sheet";
import { Screen } from "@/components/screen";
import { Bars } from "@/components/track-row";
import { cn } from "@/lib/cn";
import { useLocalPlaylists } from "@/music/local-playlists";
import { usePlayHistory } from "@/music/play-history";
import { entityKey } from "@/music/use-pages";
import { playTrack, usePlayer } from "@/player/player";
import { usePlugins } from "@/plugins/plugins";

/** 只摆最近的这些，其余点「全部」看 */
const MAX_RECENT = 10;
const MAX_PLAYLISTS = 5;

/** 我的：我喜欢、最近播放、最近加的歌单；插件和设置收在右上角 */
export default function MineScreen() {
  const router = useRouter();
  const { plugins, errors, restoring } = usePlugins();
  const recent = usePlayHistory().slice(0, MAX_RECENT);
  const playlists = useLocalPlaylists().slice(0, MAX_PLAYLISTS);
  const { track } = usePlayer();
  const plugin = usePluginSheet();
  const actions = usePlaylistActions();
  const failed = plugins.filter(({ id, enabled }) => enabled && errors[id]);

  return (
    <Screen className="pt-safe">
      <View className="between min-h-14 pr-2 pl-gutter">
        <Text accessibilityRole="header" className="text-title text-foreground">
          我的
        </Text>
        <View className="row">
          <Pressable
            role="button"
            aria-label={failed.length > 0 ? "插件，有加载失败的" : "插件"}
            className="size-hit center active:opacity-55"
            onPress={plugin.open}
          >
            <Icon as={Puzzle} />
            {failed.length > 0 ? (
              <View className="absolute top-2.5 right-2.5 size-2 rounded-full bg-destructive" />
            ) : null}
          </Pressable>
          <Link asChild href="/settings">
            <Pressable
              role="button"
              aria-label="设置"
              className="size-hit center active:opacity-55"
            >
              <Icon as={Settings} />
            </Pressable>
          </Link>
        </View>
      </View>

      <ScrollView contentContainerClassName="pb-6">
        {failed.length > 0 ? (
          <Pressable
            role="button"
            className="row mx-gutter mb-2 min-h-hit gap-2 rounded-control bg-destructive/10 pr-2 pl-3.5 active:opacity-55"
            onPress={plugin.open}
          >
            <Icon as={CircleAlert} className="size-5 text-destructive" />
            <Text numberOfLines={1} className="flex-1 text-[15px] text-destructive">
              {failed.length === 1 ? failed[0].name : `${failed.length} 个插件`}加载失败
            </Text>
            <View className="row">
              <Text className="text-[15px] font-semibold text-destructive">看原因</Text>
              <Icon as={ChevronRight} className="size-5 text-destructive" />
            </View>
          </Pressable>
        ) : null}

        {/* 刚装好 App：先引导安装插件 */}
        {plugins.length === 0 && !restoring ? (
          <View className="mx-gutter mt-1 mb-3 rounded-sheet bg-muted p-4">
            <Text accessibilityRole="header" className="text-heading text-foreground">
              先装一个插件
            </Text>
            <Text className="text-[15px] leading-[23px] text-muted-foreground">
              搜歌、歌单和播放都由插件提供。
            </Text>
            <View className="row mt-3 gap-3">
              <Button
                primary
                icon={FileUp}
                title="选择文件"
                className="flex-1 px-2"
                onPress={plugin.installFromFile}
              />
              <Button
                icon={LinkIcon}
                title="粘贴链接"
                className="flex-1 px-2"
                onPress={plugin.inputLink}
              />
            </View>
          </View>
        ) : null}

        <LikedCard />

        <Section title="最近播放">
          {recent.length > 0 ? (
            <AllButton label="全部播放历史" onPress={() => router.push("/history")} />
          ) : null}
        </Section>
        {recent.length > 0 ? (
          <Animated.FlatList
            horizontal
            data={recent}
            keyExtractor={(item) => entityKey(item.track)}
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-3 px-gutter"
            // 播放后这首歌移到最前，其他的平滑让开
            itemLayoutAnimation={LinearTransition}
            renderItem={({ item }) => (
              <RecentTile
                track={item.track}
                current={track !== undefined && entityKey(track) === entityKey(item.track)}
              />
            )}
          />
        ) : (
          <EmptyText>听过的歌会出现在这里。</EmptyText>
        )}

        <Section title="我的歌单">
          {playlists.length > 0 ? (
            <AllButton label="全部歌单" onPress={() => router.navigate("/playlists")} />
          ) : null}
          <Pressable
            role="button"
            aria-label="新建或导入歌单"
            className="size-hit center active:opacity-55"
            onPress={actions.add}
          >
            <Icon as={Plus} />
          </Pressable>
        </Section>
        {playlists.map((playlist) => (
          // 新建、删除后，其他歌单平滑移动
          <Animated.View key={playlist.id} layout={LinearTransition}>
            <PlaylistRow brief playlist={playlist} onMore={() => actions.more(playlist)} />
          </Animated.View>
        ))}
        {playlists.length === 0 ? <EmptyText>还没有歌单，点右边的「＋」新建。</EmptyText> : null}
      </ScrollView>
      {plugin.sheets}
      {actions.sheets}
    </Screen>
  );
}

/** 分区标题，右边放按钮 */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="between min-h-hit pr-2 pl-gutter">
      <Text accessibilityRole="header" className="text-heading text-foreground">
        {title}
      </Text>
      <View className="row">{children}</View>
    </View>
  );
}

function AllButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className="row min-h-hit gap-0.5 px-3 active:opacity-55"
      onPress={onPress}
    >
      <Text className="text-[15px] font-medium text-muted-foreground">全部</Text>
      <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
    </Pressable>
  );
}

function EmptyText({ children }: { children: string }) {
  return <Text className="px-gutter pb-2 text-sub text-muted-foreground">{children}</Text>;
}

/** 最近播放的一首歌，点了直接播放 */
function RecentTile({ track, current }: { track: ContentEntity; current: boolean }) {
  const { title, subtitle, metadata } = track;
  return (
    <Pressable
      role="button"
      aria-label={current ? `${title}，正在播放` : `播放 ${title}`}
      className="w-26 active:opacity-55"
      onPress={() => playTrack(track)}
    >
      <View>
        <Cover url={metadata?.artworkUrl} />
        {current ? (
          <View className="fill center rounded-cover bg-scrim">
            <View className="scale-175">
              <Bars />
            </View>
          </View>
        ) : (
          <View className="absolute right-1.5 bottom-1.5 size-6 center rounded-full bg-scrim">
            <Icon as={Play} solid className="size-2.75 text-white" />
          </View>
        )}
      </View>
      <Text
        numberOfLines={1}
        className={cn(
          "mt-1.5 text-[14px] leading-5",
          current ? "font-bold text-primary" : "text-foreground",
        )}
      >
        {title}
      </Text>
      <Text numberOfLines={1} className="text-label text-muted-foreground">
        {metadata?.artists.join("、") || subtitle}
      </Text>
    </Pressable>
  );
}
