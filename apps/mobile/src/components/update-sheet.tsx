import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { formatSize } from "@/lib/format-size";
import { downloadApk, installApk } from "@/update/apk";
import {
  apkUrl,
  type AppUpdate,
  autoCheckUpdate,
  dismissUpdate,
  useAppUpdate,
} from "@/update/app-update";

import { Button } from "./button";
import { Sheet, SheetCancel } from "./sheet";

/** 等启动动画和首页先出来，再检查更新 */
const START_DELAY = 3000;

/** 放在根布局：启动后检查更新，有新版时弹出。设置页也通过它显示更新弹层 */
export function UpdatePrompt() {
  const { available, prompting } = useAppUpdate();

  useEffect(() => {
    const timer = setTimeout(autoCheckUpdate, START_DELAY);
    return () => clearTimeout(timer);
  }, []);

  return available && prompting ? (
    <UpdateSheet key={available.versionCode} update={available} />
  ) : null;
}

/** 更新说明 → 下载进度 → 安装，都在同一个 Sheet 里切换。关闭弹层会取消下载 */
function UpdateSheet({ update }: { update: AppUpdate }) {
  // 有值表示正在下载
  const [progress, setProgress] = useState<number>();
  const [apk, setApk] = useState<string>();
  const [error, setError] = useState<string>();
  const controller = useRef<AbortController>(undefined);

  useEffect(() => () => controller.current?.abort(), []);

  async function install(uri: string) {
    try {
      await installApk(uri);
    } catch (cause) {
      console.warn("打开安装界面失败", cause);
      setError("无法打开安装界面，请重试");
    }
  }

  async function start() {
    const { signal } = (controller.current = new AbortController());
    setError(undefined);
    setProgress(0);
    try {
      const uri = await downloadApk(apkUrl(update), update, setProgress, signal);
      if (signal.aborted) return;
      setApk(uri);
      await install(uri);
    } catch (cause) {
      if (!signal.aborted) setError((cause as Error).message);
    } finally {
      if (!signal.aborted) setProgress(undefined);
    }
  }

  const downloading = progress !== undefined && !apk;
  const percent = Math.floor((progress ?? 0) * 100);

  return (
    <Sheet
      title={downloading ? "正在下载" : apk ? "下载完成" : `发现新版本 ${update.version}`}
      onClose={dismissUpdate}
    >
      {downloading ? (
        <View
          role="progressbar"
          aria-label="下载进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="gap-2 px-gutter pt-1 pb-4"
        >
          <View className="h-1 overflow-hidden rounded-full bg-track">
            <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </View>
          <Text
            className="text-sub text-muted-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {`${percent}%，共 ${formatSize(update.size)}`}
          </Text>
        </View>
      ) : (
        <ScrollView className="shrink grow-0" contentContainerClassName="gap-1 px-gutter pb-4">
          {apk ? (
            <Text className="text-[15px] leading-[23px] text-muted-foreground">
              点「安装」打开系统安装界面。第一次更新时，需要允许本应用安装未知应用。
            </Text>
          ) : (
            <>
              {update.notes.map((note) => (
                <Text key={note} className="text-[15px] leading-[23px] text-foreground">
                  {note}
                </Text>
              ))}
              <Text className="text-sub text-muted-foreground">
                {`安装包 ${formatSize(update.size)}，更新后歌单和设置都会保留。`}
              </Text>
            </>
          )}
          {error ? (
            <Text accessibilityLiveRegion="polite" className="text-sub text-destructive">
              {error}
            </Text>
          ) : null}
        </ScrollView>
      )}
      <View className="row gap-3 px-gutter pb-4">
        <SheetCancel />
        {downloading ? null : apk ? (
          <Button primary title="安装" className="flex-1" onPress={() => install(apk)} />
        ) : (
          <Button primary title={error ? "重试" : "更新"} className="flex-1" onPress={start} />
        )}
      </View>
    </Sheet>
  );
}
