import type { ContentEntity, Provider } from "@repo/core";

/** 从低到高 */
const labels: Record<string, string> = {
  "128k": "标准",
  "320k": "高品质",
  flac: "无损",
  flac24bit: "24bit 无损",
  hires: "Hi-Res",
  atmos: "全景声",
  atmos_plus: "全景声+",
  dolby: "杜比全景声",
  multichannel: "多声道",
  multitrack: "多轨",
  master: "母带",
};
const order = Object.keys(labels);

export const DEFAULT_QUALITY = "320k";

export const qualityLabel = (quality: string) => labels[quality] ?? quality;

/** 这首歌能选的音质，从低到高。歌曲没说明有哪些时，用音源支持的全部 */
export function trackQualities({ metadata }: ContentEntity, provider: Provider) {
  const own = metadata?.qualities;
  return own?.length ? provider.qualities.filter((q) => own.includes(q)) : provider.qualities;
}

/** 依次尝试的音质：先是不超过 wanted 的最高一档，然后逐档降低 */
export function qualityCandidates(available: string[], wanted: string) {
  const limit = order.indexOf(wanted);
  const candidates = available.filter((q) => q === wanted || order.indexOf(q) < limit);
  // 都比想要的高时，用最低的一档
  return candidates.length > 0 ? candidates.toReversed() : available.slice(0, 1);
}
