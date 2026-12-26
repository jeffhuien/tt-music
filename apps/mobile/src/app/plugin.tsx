import { useLocalSearchParams } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { Icon } from "@/components/icon";
import { NavBar } from "@/components/nav-bar";
import { PluginLogSheet } from "@/components/plugin-log-sheet";
import { Screen } from "@/components/screen";
import { cn } from "@/lib/cn";
import { usePluginLog } from "@/plugins/plugin-log";
import { type InstalledPlugin, usePlugins } from "@/plugins/plugins";

/** 插件详情（只读）：音源、权限和运行日志。插件只能导入，这里不能改配置或移除 */
export default function PluginScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { plugins, errors, restoring } = usePlugins();
  const plugin = plugins.find((p) => p.id === id);

  if (!plugin) {
    return (
      <Screen className="pt-safe">
        <NavBar title="插件" />
        {restoring ? null : <Blank title="找不到这个插件" />}
      </Screen>
    );
  }
  return <PluginDetail plugin={plugin} error={errors[plugin.id]} />;
}

function PluginDetail({ plugin, error }: { plugin: InstalledPlugin; error?: string }) {
  const { id, name, version, enabled, manifest } = plugin;
  const [logOpen, setLogOpen] = useState(false);
  const log = usePluginLog(id);
  const failures = log.filter((entry) => !entry.ok).length;
  const providers = manifest?.provides?.providers ?? [];
  const importers = manifest?.provides?.importers ?? [];
  const permissions = manifest?.uses?.permissions ?? [];

  return (
    <Screen className="pt-safe">
      <NavBar title="插件" />
      <ScrollView contentContainerClassName="pb-6">
        <View className="row gap-3.5 px-gutter pt-2 pb-1">
          <View className={cn("size-14 center rounded-2xl", enabled ? "bg-primary" : "bg-muted")}>
            <Text
              className={cn(
                "text-title",
                enabled ? "text-primary-foreground" : "text-muted-foreground",
              )}
              aria-hidden
            >
              {[...name][0]}
            </Text>
          </View>
          <View className="flex-1">
            <Text numberOfLines={1} className="text-heading text-foreground">
              {name}
            </Text>
            <Text numberOfLines={1} className="text-sub text-muted-foreground">
              版本 {version}
              {manifest?.author ? ` · 作者 ${manifest.author}` : ""}
            </Text>
            <View className="row gap-1.5">
              <View
                className={cn("size-[7px] rounded-full", enabled ? "bg-primary" : "bg-input")}
              />
              <Text className="text-label text-muted-foreground">
                {enabled ? "已启用" : "已停用"}
              </Text>
            </View>
          </View>
        </View>
        {enabled && error ? (
          <Text role="alert" className="px-gutter pt-1 text-sub text-destructive">
            {error}
          </Text>
        ) : null}

        {manifest ? (
          <>
            {manifest.description ? (
              <Text className="px-gutter pt-2 text-[15px] leading-[23px] text-muted-foreground">
                {manifest.description}
              </Text>
            ) : null}
            <Group title="音源" count={providers.length} />
            <Chips items={providers.map((p) => p.name)} empty="没有提供音源" />
            {importers.length > 0 ? (
              <>
                <Group title="导入来源" count={importers.length} />
                <Chips items={importers.map((i) => i.title)} />
              </>
            ) : null}
            <Group title="权限" count={permissions.length} />
            {permissions.map(({ key, name: permission, optional }) => (
              <View key={key} className="min-h-13 justify-center px-gutter py-1.5">
                <Text className="text-body text-foreground">
                  {permission}
                  {optional ? "（可选）" : ""}
                </Text>
                <Text className="text-sub text-muted-foreground">{key}</Text>
              </View>
            ))}
            {permissions.length === 0 ? (
              <Text className="px-gutter text-[15px] leading-6 text-muted-foreground">
                没有声明权限
              </Text>
            ) : null}
          </>
        ) : (
          // 旧版本安装的插件，加载成功一次后才有这些信息
          <Text className="px-gutter pt-4 text-sub text-muted-foreground">
            启用插件后，这里会显示它的音源和权限。
          </Text>
        )}

        <Group title="运行日志" />
        <Pressable
          role="button"
          className="row mx-gutter mt-2 min-h-16 gap-3 rounded-control bg-muted px-3.5 active:opacity-55"
          onPress={() => setLogOpen(true)}
        >
          <View className="flex-1">
            <Text className="text-body text-foreground">查看运行日志</Text>
            <Text className="text-sub text-muted-foreground">
              {log.length === 0 ? "还没有记录" : `最近 ${log.length} 条`}
              {failures > 0 ? (
                <Text className="font-semibold text-destructive"> · {failures} 条异常</Text>
              ) : null}
            </Text>
          </View>
          <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
        </Pressable>
        <Text className="px-gutter pt-2 text-label text-muted-foreground">
          只记录这次启动后的调用，重启 App 后清空。插件只能导入，不能在 App 里改配置或移除。
        </Text>
      </ScrollView>

      {logOpen ? <PluginLogSheet pluginId={id} onClose={() => setLogOpen(false)} /> : null}
    </Screen>
  );
}

function Group({ title, count }: { title: string; count?: number }) {
  return (
    <Text
      accessibilityRole="header"
      className="px-gutter pt-5 pb-1 text-[15px] leading-6 font-semibold text-foreground"
    >
      {title}
      {count === undefined ? null : (
        <Text className="font-normal text-muted-foreground"> {count}</Text>
      )}
    </Text>
  );
}

function Chips({ items, empty }: { items: string[]; empty?: string }) {
  if (items.length === 0 && empty) {
    return <Text className="px-gutter text-[15px] leading-6 text-muted-foreground">{empty}</Text>;
  }
  return (
    <View className="flex-row flex-wrap gap-2 px-gutter">
      {items.map((item) => (
        <View key={item} className="min-h-8 justify-center rounded-full bg-muted px-3">
          <Text className="text-[14px] text-foreground">{item}</Text>
        </View>
      ))}
    </View>
  );
}
