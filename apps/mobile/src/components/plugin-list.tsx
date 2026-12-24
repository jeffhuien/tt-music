import { Link } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { downloadPlugin } from "@/plugins/download-plugin";
import { pickPluginFile } from "@/plugins/pick-plugin-file";
import {
  type InstalledPlugin,
  installPlugin,
  setPluginEnabled,
  usePlugins,
} from "@/plugins/plugins";

import { Icon } from "./icon";
import { InstallPluginSheet } from "./install-plugin-sheet";
import { Switch } from "./switch";

/** 已安装的插件，以及安装入口 */
export function PluginList() {
  const { plugins, errors, restoring } = usePlugins();
  const [installing, setInstalling] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string>();

  /** 取到插件内容后安装。期间显示“正在安装”，失败时显示原因 */
  async function install(getSource: () => Promise<string>) {
    setChoosing(false);
    setError(undefined);
    setInstalling(true);
    // 安装会占用两三秒，先让“正在安装”显示出来
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await installPlugin(await getSource());
    } catch (reason) {
      setError(`安装失败：${(reason as Error).message}`);
    } finally {
      setInstalling(false);
    }
  }

  async function installFromFile() {
    setChoosing(false);
    setError(undefined);
    try {
      const source = await pickPluginFile();
      if (source !== undefined) await install(async () => source);
    } catch (reason) {
      setError(`安装失败：${(reason as Error).message}`);
    }
  }

  return (
    <View>
      <Text
        accessibilityRole="header"
        className="px-gutter pt-2 pb-1 text-[15px] leading-6 font-semibold text-foreground"
      >
        插件
      </Text>

      {plugins.map((plugin) => (
        <PluginRow key={plugin.id} plugin={plugin} error={errors[plugin.id]} />
      ))}
      {plugins.length === 0 && !restoring ? (
        <Text className="px-gutter pb-2 text-sub text-muted-foreground">
          还没有插件。搜索、歌单和播放都由插件提供。
        </Text>
      ) : null}

      <Pressable
        role="button"
        disabled={installing}
        className="row min-h-16 gap-3 px-gutter py-2 active:opacity-55"
        onPress={() => setChoosing(true)}
      >
        <View className="size-hit center rounded-control bg-muted">
          <Icon as={Plus} />
        </View>
        <View className="flex-1">
          <Text className="text-body text-foreground">{installing ? "正在安装…" : "安装插件"}</Text>
          <Text className="text-sub text-muted-foreground">从本地文件或链接导入插件</Text>
        </View>
      </Pressable>

      {choosing ? (
        <InstallPluginSheet
          onClose={() => setChoosing(false)}
          onPickFile={installFromFile}
          onInstallFromUrl={(url) => install(() => downloadPlugin(url))}
        />
      ) : null}

      {error ? (
        <View role="alert" className="mx-gutter mt-1 flex-row gap-2">
          <Icon as={CircleAlert} className="size-5 text-destructive" />
          <Text className="flex-1 text-sub leading-5 text-destructive">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

function PluginRow({ plugin, error }: { plugin: InstalledPlugin; error?: string }) {
  const { id, name, version, providerCount, enabled } = plugin;
  const failed = enabled && error;

  return (
    <View className="row min-h-16 px-gutter">
      {/* 点名称进入详情，开关单独响应 */}
      <Link asChild href={{ pathname: "/plugin", params: { id } }}>
        <Pressable role="link" className="row min-h-16 flex-1 gap-3 py-2 active:opacity-55">
          <View
            className={cn("size-hit center rounded-control", enabled ? "bg-primary" : "bg-muted")}
          >
            <Text
              className={cn(
                "text-heading",
                enabled ? "text-primary-foreground" : "text-muted-foreground",
              )}
              aria-hidden
            >
              {[...name][0]}
            </Text>
          </View>
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className={cn("text-body", enabled ? "text-foreground" : "text-muted-foreground")}
            >
              {name}
            </Text>
            <Text
              numberOfLines={failed ? 3 : 1}
              className={cn("text-sub", failed ? "text-destructive" : "text-muted-foreground")}
            >
              {failed || `${version} · ${enabled ? `${providerCount} 个音源` : "已停用"}`}
            </Text>
          </View>
        </Pressable>
      </Link>
      <Switch
        checked={enabled}
        aria-label={`启用 ${name}`}
        onChange={(next) => void setPluginEnabled(id, next)}
      />
    </View>
  );
}
