import Constants from "expo-constants";
import Check from "lucide-react-native/icons/check";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { AccentPicker } from "@/components/accent-picker";
import { Button } from "@/components/button";
import { ChangelogSheet } from "@/components/changelog-sheet";
import { Icon } from "@/components/icon";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Sheet, SheetCancel } from "@/components/sheet";
import { showToast } from "@/components/toast";
import { formatSize } from "@/lib/format-size";
import { cacheSize } from "@/player/audio-cache";
import { clearAudioCache, setQuality, usePlayer } from "@/player/player";
import { qualityLabel } from "@/player/quality";
import { checkUpdate, promptUpdate, updateSupported, useAppUpdate } from "@/update/app-update";

/** 默认音质可选的档位。歌曲没有这一档时，播放会自动用更低的 */
const QUALITIES = [
  { value: "128k", sub: "128k" },
  { value: "320k", sub: "320k" },
  { value: "flac", sub: "flac" },
  { value: "hires", sub: "24bit" },
];

const VERSION = Constants.expoConfig?.version ?? "未知";

export default function SettingsScreen() {
  const { wanted } = usePlayer();

  return (
    <Screen className="pt-safe">
      <NavBar title="设置" />
      <ScrollView contentContainerClassName="pb-6">
        <Group title="主题色" />
        <AccentPicker />

        <Group title="默认音质" />
        <View role="radiogroup" aria-label="默认音质">
          {QUALITIES.map(({ value, sub }) => (
            <Pressable
              key={value}
              role="radio"
              aria-checked={value === wanted}
              className="row min-h-14 gap-3 px-gutter py-2 active:opacity-55"
              onPress={() => setQuality(value)}
            >
              <Text className="flex-1 text-body text-foreground">
                {qualityLabel(value)} <Text className="text-sub text-muted-foreground">{sub}</Text>
              </Text>
              {value === wanted ? <Icon as={Check} className="text-primary" /> : null}
            </Pressable>
          ))}
        </View>
        <Text className="px-gutter pt-1 text-sub text-muted-foreground">
          {QUALITIES.some(({ value }) => value === wanted)
            ? null
            : `当前是在播放页选的${qualityLabel(wanted)}。`}
          歌曲没有这一档时，自动使用更低的音质。
        </Text>

        <Group title="缓存" />
        <CacheRow />

        <Group title="关于" />
        {updateSupported ? <VersionRow /> : <InfoRow label="版本" value={VERSION} />}
        <ChangelogRow />
        <InfoRow label="插件规范" value="澜音 v3" />
      </ScrollView>
    </Screen>
  );
}

function Group({ title }: { title: string }) {
  return (
    <Text
      accessibilityRole="header"
      className="px-gutter pt-5 pb-1 text-[15px] leading-6 font-semibold text-foreground"
    >
      {title}
    </Text>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="row min-h-13 gap-3 px-gutter">
      <Text className="flex-1 text-body text-foreground">{label}</Text>
      <Text className="text-body text-muted-foreground">{value}</Text>
    </View>
  );
}

/** 当前版本，点一下检查更新 */
function VersionRow() {
  const { available } = useAppUpdate();
  const [checking, setChecking] = useState(false);

  async function check() {
    setChecking(true);
    try {
      if (await checkUpdate()) promptUpdate();
      else showToast({ text: "已是最新版本" });
    } catch (error) {
      showToast({ text: `检查更新失败：${(error as Error).message}` });
    } finally {
      setChecking(false);
    }
  }

  return (
    <Pressable
      role="button"
      aria-label="检查更新"
      disabled={checking}
      className="row min-h-14 gap-3 px-gutter py-2 active:opacity-55"
      onPress={check}
    >
      <View className="flex-1">
        <Text className="text-body text-foreground">版本</Text>
        <Text className={available ? "text-sub text-primary" : "text-sub text-muted-foreground"}>
          {checking ? "正在检查…" : available ? `有新版本 ${available.version}` : "点按检查更新"}
        </Text>
      </View>
      <Text className="text-body text-muted-foreground">{VERSION}</Text>
    </Pressable>
  );
}

/** 点开看当前版本的更新日志 */
function ChangelogRow() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        role="button"
        className="row min-h-13 gap-3 px-gutter active:opacity-55"
        onPress={() => setOpen(true)}
      >
        <Text className="flex-1 text-body text-foreground">更新日志</Text>
        <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
      </Pressable>
      {open ? <ChangelogSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** 缓存占用，以及清空入口 */
function CacheRow() {
  const [size, setSize] = useState<number>();
  const [confirming, setConfirming] = useState(false);

  const refresh = useCallback(
    () =>
      cacheSize().then(setSize, (error: unknown) => {
        console.warn("读取缓存大小失败", error);
        setSize(undefined);
      }),
    [],
  );
  useEffect(() => void refresh(), [refresh]);

  async function clear() {
    setConfirming(false);
    try {
      await clearAudioCache();
    } catch (error) {
      console.warn("清空缓存失败", error);
    }
    await refresh();
  }

  return (
    <>
      <Pressable
        role="button"
        aria-label="清空缓存"
        disabled={!size}
        className="row min-h-14 gap-3 px-gutter py-2 active:opacity-55"
        onPress={() => setConfirming(true)}
      >
        <View className="flex-1">
          <Text className="text-body text-foreground">清空缓存</Text>
          <Text className="text-sub text-muted-foreground">
            听过的歌保存在本机，再听不用重新下载
          </Text>
        </View>
        <Text className="text-body text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {size === undefined ? "—" : formatSize(size)}
        </Text>
      </Pressable>
      {confirming ? (
        <Sheet title="清空缓存？" onClose={() => setConfirming(false)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            {`将删除已缓存的歌曲${size === undefined ? "" : `（${formatSize(size)}）`}，正在播放的这首不受影响。再次播放时会重新下载。`}
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <SheetCancel />
            <Button danger title="清空" className="flex-1" onPress={clear} />
          </View>
        </Sheet>
      ) : null}
    </>
  );
}
