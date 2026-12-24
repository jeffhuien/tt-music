import type { PluginManifest } from "@repo/core";
import { readConfig } from "@repo/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import Check from "lucide-react-native/icons/check";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { Switch } from "@/components/switch";
import { Toast, useToast } from "@/components/toast";
import { cn } from "@/lib/cn";
import { host } from "@/plugins/host";
import {
  type InstalledPlugin,
  removePlugin,
  savePluginConfig,
  setPluginEnabled,
  usePlugins,
} from "@/plugins/plugins";

/** 插件详情：音源、权限、配置，以及移除。从「我的」页或播放页的卡密提示进入 */
export default function PluginScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { plugins, errors, restoring } = usePlugins();
  const plugin = plugins.find((p) => p.id === id);

  if (!plugin) {
    return (
      <Screen className="pt-safe">
        <NavBar title="插件" />
        {restoring ? null : <Blank title="找不到这个插件" text="它可能已经被移除。" />}
      </Screen>
    );
  }
  return <PluginDetail plugin={plugin} error={errors[plugin.id]} />;
}

function PluginDetail({ plugin, error }: { plugin: InstalledPlugin; error?: string }) {
  const { id, name, version, enabled, manifest } = plugin;
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
  const { toast, showToast } = useToast();
  const providers = manifest?.provides?.providers ?? [];

  function remove() {
    // 先离开页面，免得插件消失的一瞬间显示“找不到”
    if (router.canGoBack()) router.back();
    else router.replace("/mine");
    void removePlugin(id);
  }

  return (
    <Screen className="pt-safe">
      <NavBar title="插件" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-6">
        <View className="row min-h-16 gap-3 px-gutter py-2">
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
            <Text numberOfLines={1} className="text-body font-semibold text-foreground">
              {name}
            </Text>
            <Text className="text-sub text-muted-foreground">版本 {version}</Text>
          </View>
          <Switch
            checked={enabled}
            aria-label={`启用 ${name}`}
            onChange={(next) => void setPluginEnabled(id, next)}
          />
        </View>
        {enabled && error ? (
          <Text role="alert" className="px-gutter pb-1 text-sub text-destructive">
            {error}
          </Text>
        ) : null}

        {manifest ? (
          <>
            <ConfigForm id={id} manifest={manifest} showToast={showToast} />
            <Group title="音源" />
            <Text className="px-gutter text-[15px] leading-6 text-muted-foreground">
              {providers.length > 0 ? providers.map((p) => p.name).join("、") : "没有提供音源"}
            </Text>
            <Group title="权限" />
            {manifest.uses?.permissions?.map(({ key, name: permission, optional }) => (
              <View key={key} className="min-h-14 justify-center px-gutter py-1">
                <Text className="text-body text-foreground">
                  {permission}
                  {optional ? "（可选）" : ""}
                </Text>
                <Text className="text-sub text-muted-foreground">{key}</Text>
              </View>
            )) ?? <Text className="px-gutter text-[15px] text-muted-foreground">没有声明权限</Text>}
          </>
        ) : (
          // 旧版本安装的插件，加载成功一次后才有这些信息
          <Text className="px-gutter pt-4 text-sub text-muted-foreground">
            启用插件后，这里会显示它的配置、音源和权限。
          </Text>
        )}

        <View className="px-gutter pt-6">
          <Button danger title="移除插件" onPress={() => setRemoving(true)} />
        </View>
      </ScrollView>

      {removing ? (
        <Sheet title={`移除${name}？`} onClose={() => setRemoving(false)}>
          <Text className="px-gutter pb-4 text-[15px] leading-[23px] text-muted-foreground">
            {`它提供的 ${providers.length} 个音源会不可用，配置也会一并清除。本地歌单会保留。`}
          </Text>
          <View className="row gap-3 px-gutter pb-4">
            <Button title="取消" className="flex-1" onPress={() => setRemoving(false)} />
            <Button danger title="移除" className="flex-1" onPress={remove} />
          </View>
        </Sheet>
      ) : null}
      <Toast toast={toast} />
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

/** 卡密、密钥这类字段默认不显示明文 */
const SENSITIVE = /key|token|secret|pass|pwd/i;

type Values = Record<string, string | boolean>;

/** 配置表单。字段就是 manifest.config 里的项，字符串、数字用输入框，布尔用开关 */
function ConfigForm({
  id,
  manifest,
  showToast,
}: {
  id: string;
  manifest: PluginManifest;
  showToast: ReturnType<typeof useToast>["showToast"];
}) {
  // 只显示 manifest 声明过、且是简单类型的项
  const [initial, setInitial] = useState<Values>(() => {
    const config = readConfig(manifest, host.storage);
    return Object.fromEntries(
      Object.keys(manifest.config ?? {}).flatMap((key): [string, string | boolean][] => {
        const value = config[key];
        if (typeof value === "boolean") return [[key, value]];
        return typeof value === "string" || typeof value === "number" ? [[key, String(value)]] : [];
      }),
    );
  });
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const keys = Object.keys(initial);
  const dirty = keys.some((key) => values[key] !== initial[key]);

  if (keys.length === 0) return null;

  async function save() {
    // 保存的是完整配置：先取当前的，再换上改过的
    const config = readConfig(manifest, host.storage);
    for (const key of keys) {
      const value = values[key]!;
      if (typeof config[key] === "number") {
        const number = Number(value);
        if (value === "" || Number.isNaN(number)) return setError(`${key} 需要是数字`);
        config[key] = number;
      } else {
        config[key] = typeof value === "string" ? value.trim() : value;
      }
    }
    setError(undefined);
    setSaving(true);
    try {
      await savePluginConfig(id, config);
      setInitial(values);
      showToast({ text: "已保存", icon: Check });
    } finally {
      setSaving(false);
    }
  }

  return (
    <View>
      <Group title="配置" />
      {keys.map((key) => {
        const value = values[key]!;
        return typeof value === "boolean" ? (
          <View key={key} className="row min-h-14 px-gutter">
            <Text className="flex-1 text-body text-foreground">{key}</Text>
            <Switch
              checked={value}
              aria-label={key}
              onChange={(next) => setValues({ ...values, [key]: next })}
            />
          </View>
        ) : (
          <ConfigInput
            key={key}
            label={key}
            sensitive={SENSITIVE.test(key)}
            numeric={typeof manifest.config?.[key] === "number"}
            value={value}
            onChange={(text) => setValues({ ...values, [key]: text })}
          />
        );
      })}
      {error ? (
        <Text role="alert" className="px-gutter pt-2 text-sub text-destructive">
          {error}
        </Text>
      ) : null}
      <View className="px-gutter pt-4">
        <Button
          primary
          title={saving ? "保存中…" : "保存配置"}
          disabled={!dirty || saving}
          className={!dirty || saving ? "opacity-55" : undefined}
          onPress={save}
        />
      </View>
    </View>
  );
}

type ConfigInputProps = {
  label: string;
  sensitive: boolean;
  numeric: boolean;
  value: string;
  onChange: (text: string) => void;
};

function ConfigInput({ label, sensitive, numeric, value, onChange }: ConfigInputProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View className="px-gutter pt-2 pb-1">
      <Text className="mb-1.5 text-sub text-muted-foreground">{label}</Text>
      <View
        className={cn(
          "row h-11 rounded-control border bg-muted pl-3",
          focused ? "border-foreground" : "border-input",
        )}
      >
        <TextInput
          aria-label={label}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={numeric ? "numeric" : "default"}
          secureTextEntry={sensitive && !revealed}
          className="h-full flex-1 py-0 text-[16px] text-foreground outline-none"
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {sensitive ? (
          <Pressable
            role="button"
            aria-label={revealed ? "隐藏" : "显示"}
            className="h-full w-11 center active:opacity-55"
            onPress={() => setRevealed(!revealed)}
          >
            <Icon as={revealed ? EyeOff : Eye} className="size-5 text-muted-foreground" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
