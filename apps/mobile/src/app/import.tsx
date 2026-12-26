import type { Importer } from "@repo/core";
import { useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, withTiming } from "react-native-reanimated";

import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";
import { SourceTabs } from "@/components/source-tabs";
import { cn } from "@/lib/cn";
import { useImporters } from "@/music/importers";
import { importPlaylist } from "@/music/import-playlist";
import { addLocalPlaylist } from "@/music/local-playlists";

type Phase =
  | { name: "form"; error?: string }
  | { name: "progress"; got: number; total?: number }
  | { name: "done"; id: number; title: string; cover?: string; count: number };

/** 导入歌单：选来源、粘贴链接、看进度。来源和文字都来自插件 manifest */
export default function ImportScreen() {
  const importers = useImporters();
  const [selected, setSelected] = useState<Importer>();
  const [value, setValue] = useState("");
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const controller = useRef<AbortController>(undefined);

  // 离开页面时取消还在进行的导入
  useEffect(() => () => controller.current?.abort(), []);

  // 选中的来源被停用后，退回第一个
  const importer =
    importers.find((i) => i.pluginId === selected?.pluginId && i.id === selected.id) ??
    importers[0];

  function select(next: Importer) {
    setSelected(next);
    setValue("");
    setPhase({ name: "form" });
  }

  async function start() {
    if (!importer) return;
    const { signal } = (controller.current = new AbortController());
    setPhase({ name: "progress", got: 0 });
    try {
      const result = await importPlaylist(importer, value.trim(), signal, ({ got, total }) =>
        setPhase({ name: "progress", got, total }),
      );
      // 取消后插件可能仍然返回了结果，不能存成残缺的歌单
      if (signal.aborted) return;
      const id = addLocalPlaylist(result.name, result.cover, result.tracks, {
        kind: "import",
        pluginId: importer.pluginId,
        importerId: importer.id,
        value: value.trim(),
      });
      setPhase({
        name: "done",
        id,
        title: result.name,
        cover: result.cover,
        count: result.tracks.length,
      });
    } catch (error) {
      if (signal.aborted) return;
      setPhase({ name: "form", error: messageOf(error) });
    }
  }

  function cancel() {
    controller.current?.abort();
    setPhase({ name: "form" });
  }

  return (
    <Screen className="pt-safe">
      <NavBar title="导入歌单" />
      {!importer ? (
        <Blank
          title="暂时不能导入"
          text={"已启用的插件都没有提供导入来源，\n请先在「我的」安装或启用插件。"}
        />
      ) : phase.name === "form" ? (
        <FormPage
          importers={importers}
          importer={importer}
          value={value}
          error={phase.error}
          onSelect={select}
          onChange={(text) => {
            setValue(text);
            if (phase.error) setPhase({ name: "form" });
          }}
          onStart={start}
        />
      ) : phase.name === "progress" ? (
        <ProgressPage got={phase.got} total={phase.total} onCancel={cancel} />
      ) : (
        <DonePage {...phase} />
      )}
    </Screen>
  );
}

const messageOf = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : typeof error === "object" && error !== null && "message" in error
      ? String(error.message)
      : "无法识别这个链接，请检查后重试";

type FormProps = {
  importers: Importer[];
  importer: Importer;
  value: string;
  error?: string;
  onSelect: (importer: Importer) => void;
  onChange: (text: string) => void;
  onStart: () => void;
};

