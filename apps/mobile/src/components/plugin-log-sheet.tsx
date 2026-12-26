import * as Clipboard from "expo-clipboard";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Copy from "lucide-react-native/icons/copy";
import Search from "lucide-react-native/icons/search";
import { useState } from "react";
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { cn } from "@/lib/cn";
import { clearLog, type StoredLog, usePluginLog } from "@/plugins/plugin-log";

import { Icon } from "./icon";
import { Sheet } from "./sheet";

type Filter = "all" | "call" | "http" | "log" | "error";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "call", label: "接口调用" },
  { value: "http", label: "网络请求" },
  { value: "log", label: "插件日志" },
  { value: "error", label: "异常" },
];

const KIND_LABEL = { call: "CALL", http: "HTTP", log: "LOG" };
const KIND_NAME = { call: "接口调用", http: "网络请求", log: "插件日志" };

const matchesFilter = (entry: StoredLog, filter: Filter) =>
  filter === "all" || (filter === "error" ? !entry.ok : entry.kind === filter);

const pad = (value: number, length = 2) => String(value).padStart(length, "0");
const clock = (time: number) => new Date(time).toTimeString().slice(0, 8);

function fullTime(time: number) {
  const d = new Date(time);
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${date} ${clock(time)}.${pad(d.getMilliseconds(), 3)}`;
}

const duration = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

/** 列表里的类型，网络请求带状态码 */
const typeLabel = ({ kind, status }: StoredLog) =>
  kind === "http" && status ? `HTTP ${status}` : KIND_LABEL[kind];

/** 插件的运行日志：搜索、按类型筛选，点一条看完整信息 */
export function PluginLogSheet({ pluginId, onClose }: { pluginId: string; onClose: () => void }) {
  const log = usePluginLog(pluginId);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<StoredLog>();

  if (selected) {
    return (
      <Sheet tall title="日志详情" onBack={() => setSelected(undefined)} onClose={onClose}>
        <EntryDetail entry={selected} />
      </Sheet>
    );
  }

  const keyword = query.trim().toLowerCase();
  const shown = log.filter(
    (entry) =>
      matchesFilter(entry, filter) &&
      (!keyword ||
        [entry.title, entry.url, entry.detail].join("\n").toLowerCase().includes(keyword)),
  );
  const count = (value: Filter) => log.filter((entry) => matchesFilter(entry, value)).length;

  return (
    <Sheet
      tall
      title="运行日志"
      count={log.length}
      onClose={onClose}
      action={
        log.length > 0 ? (
          <Pressable
            role="button"
            className="min-h-hit justify-center px-2 active:opacity-55"
            onPress={() => clearLog(pluginId)}
          >
            <Text className="text-body text-foreground">清空</Text>
          </Pressable>
        ) : null
      }
    >
      <View className="row mx-gutter mt-2 h-11 rounded-control bg-muted px-3">
        <Icon as={Search} className="size-5 text-muted-foreground" />
        <TextInput
          aria-label="搜索日志"
          placeholder="搜索名称、网址、失败原因"
          placeholderTextColorClassName="accent-muted-foreground"
          autoCapitalize="none"
          autoCorrect={false}
          className="h-full flex-1 px-2 py-0 text-[16px] text-foreground outline-none"
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <View className="h-12 shrink-0">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="items-center gap-2 px-gutter"
        >
          {FILTERS.map(({ value, label }) => {
            const active = value === filter;
            return (
              <Pressable
                key={value}
                role="button"
                aria-pressed={active}
                className={cn(
                  "min-h-8 flex-row items-center rounded-full px-3 active:opacity-55",
                  active ? "bg-primary" : "bg-muted",
                )}
                onPress={() => setFilter(value)}
              >
                <Text
                  className={cn(
                    "text-[14px]",
                    active ? "font-semibold text-primary-foreground" : "text-foreground",
                  )}
                >
                  {label}
                  <Text className="text-label opacity-75"> {count(value)}</Text>
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(entry) => String(entry.id)}
        keyboardShouldPersistTaps="handled"
        className="flex-1 border-t border-border"
        renderItem={({ item }) => <LogRow entry={item} onPress={() => setSelected(item)} />}
        ListEmptyComponent={
          <Text className="px-10 py-10 text-center text-[15px] leading-[23px] text-muted-foreground">
            {log.length === 0
              ? "还没有记录。搜索、播放时，插件的调用和网络请求会显示在这里；重启 App 后清空。"
              : keyword
                ? `没有找到「${query.trim()}」，换个关键词，或切换上面的类型再试。`
                : "没有符合的记录"}
          </Text>
        }
      />
    </Sheet>
  );
}

function LogRow({ entry, onPress }: { entry: StoredLog; onPress: () => void }) {
  const { time, title, ok, detail, ms } = entry;
  const meta = [
    clock(time),
    typeLabel(entry),
    ok ? undefined : "失败",
    ok ? undefined : detail,
    ms === undefined ? undefined : duration(ms),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      role="button"
      aria-label={`${title}，${ok ? "成功" : "失败"}`}
      className="row min-h-14 gap-2 px-gutter py-1 active:opacity-55"
      onPress={onPress}
    >
      <View className="flex-1">
        <Text numberOfLines={1} className="text-[14px] leading-5 text-foreground">
          {title}
        </Text>
        <Text
          numberOfLines={1}
          className={cn("text-label", ok ? "text-muted-foreground" : "text-destructive")}
        >
          {meta}
        </Text>
      </View>
      <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
    </Pressable>
  );
}

function EntryDetail({ entry }: { entry: StoredLog }) {
  const { kind, title, ok, detail, level, status, url, ms, time } = entry;
  const [copied, setCopied] = useState(false);

  const fields: { label: string; value: string; bad?: boolean; note?: string }[] = [
    { label: "名称", value: title },
    { label: "类型", value: `${KIND_NAME[kind]}（${KIND_LABEL[kind]}）` },
    {
      label: "结果",
      value: ok ? "成功" : `失败${status ? ` · 状态码 ${status}` : ""}`,
      bad: !ok,
    },
    ...(level ? [{ label: "级别", value: level }] : []),
    ...(!ok && detail ? [{ label: "失败原因", value: detail, bad: true }] : []),
    ...(ok && status ? [{ label: "状态码", value: String(status) }] : []),
    { label: "时间", value: fullTime(time) },
    ...(ms === undefined ? [] : [{ label: "耗时", value: duration(ms) }]),
    ...(url
      ? [
          {
            label: "完整网址",
            value: url,
            note: "查询参数的值已隐藏，避免泄露卡密；不记请求头和响应内容",
          },
        ]
      : []),
    ...(ok && detail ? [{ label: "说明", value: detail }] : []),
  ];

  async function copy() {
    await Clipboard.setStringAsync(fields.map((f) => `${f.label}：${f.value}`).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <View className="flex-1">
      <ScrollView className="flex-1">
        {fields.map(({ label, value, bad, note }) => (
          <View key={label} className="border-b border-border px-gutter py-2.5">
            <Text className="text-label text-muted-foreground">{label}</Text>
            <Text
              selectable
              className={cn(
                "text-[15px] leading-[22px]",
                bad ? "text-destructive" : "text-foreground",
              )}
            >
              {value}
            </Text>
            {note ? <Text className="mt-0.5 text-label text-muted-foreground">{note}</Text> : null}
          </View>
        ))}
      </ScrollView>
      <Pressable
        role="button"
        className="row mx-gutter mt-3 mb-2 min-h-hit justify-center gap-2 rounded-control bg-muted active:opacity-55"
        onPress={() => void copy()}
      >
        <Icon as={Copy} className="size-5 text-foreground" />
        <Text className="text-body font-semibold text-foreground">
          {copied ? "已复制" : "复制这条"}
        </Text>
      </Pressable>
    </View>
  );
}
