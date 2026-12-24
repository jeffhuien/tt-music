/** 各端自己实现的能力，其余逻辑共用 */
export interface PluginHost {
  /** 必须不跟随重定向、不受 CORS 限制，并允许自定义 User-Agent、Referer、Cookie */
  request(request: HttpRequest): Promise<HttpResponse>;
  storage: {
    get(key: string): string | null;
    set(key: string, value: string): void;
    delete(key: string): void;
  };
  /** 要用系统的安全随机数 */
  randomBytes(size: number): Uint8Array;
}

export interface HttpRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal: AbortSignal;
}

export interface HttpResponse {
  status: number;
  /** 键名一律小写 */
  headers: Record<string, string>;
  body: ArrayBuffer;
}

/** 插件通过 ctx.ui.pluginUpdate.request 要求更新自己 */
export interface UpdateRequest {
  version: string;
  /** 新版插件文件的地址 */
  url: string;
  notes?: string;
}

export interface UpdateResult {
  accepted: boolean;
  updated: boolean;
  version?: string;
}
