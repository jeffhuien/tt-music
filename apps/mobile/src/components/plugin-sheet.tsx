import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import FileUp from "lucide-react-native/icons/file-up";
import Link from "lucide-react-native/icons/link";
import Plus from "lucide-react-native/icons/plus";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, type TextInputInstance, View } from "react-native";

import { cn } from "@/lib/cn";
import { downloadPlugin } from "@/plugins/download-plugin";
import { pickPluginFile } from "@/plugins/pick-plugin-file";
import {
  type InstalledPlugin,
  installPlugin,
  setPluginEnabled,
  usePlugins,
} from "@/plugins/plugins";

import { Button } from "./button";
import { Icon } from "./icon";
import { OptionRow } from "./option-row";
import { Sheet } from "./sheet";
import { Switch } from "./switch";

type Step = "plugins" | "install" | "link";

/**
 * 插件弹层：已安装的插件 → 选安装方式 → 粘贴链接。安装的进度和失败原因都显示在第一步。
 * 返回打开各步的函数，和要渲染的弹层 sheets
 */
export function usePluginSheet() {
  const router = useRouter();
  const { plugins, errors, restoring } = usePlugins();
  const [step, setStep] = useState<Step>();
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState<string>();

  function close() {
    setStep(undefined);
    setError(undefined);
  }

  function fail(reason: unknown) {
    setStep("plugins");
    setError(`安装失败：${(reason as Error).message}`);
  }

  /** 取到插件内容后安装 */
  async function install(getSource: () => Promise<string>) {
    setStep("plugins");
    setError(undefined);
    setInstalling(true);
    // 安装会占用两三秒，先让“正在安装”显示出来
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await installPlugin(await getSource());
    } catch (reason) {
      fail(reason);
    } finally {
      setInstalling(false);
    }
  }

  async function installFromFile() {
    try {
      const source = await pickPluginFile();
      if (source !== undefined) await install(async () => source);
    } catch (reason) {
      fail(reason);
    }
  }

  // 三步共用一个 Sheet，切换时不会闪
  const sheets = step ? (
    <Sheet title={step === "plugins" ? "插件" : "安装插件"} onClose={close}>
      {step === "plugins" ? (
        <>
          <ScrollView>
            {plugins.map((plugin) => (
              <PluginItem
                key={plugin.id}
                plugin={plugin}
                error={errors[plugin.id]}
                onOpen={() => {
                  close();
                  router.push({ pathname: "/plugin", params: { id: plugin.id } });
                }}
              />
            ))}
            {plugins.length === 0 && !restoring ? (
              <Text className="px-gutter text-[15px] leading-[23px] text-muted-foreground">
                还没有插件。搜索、歌单和播放都由插件提供。
              </Text>
            ) : null}
          </ScrollView>
          {error ? (
            <View role="alert" className="flex-row gap-2 px-gutter pt-2">
              <Icon as={CircleAlert} className="size-5 text-destructive" />
              <Text className="flex-1 text-sub text-destructive">{error}</Text>
            </View>
          ) : null}
          <View className="px-gutter pt-3 pb-4">
            <Button
              icon={installing ? undefined : Plus}
              title={installing ? "正在安装…" : "安装插件"}
              disabled={installing}
              className={cn(installing && "opacity-55")}
              onPress={() => setStep("install")}
            />
          </View>
        </>
      ) : step === "install" ? (
        <View className="pb-2">
          <OptionRow
            icon={FileUp}
            title="从本地文件"
            sub="选择 .js 插件文件"
            onPress={installFromFile}
          />
          <OptionRow
            icon={Link}
            title="从链接"
            sub="输入插件 .js 文件的链接"
            onPress={() => setStep("link")}
          />
        </View>
      ) : (
        <LinkForm onInstall={(url) => install(() => downloadPlugin(url))} />
      )}
    </Sheet>
  ) : null;

  return {
    open: () => setStep("plugins"),
    installFromFile,
    inputLink: () => setStep("link"),
    sheets,
  };
}

type PluginItemProps = { plugin: InstalledPlugin; error?: string; onOpen: () => void };

/** 上面一行进详情，下面一行是开关，两种操作分开 */
function PluginItem({ plugin, error, onOpen }: PluginItemProps) {
  const { id, name, version, providerCount, enabled } = plugin;
  const failed = enabled && error;

  return (
    <View>
      <Pressable
        role="button"
        className="row min-h-16 gap-3 px-gutter py-2 active:opacity-55"
        onPress={onOpen}
      >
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
        <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
      </Pressable>
      <View className="between pr-gutter pl-20">
        <Text className="text-[15px] text-foreground">启用</Text>
        <Switch
          checked={enabled}
          aria-label={`启用 ${name}`}
          onChange={(next) => void setPluginEnabled(id, next)}
        />
      </View>
    </View>
  );
}

function LinkForm({ onInstall }: { onInstall: (url: string) => void }) {
  const [url, setUrl] = useState("");
  const [focused, setFocused] = useState(false);
  const empty = url.trim() === "";
  const input = useRef<TextInputInstance>(null);

  // 出现后直接弹出键盘
  useEffect(() => {
    input.current?.focus();
  }, []);

  return (
    <View className="px-gutter pt-2 pb-4">
      <TextInput
        ref={input}
        aria-label="插件链接"
        placeholder="粘贴插件 .js 文件的链接"
        placeholderTextColorClassName="accent-muted-foreground"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        className={cn(
          "min-h-hit rounded-control border px-3 py-2.5 text-body text-foreground outline-none",
          focused ? "border-foreground" : "border-input",
        )}
        value={url}
        onChangeText={setUrl}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={() => !empty && onInstall(url)}
      />
      <Button
        primary
        title="安装"
        disabled={empty}
        className={cn("mt-4", empty && "opacity-55")}
        onPress={() => onInstall(url)}
      />
    </View>
  );
}
