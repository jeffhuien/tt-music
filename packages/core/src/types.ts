// 澜音 v3 插件接口的类型，字段与官方 SDK 3.0.2 一致，只写了目前用到的部分。
// 完整定义：https://ceru.docs.shiqianjiang.cn/guide/plugins/v3/reference.html

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

/** 指向某个资源。要原样保存、原样传回插件，不能只留 id */
export interface ResourceRef {
  pluginId?: string;
  providerId: string;
  kind: string;
  id: string;
  scope?: "provider";
  connectionId?: string;
  /** 插件私有数据，不解读 */
  data?: JsonObject;
}

/** 歌曲、歌单、排行榜、歌单分类都用这个结构，由 ref.kind 区分 */
export interface ContentEntity {
  ref: ResourceRef;
  title: string;
  subtitle?: string;
  playable?: boolean;
  durationMs?: number;
  capabilities: string[];
  /** 歌曲 */
  metadata?: TrackMetadata;
  /** 歌单 */
  playlist?: PlaylistMetadata;
  /** 排行榜 */
  chart?: { updateFrequency?: string; artworkUrl?: string };
}

export interface TrackMetadata {
  artists: string[];
  album?: { id?: string; title: string };
  /** 从低到高 */
  qualities?: string[];
  /** 各音质的文件大小，如 { "320k": "9.5 MB" } */
  qualitySizeLabels?: Record<string, string>;
  artworkUrl?: string;
  durationMs?: number;
}

export interface PlaylistMetadata {
  trackCount?: number;
  description?: string;
  author?: string;
  artworkUrl?: string;
}

export interface Page<T> {
  items: T[];
  /** 没有就是最后一页 */
  nextCursor?: string;
  totalEstimate?: number;
}

export interface PlaylistTrackPage extends Page<ContentEntity> {
  name?: string;
  playlist?: PlaylistMetadata;
}

export interface SearchRequest {
  query: string;
  kinds: string[];
  filters: JsonObject;
  cursor?: string;
  limit: number;
}

export interface OperationContext {
  id: string;
  /** 毫秒时间戳 */
  deadlineAt: number;
  signal: AbortSignal;
}

export interface MusicFault {
  code:
    | "RATE_LIMITED"
    | "AUTH_REQUIRED"
    | "ENTITLEMENT_EXPIRED"
    | "NOT_FOUND"
    | "REGION_UNAVAILABLE"
    | "NETWORK_ERROR"
    | "PERMISSION_DENIED"
    | "UNSUPPORTED"
    | "CANCELLED"
    | "INTERNAL";
  message: string;
  retryAfterMs?: number;
  retryable?: boolean;
}

export type ResolveResult =
  | {
      ok: true;
      url: string;
      expiresAt?: number;
      /** 播放时必须带上的请求头 */
      requestHeaders?: Record<string, string>;
      /** 需要宿主先处理音频流。目前不支持，遇到时要换低一档音质 */
      stream?: unknown;
    }
  | { ok: false; error: MusicFault };

/** 歌词。时间单位都是毫秒 */
export interface CrLyric {
  format: "crlyric";
  version: 1;
  track: ResourceRef;
  /** 整体偏移 */
  offsetMs: number;
  /** 有时间轴的歌词 */
  lines: LyricLine[];
  /** 没有时间轴的纯文本歌词。lines 和它都为空表示没有歌词 */
  plainText?: string;
}

export interface LyricLine {
  startTimeMs: number;
  endTimeMs?: number;
  text: string;
  translation?: string;
  romanization?: string;
  /** 逐字时间，目前不用 */
  words?: unknown[];
}

/** 插件通过 ctx.providers.register 注册的实现。方法都可能没有，用之前先判断 */
export interface ProviderImpl {
  tracks?: {
    search?(request: SearchRequest, op: OperationContext): Promise<Page<ContentEntity>>;
    hotSearch?(op: OperationContext): Promise<string[]>;
    resolve?(
      ref: ResourceRef,
      quality: string | undefined,
      op: OperationContext,
    ): Promise<ResolveResult>;
    lyrics?(ref: ResourceRef, op: OperationContext): Promise<CrLyric>;
  };
  playlists?: {
    search?(request: SearchRequest, op: OperationContext): Promise<Page<ContentEntity>>;
    categories?(op: OperationContext): Promise<Page<ContentEntity>>;
    /** ref 是分类，必须传 */
    list?(
      ref: ResourceRef,
      cursor: string | undefined,
      op: OperationContext,
    ): Promise<Page<ContentEntity>>;
    get?(
      ref: ResourceRef,
      cursor: string | undefined,
      op: OperationContext,
    ): Promise<PlaylistTrackPage>;
  };
  charts?: {
    list?(op: OperationContext): Promise<Page<ContentEntity>>;
    getTracks?(
      ref: ResourceRef,
      cursor: string | undefined,
      op: OperationContext,
    ): Promise<Page<ContentEntity>>;
  };
}

/** 导入歌单：插件通过 ctx.playlistImporters.register 注册，宿主负责分页和界面 */
export interface PlaylistImporterImpl {
  /** 识别用户粘贴的链接或 ID，返回一页歌曲。链接无法识别时抛出错误 */
  getTracks(
    request: { value: string; cursor?: string; limit: number },
    op: OperationContext,
  ): Promise<PlaylistTrackPage>;
}

/** manifest 里 provides.importers 的一项，界面上的文字都来自这里 */
export interface ImporterDeclaration {
  id: string;
  title: string;
  description?: string;
  placeholder?: string;
  examples?: { label: string; value: string }[];
  /** 操作说明，一条一步 */
  instructions?: string[];
}

/** 一个导入来源：manifest 里的声明 + 插件注册的实现 */
export interface Importer extends Omit<ImporterDeclaration, "title"> {
  pluginId: string;
  /** 来源名称，即声明里的 title */
  name: string;
  getTracks: PlaylistImporterImpl["getTracks"];
}

/** 一个音源：manifest 里的名称 + 插件注册的实现 */
export interface Provider {
  pluginId: string;
  id: string;
  name: string;
  /** 宿主图标名（如 platform.kg），或插件自带图片的 data 地址 */
  icon?: string;
  /** 支持的音质，从低到高 */
  qualities: string[];
  impl: ProviderImpl;
  /** 热门搜索词。有的平台不提供，返回空数组 */
  hotSearch?: (op: OperationContext) => Promise<string[]>;
}

/** 图标：用宿主自带的，或插件 resources 里的 */
export type IconRef = { kind: "host"; name: string } | { kind: "asset"; resource: string };

export interface PluginManifest {
  manifestVersion: 3;
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  /** 插件自带的配置，如接口地址、卡密 */
  config?: JsonObject;
  engines: { hostApi: string; logicRuntime: string };
  provides?: {
    providers?: { id: string; name: string; icon?: IconRef; qualities?: string[] }[];
    importers?: ImporterDeclaration[];
  };
  uses?: {
    permissions?: { key: string; name: string; reason: string; optional?: boolean }[];
  };
}
