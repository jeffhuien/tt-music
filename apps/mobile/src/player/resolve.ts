import type { ContentEntity, MusicFault, Provider } from "@repo/core";

import { callPlugin } from "@/music/call-plugin";

import { qualityCandidates, trackQualities } from "./quality";

/** 一首歌的音频地址 */
export type AudioFile = {
  uri: string;
  headers?: Record<string, string>;
  /** 实际音质，可能比想要的低 */
  quality: string;
};

export class PlayError extends Error {
  /** missing 没有这首歌或不让播；offline 没有响应；auth 卡密或配置有问题 */
  readonly kind: "missing" | "offline" | "auth";
  /** auth 时是出问题的插件，用来跳到它的详情页 */
  readonly pluginId?: string;

  constructor(message: string, kind: PlayError["kind"], pluginId?: string) {
    super(message);
    this.kind = kind;
    this.pluginId = pluginId;
  }
}

/** 向插件要播放地址，这一档播不了就降一档 */
export async function resolveTrack(
  track: ContentEntity,
  provider: Provider,
  wanted: string,
  signal: AbortSignal,
): Promise<AudioFile> {
  const { tracks } = provider.impl;
  for (const quality of qualityCandidates(trackQualities(track, provider), wanted)) {
    // 只有当前这档不行才试下一档
    // oxlint-disable-next-line no-await-in-loop
    const result = await callPlugin(signal, (op) => tracks!.resolve!(track.ref, quality, op));
    // 带 stream 的是加密的音频，还不支持
    if (result.ok && result.url && !result.stream) {
      return { uri: result.url, headers: result.requestHeaders, quality };
    }
    if (!result.ok && result.error.code !== "UNSUPPORTED")
      throw toPlayError(result.error, provider.pluginId);
  }
  throw new PlayError("没有能播放的音质", "missing");
}

function toPlayError({ code, message }: MusicFault, pluginId: string) {
  switch (code) {
    case "AUTH_REQUIRED":
    case "ENTITLEMENT_EXPIRED":
      return new PlayError(message || "卡密无效或已过期", "auth", pluginId);
    case "NETWORK_ERROR":
    case "RATE_LIMITED":
      return new PlayError(message, "offline");
    default:
      return new PlayError(message, "missing");
  }
}
