import { useEffect, useRef, useState } from "react";
import { Text, TextInput, type TextInputInstance, View } from "react-native";

import { cn } from "@/lib/cn";

import { Button } from "./button";
import { Sheet } from "./sheet";

/** 歌单名称最长 40 个字 */
const MAX_LENGTH = 40;

type FormProps = {
  /** 传入的名称已去掉首尾空格，不会是空的 */
  onCreate: (name: string) => void;
};

/** 新建歌单的弹层 */
export function CreatePlaylistSheet({ onClose, onCreate }: FormProps & { onClose: () => void }) {
  return (
    <Sheet title="新建歌单" onClose={onClose}>
      <CreatePlaylistForm onCreate={onCreate} />
    </Sheet>
  );
}

/** 新建歌单的内容：输入名称，名称可以和已有的重复。放在 Sheet 里用 */
export function CreatePlaylistForm({ onCreate }: FormProps) {
  const [name, setName] = useState("");
  const [focused, setFocused] = useState(false);
  const trimmed = name.trim();
  const empty = trimmed === "";
  const input = useRef<TextInputInstance>(null);

  // 弹出后直接弹出键盘
  useEffect(() => {
    input.current?.focus();
  }, []);

  function submit() {
    if (!empty) onCreate(trimmed);
  }

  return (
    <>
      <View className="px-gutter pt-2 pb-4">
        <TextInput
          ref={input}
          aria-label="歌单名称"
          placeholder="歌单名称"
          placeholderTextColorClassName="accent-muted-foreground"
          maxLength={MAX_LENGTH}
          returnKeyType="done"
          className={cn(
            "min-h-hit rounded-control border px-3 py-2.5 text-body text-foreground outline-none",
            focused ? "border-foreground" : "border-input",
          )}
          value={name}
          onChangeText={setName}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={submit}
        />
        <Text className="mt-1.5 text-right text-sub text-muted-foreground">
          {name.length} / {MAX_LENGTH}
        </Text>
        <Button
          primary
          title="创建"
          disabled={empty}
          className={cn("mt-2", empty && "opacity-55")}
          onPress={submit}
        />
      </View>
    </>
  );
}
