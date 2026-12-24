import FileUp from "lucide-react-native/icons/file-up";
import Link from "lucide-react-native/icons/link";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, type TextInputInstance, View } from "react-native";

import { cn } from "@/lib/cn";

import { Button } from "./button";
import { Icon } from "./icon";
import { Sheet } from "./sheet";

type Props = {
  onClose: () => void;
  onPickFile: () => void;
  onInstallFromUrl: (url: string) => void;
};

/** 安装插件的两种方式：从本地文件，或从链接 */
export function InstallPluginSheet({ onClose, onPickFile, onInstallFromUrl }: Props) {
  const [inputting, setInputting] = useState(false);
  const [url, setUrl] = useState("");
  const [focused, setFocused] = useState(false);
  const empty = url.trim() === "";
  const input = useRef<TextInputInstance>(null);

  // 切到输入框后直接弹出键盘
  useEffect(() => {
    if (inputting) input.current?.focus();
  }, [inputting]);

  return (
    <Sheet title="安装插件" onClose={onClose}>
      {inputting ? (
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
            onSubmitEditing={() => !empty && onInstallFromUrl(url)}
          />
          <Button
            primary
            title="安装"
            disabled={empty}
            className={cn("mt-4", empty && "opacity-55")}
            onPress={() => onInstallFromUrl(url)}
          />
        </View>
      ) : (
        <View className="pb-2">
          <OptionRow
            icon={FileUp}
            title="从本地文件"
            sub="选择 .js 插件文件"
            onPress={onPickFile}
          />
          <OptionRow
            icon={Link}
            title="从链接"
            sub="输入插件 .js 文件的链接"
            onPress={() => setInputting(true)}
          />
        </View>
      )}
    </Sheet>
  );
}

type OptionRowProps = {
  icon: typeof FileUp;
  title: string;
  sub: string;
  onPress: () => void;
};

function OptionRow({ icon, title, sub, onPress }: OptionRowProps) {
  return (
    <Pressable
      role="button"
      className="row min-h-16 gap-3 px-gutter py-2 active:opacity-55"
      onPress={onPress}
    >
      <View className="size-hit center rounded-control bg-muted">
        <Icon as={icon} />
      </View>
      <View className="flex-1">
        <Text className="text-body text-foreground">{title}</Text>
        <Text className="text-sub text-muted-foreground">{sub}</Text>
      </View>
    </Pressable>
  );
}