function FormPage({ importers, importer, value, error, onSelect, onChange, onStart }: FormProps) {
  const [focused, setFocused] = useState(false);
  const { examples = [], instructions = [] } = importer;

  return (
    <Animated.View entering={FadeIn.duration(180)} className="flex-1">
      {importers.length > 1 ? (
        <SourceTabs providers={importers} selected={importer} onSelect={onSelect} />
      ) : null}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-6">
        <View className="px-gutter pt-3">
          <Text className="mb-2 text-[15px] leading-6 font-semibold text-foreground">
            歌单链接或 ID
          </Text>
          <TextInput
            multiline
            numberOfLines={3}
            aria-label="歌单链接或 ID"
            placeholder={importer.placeholder ?? "粘贴歌单的分享链接或 ID"}
            placeholderTextColorClassName="accent-muted-foreground"
            autoCapitalize="none"
            autoCorrect={false}
            textAlignVertical="top"
            className={cn(
              "min-h-[88px] rounded-control border px-3 py-2.5 text-body text-foreground outline-none",
              error ? "border-destructive" : focused ? "border-foreground" : "border-input",
            )}
            value={value}
            onChangeText={onChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
          {error ? (
            <Animated.View entering={FadeIn.duration(180)} className="mt-2 flex-row gap-1.5">
              <Icon as={CircleAlert} className="mt-0.5 size-4 text-destructive" />
              <Text role="alert" className="flex-1 text-sub text-destructive">
                {error}
              </Text>
            </Animated.View>
          ) : null}
        </View>
        {examples.length > 0 ? (
          <>
            <Text className="px-gutter pt-6 pb-1 text-[15px] leading-6 font-semibold text-foreground">
              示例
            </Text>
            {examples.map((example) => (
              <Pressable
                key={example.value}
                role="button"
                aria-label={`填入${example.label}`}
                className="row min-h-14 gap-3 px-gutter py-1.5 active:opacity-55"
                onPress={() => onChange(example.value)}
              >
                <View className="flex-1">
                  <Text className="text-sub text-muted-foreground">{example.label}</Text>
                  <Text className="text-body text-foreground">{example.value}</Text>
                </View>
                <Text className="text-sub text-muted-foreground">填入</Text>
              </Pressable>
            ))}
          </>
        ) : null}
        {instructions.length > 0 ? (
          <>
            <Text className="px-gutter pt-6 pb-1 text-[15px] leading-6 font-semibold text-foreground">
              操作说明
            </Text>
            {instructions.map((step, index) => (
              <View key={step} className="flex-row gap-2 px-gutter py-0.5">
                <Text className="text-[15px] leading-6 text-muted-foreground">{index + 1}.</Text>
                <Text className="flex-1 text-[15px] leading-6 text-muted-foreground">{step}</Text>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
      <BottomBar>
        <Button
          primary
          title="开始导入"
          disabled={value.trim() === ""}
          className={cn("flex-1", value.trim() === "" && "opacity-55")}
          onPress={onStart}
        />
      </BottomBar>
    </Animated.View>
  );
}

function ProgressPage({
  got,
  total,
  onCancel,
}: {
  got: number;
  total?: number;
  onCancel: () => void;
}) {
  // 插件没给总数时只显示已获取的数量
  const ratio = total ? Math.min(got / total, 1) : 0;
  const bar = useAnimatedStyle(() => ({
    width: withTiming(`${ratio * 100}%`, { duration: 240 }),
  }));

  return (
    <Animated.View entering={FadeIn.duration(180)} className="flex-1">
      <Blank title="正在导入">
        <Text
          className="text-center text-[15px] leading-6 text-muted-foreground"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {total ? `已获取 ${got} / ${total} 首` : `已获取 ${got} 首`}
        </Text>
        {total ? (
          <View
            role="progressbar"
            aria-label="导入进度"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={got}
            className="mt-3 h-1 w-[220px] overflow-hidden rounded-full bg-track"
          >
            <Animated.View className="h-full bg-foreground" style={bar} />
          </View>
        ) : null}
      </Blank>
      <BottomBar>
        <Button title="取消" className="flex-1" onPress={onCancel} />
      </BottomBar>
    </Animated.View>
  );
}

function DonePage({ id, title, cover, count }: Extract<Phase, { name: "done" }>) {
  const router = useRouter();
  return (
    <Animated.View entering={FadeIn.duration(180)} className="flex-1">
      <View className="flex-1 center gap-2 px-10 pb-12">
        <Cover url={cover} className="mb-3 size-37" />
        <Text accessibilityRole="header" className="text-center text-nav text-foreground">
          {title}
        </Text>
        <Text className="text-center text-[15px] leading-6 text-muted-foreground">
          已导入 {count} 首
        </Text>
      </View>
      <BottomBar>
        <Button
          primary
          title="查看歌单"
          className="flex-1"
          // 替换当前页，从歌单里返回就回到「歌单」标签页
          onPress={() => router.replace({ pathname: "/playlist", params: { local: String(id) } })}
        />
      </BottomBar>
    </Animated.View>
  );
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <View className="pb-safe">
      <View className="row px-gutter py-3">{children}</View>
    </View>
  );
}
