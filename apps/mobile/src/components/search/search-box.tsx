import Search from "lucide-react-native/icons/search";
import X from "lucide-react-native/icons/x";
import { useRef, useState } from "react";
import { Pressable, TextInput, type TextInputInstance, View } from "react-native";

import { Icon } from "@/components/icon";
import { cn } from "@/lib/cn";

type SearchBoxProps = {
  text: string;
  /** 进入页面就弹出键盘；带着搜索词进来、直接看结果时不用 */
  focusOnOpen: boolean;
  onChangeText: (text: string) => void;
  onSearch: (query: string) => void;
};

/** 搜索框。按键盘上的“搜索”才提交，边输入边搜会让插件积压请求 */
export function SearchBox({ text, focusOnOpen, onChangeText, onSearch }: SearchBoxProps) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  function submit() {
    const query = text.trim();
    if (query) onSearch(query);
  }

  function clear() {
    onChangeText("");
    input.current?.focus();
  }

  return (
    <View
      className={cn(
        "row h-11 flex-1 rounded-control border-[1.5px] bg-muted pl-2.5",
        focused ? "border-foreground/30" : "border-transparent",
      )}
    >
      <Icon as={Search} className="size-5 text-muted-foreground" />
      <TextInput
        ref={input}
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- 进入搜索页就是为了输入
        autoFocus={focusOnOpen}
        aria-label="搜索"
        placeholder="搜索歌曲、歌单"
        placeholderTextColorClassName="accent-muted-foreground"
        enterKeyHint="search"
        autoCorrect={false}
        className="h-full flex-1 px-2 py-0 text-[16px] text-foreground outline-none"
        value={text}
        onChangeText={onChangeText}
        onSubmitEditing={submit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {text ? (
        <Pressable
          role="button"
          aria-label="清空"
          className="h-full w-11 center active:opacity-55"
          onPress={clear}
        >
          <Icon as={X} className="size-5 text-muted-foreground" />
        </Pressable>
      ) : null}
    </View>
  );
}
