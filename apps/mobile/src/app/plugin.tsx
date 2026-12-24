import type { PluginLogEntry } from "@repo/core";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { Blank } from "@/components/blank";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { Segment } from "@/components/segment";
import { cn } from "@/lib/cn";
import { clearLog, usePluginLog } from "@/plugins/plugin-log";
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

type Filter = "all" | "call" | "http" | "error";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "call", label: "接口调用" },
  { value: "http", label: "网络请求" },
  { value: "error", label: "异常" },
];

const KIND_LABEL = { call: "CALL", http: "HTTP", log: "LOG" };

const matches = (entry: PluginLogEntry, filter: Filter) =>
  filter === "all" || (filter === "error" ? !entry.ok : entry.kind === filter);

function PluginDetail({ plugin, error }: { plugin: InstalledPlugin; error?: string }) {
  const { id, name, version, enabled, manifest } = plugin;
  const [filter, setFilter] = useState<Filter>("all");
  const log = usePluginLog(id);
  const entries = log.filter((entry) => matches(entry, filter));
  const providers = manifest?.provides?.providers ?? [];
  const importers = manifest?.provides?.importers ?? [];
  const permissions = manifest?.uses?.permissions ?? [];

  const header = (
    <View>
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
          <Text className="text-sub text-muted-foreground">
            版本 {version} · {enabled ? "已启用" : "已停用"}
          </Text>
        </View>
      </View>
      {enabled && error ? (
        <Text role="alert" className="px-gutter pb-1 text-sub text-destructive">
          {error}
        </Text>
      ) : null}

      {manifest ? (
        <>
          {manifest.description ? (
            <Text className="px-gutter pt-1 text-[15px] leading-6 text-muted-foreground">
              {manifest.description}
            </Text>
          ) : null}
          <Group title="音源" />
          <Text className="px-gutter text-[15px] leading-6 text-muted-foreground">
            {providers.length > 0 ? providers.map((p) => p.name).join("、") : "没有提供音源"}
          </Text>
          {importers.length > 0 ? (
            <>
              <Group title="导入来源" />
              <Text className="px-gutter text-[15px] leading-6 text-muted-foreground">
                {importers.map((i) => i.title).join("、")}
              </Text>
            </>
          ) : null}
          <Group title="权限" />
          {permissions.map(({ key, name: permission, optional }) => (
            <View key={key} className="min-h-14 justify-center px-gutter py-1">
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

      <View className="row between pr-gutter">
        <Group title="运行日志" />
        {log.length > 0 ? (
          <Pressable
            role="button"
            className="min-h-hit justify-end pb-1 active:opacity-55"
            onPress={() => clearLog(id)}
          >
            <Text className="text-sub text-muted-foreground">清空</Text>
          </Pressable>
        ) : null}
      </View>
      <Segment aria-label="日志类型" options={FILTERS} value={filter} onChange={setFilter} />
    </View>
  );

  return (
    <Screen className="pt-safe">
      <NavBar title="插件" />
      <FlatList
        data={entries}
        keyExtractor={(_, index) => String(index)}
        renderItem={({ item }) => <LogRow entry={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text className="px-gutter py-6 text-center text-sub text-muted-foreground">
            {log.length === 0
              ? "还没有记录。搜索、播放时，插件的调用和网络请求会显示在这里；重启 App 后清空。"
              : "没有符合的记录"}
          </Text>
        }
        contentContainerClassName="pb-6"
      />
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

function LogRow({ entry }: { entry: PluginLogEntry }) {
  const { time, kind, title, ok, detail, ms } = entry;
  const clock = new Date(time).toTimeString().slice(0, 8);
  return (
    <View className="min-h-12 justify-center px-gutter py-1">
      <Text numberOfLines={1} className="text-sub text-foreground">
        {title}
      </Text>
      <Text
        numberOfLines={2}
        className={cn("text-label", ok ? "text-muted-foreground" : "text-destructive")}
      >
        {[
          clock,
          KIND_LABEL[kind],
          ok ? undefined : "失败",
          detail,
          ms === undefined ? undefined : `${ms} ms`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
    </View>
  );
}
