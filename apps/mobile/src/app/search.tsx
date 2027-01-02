import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, Keyboard, View } from "react-native";

import { BackButton } from "@/components/back-button";
import { Blank } from "@/components/blank";
import { Button } from "@/components/button";
import { MiniPlayerDock } from "@/components/mini-player";
import { Screen } from "@/components/screen";
import { SearchBox } from "@/components/search/search-box";
import { SearchLanding } from "@/components/search/search-landing";
import { searcher, type SearchKind, SearchResults } from "@/components/search/search-results";
import { Segment } from "@/components/segment";
import { SourceTabs } from "@/components/source-tabs";
import { providerKey, useProviders } from "@/music/providers";
import { addSearch } from "@/music/search-history";
import { usePlugins } from "@/plugins/plugins";

const kinds: { value: SearchKind; label: string }[] = [
  { value: "track", label: "歌曲" },
  { value: "playlist", label: "歌单" },
];

/**
 * 参数 provider 是默认在哪个音源里搜索。
 * 参数 query 是播放页点歌名、歌手带过来的搜索词：直接显示结果，返回时直接离开。
 */
export default function SearchScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const params = useLocalSearchParams<{ provider?: string; query?: string }>();
  const { restoring } = usePlugins();
  const [selectedKey, setSelectedKey] = useState(params.provider);
  const [selectedKind, setSelectedKind] = useState<SearchKind>("track");
  /** 输入框里的文字 */
  const [text, setText] = useState(params.query ?? "");
  /** 正在看结果的搜索词。为空时显示搜索历史和热门搜索 */
  const [query, setQuery] = useState(params.query ?? "");
  // 看结果时返回，先回到搜索历史，再按才离开
  const backToLanding = !!query && !params.query;

  const providers = useProviders().filter((p) => kinds.some((k) => searcher(p, k.value)?.search));
  const provider = providers.find((p) => providerKey(p) === selectedKey) ?? providers[0];
  // 有的音源只能搜其中一种
  const available = kinds.filter((k) => provider && searcher(provider, k.value)?.search);
  const kind = available.find((k) => k.value === selectedKind)?.value ?? available[0]?.value;

  function search(next: string) {
    Keyboard.dismiss();
    addSearch(next);
    setText(next);
    setQuery(next);
  }

  function changeText(next: string) {
    setText(next);
    if (!next) setQuery("");
  }

  // 上面盖着播放页等页面时不拦截返回键，否则那些页面按返回没反应
  useEffect(() => {
    if (!focused || !backToLanding) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setText("");
      setQuery("");
      return true;
    });
    return () => subscription.remove();
  }, [focused, backToLanding]);

  return (
    <Screen className="pt-safe">
      <View className="row py-1.5 pr-gutter pl-1">
        <BackButton onPress={backToLanding ? () => changeText("") : undefined} />
        <SearchBox
          text={text}
          focusOnOpen={!params.query}
          onChangeText={changeText}
          onSearch={search}
        />
      </View>

      {provider && kind ? (
        query ? (
          <>
            <SourceTabs
              providers={providers}
              selected={provider}
              onSelect={(next) => setSelectedKey(providerKey(next))}
            />
            {available.length > 1 ? (
              <Segment
                aria-label="搜索类型"
                options={available}
                value={kind}
                onChange={setSelectedKind}
              />
            ) : null}
            <SearchResults
              key={JSON.stringify([providerKey(provider), kind, query])}
              provider={provider}
              kind={kind}
              query={query}
            />
          </>
        ) : (
          <SearchLanding providers={providers} provider={provider} onSearch={search} />
        )
      ) : restoring ? null : (
        <Blank title="还没有音源" text="安装插件后才能搜索。">
          <Button primary title="去安装插件" onPress={() => router.navigate("/mine")} />
        </Blank>
      )}
      <MiniPlayerDock />
    </Screen>
  );
}
