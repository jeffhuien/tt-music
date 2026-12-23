// 插件接口的类型，字段与 ceru-host-docs 的「数据结构速查」一致，只写了目前用到的部分

/** 指向某个资源。要原样保存、原样传回插件，不能只留 id */
export interface ResourceRef {
  pluginId?: string;
  providerId: string;
  kind: string;
  id: string;
  scope?: "provider";
  connectionId?: string;
  /** 插件私有数据，不解读 */
  data?: unknown;
}

export interface ContentEntity {
  ref: ResourceRef;
  title: string;
  subtitle?: string;
  capabilities: string[];
  /** 歌曲 */
  metadata?: { artists: string[]; durationMs?: number; artworkUrl?: string };
  /** 歌单、排行榜 */
  playlist?: { trackCount?: number; description?: string; author?: string; artworkUrl?: string };
}

export interface Page<T> {
  items: T[];
  nextCursor?: string;
  totalEstimate?: number;
}

export interface OperationContext {
  id: string;
  /** 毫秒时间戳 */
  deadlineAt: number;
  signal: AbortSignal;
}

/** 插件通过 ctx.providers.register 注册的实现。方法都可能没有，用之前先判断 */
export interface ProviderImpl {
  playlists?: {
    /** ref 是分类，不传就是推荐歌单 */
    list?(
      ref: ResourceRef | undefined,
      cursor: string | undefined,
      op: OperationContext,
    ): Promise<Page<ContentEntity>>;
  };
  charts?: {
    list?(op: OperationContext): Promise<Page<ContentEntity>>;
  };
}

/** 一个音源：manifest 里的名称 + 插件注册的实现 */
export interface Provider {
  pluginId: string;
  id: string;
  name: string;
  impl: ProviderImpl;
}
