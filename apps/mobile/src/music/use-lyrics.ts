import type { ContentEntity, LyricLine } from "@repo/core";
import { useEffect, useEffectEvent, useState } from "react";

import { callPlugin } from "./call-plugin";
import { findProvider } from "./providers";

export type Lyrics =
  | { status: "loading" }
  /** 音源没有歌词，或者获取失败 */
  | { status: "none" }
  | { status: "timed"; lines: LyricLine[]; offsetMs: number }
  | { status: "plain"; text: string };

type Loaded = { key: string; lyrics: Lyrics };

const loading: Lyrics = { status: "loading" };

/** 有的音源把没解析的 LRC / KRC 原文当纯文本返回，去掉其中的时间和标签（[00:12.30]、[0,882]、[ti:]、(0,147)） */
function stripLyricMarks(text: string) {
  return text
    .replace(/\[\d+(?:[:.,]\d+)*\]|\[[a-z]+:[^\]]*\]|[(<]\d+,\d+(?:,\d+)?[)>]/gi, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * 请求歌曲的歌词。换源播放时 track 还是原来那首歌，所以歌词用原歌曲的 ref 请求。
 * 切歌后旧请求会被取消，不会显示上一首的歌词。
 */
export function useLyrics(track: ContentEntity | undefined): Lyrics {
  const [loaded, setLoaded] = useState<Loaded>();
  const ref = track?.ref;
  const key = ref && `${ref.pluginId}/${ref.providerId}/${ref.kind}/${ref.id}`;

  // 只有换歌才重新请求，所以请求里用到的 ref 放进 useEffectEvent，不算依赖
  const load = useEffectEvent((signal: AbortSignal) => {
    if (!ref || !key) return;
    const done = (value: Lyrics) => {
      if (!signal.aborted) setLoaded({ key, lyrics: value });
    };
    const lyrics = findProvider(ref)?.impl.tracks?.lyrics;
    if (!lyrics) return done({ status: "none" });

    callPlugin(signal, (op) => lyrics(ref, op)).then(
      (doc) => {
        const lines = (doc.lines ?? []).filter((line) => line.text.trim());
        const text = doc.plainText && stripLyricMarks(doc.plainText);
        if (lines.length) {
          done({
            status: "timed",
            // Hermes 没有 toSorted，先复制一份再排序
            // oxlint-disable-next-line unicorn/no-array-sort
            lines: [...lines].sort((a, b) => a.startTimeMs - b.startTimeMs),
            offsetMs: doc.offsetMs || 0,
          });
        } else {
          done(text ? { status: "plain", text } : { status: "none" });
        }
      },
      () => done({ status: "none" }),
    );
  });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
    // key 变了就是换歌，要重新请求
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [key]);

  // 切歌的瞬间，已加载的还是上一首的歌词，要当作没加载
  return loaded && loaded.key === key ? loaded.lyrics : loading;
}
