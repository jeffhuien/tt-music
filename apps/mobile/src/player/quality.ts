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

/** 不认识的音质多半是平台新出的高档位，当作最高 */
const rank = (quality: string) => {
  const index = order.indexOf(quality);
  return index === -1 ? order.length : index;
};

export const isHigher = (a: string, b: string) => rank(a) > rank(b);

/**
 * 列表里的音质标签：这首歌最高的一档，不代表能播到。top 表示比无损还高。
 * 高品质及以下、歌曲没说明有哪些音质时没有标签
 */
export function qualityTag({ metadata }: ContentEntity) {
  const best = metadata?.qualities?.reduce((a, b) => (isHigher(b, a) ? b : a), "320k");
  if (!best || best === "320k") return undefined;
  return { label: qualityLabel(best), top: isHigher(best, "flac") };
}

/** 依次尝试的音质：先是不超过 wanted 的最高一档，然后逐档降低 */
export function qualityCandidates(track: ContentEntity, provider: Provider, wanted: string) {
  const available = trackQualities(track, provider);
  // 高低以音源自己的顺序为准，各家不一样；音源没有 wanted 这一档时才用上面的顺序比
  const limit = provider.qualities.indexOf(wanted);
  const candidates = available.filter((q) =>
    limit === -1 ? isHigher(wanted, q) : provider.qualities.indexOf(q) <= limit,
  );
  // 都比想要的高时，用最低的一档
  return candidates.length > 0 ? candidates.toReversed() : available.slice(0, 1);
}
