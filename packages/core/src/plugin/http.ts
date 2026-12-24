import type { JsonValue, OperationContext } from "../types.ts";
import type { PluginHost } from "./host.ts";
import type { PluginLogger } from "./log.ts";

const DEFAULT_TIMEOUT = 15_000;

interface RequestOptions {
  permissionKey: string;
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  responseType?: "arraybuffer";
  operation: OperationContext;
}

type QueryValue = string | number | boolean | null | undefined;

interface ClientOptions {
  baseURL?: string;
  headers?: Record<string, string>;
  permissionKey?: string | ((url: URL) => string);
}

/** json、form、body 三选一 */
interface ClientRequest extends Omit<RequestOptions, "url" | "permissionKey"> {
  permissionKey?: string;
  query?: Record<string, QueryValue | QueryValue[]>;
  json?: unknown;
  form?: Record<string, QueryValue>;
  /** 默认 true：状态码不是 2xx 时抛出 HttpError */
  throwHttpErrors?: boolean;
}

interface ClientResponse {
  status: number;
  headers: Record<string, string>;
  data: unknown;
}

class HttpError extends Error {
  override name = "HttpError";
  readonly response: ClientResponse;
  readonly origin: string;

  constructor(response: ClientResponse, origin: string) {
    super(`${origin} 返回 HTTP ${response.status}`);
    this.response = response;
    this.origin = origin;
  }

  get status() {
    return this.response.status;
  }
}

export function createHttp(
  host: PluginHost,
  isGranted: (permissionKey: string) => boolean,
  record: PluginLogger,
) {
  function checkPermission(key: string) {
    if (!isGranted(key)) throw new Error(`插件没有声明权限 ${key}`);
  }

  /** ctx.http.request：不跟随重定向，返回 body */
  async function request(options: RequestOptions) {
    const { operation, timeoutMs = DEFAULT_TIMEOUT } = options;
    checkPermission(options.permissionKey);
    const url = new URL(options.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("只支持 HTTP 地址");

    const method = (options.method ?? "GET").toUpperCase();
    const entry = {
      time: Date.now(),
      kind: "http",
      title: `${method} ${url.host}${url.pathname}`,
      url: redactedUrl(url),
    } as const;
    let response;
    try {
      response = await withSignal(operation.signal, timeoutMs, (signal) =>
        host.request({
          url: url.href,
          method,
          headers: options.headers ?? {},
          body: options.body,
          signal,
        }),
      );
    } catch (error) {
      if (!operation.signal.aborted) {
        record({
          ...entry,
          ok: false,
          detail: (error as Error).message,
          ms: Date.now() - entry.time,
        });
      }
      throw error;
    }
    const ok = response.status < 400;
    record({
      ...entry,
      ok,
      status: response.status,
      detail: ok ? undefined : `服务器返回 ${response.status}`,
      ms: Date.now() - entry.time,
    });
    return {
      status: response.status,
      headers: response.headers,
      body: options.responseType === "arraybuffer" ? response.body : parseBody(response.body),
    };
  }

  /** ctx.http.create：在 request 上加了基础地址、参数和表单，返回 data */
  function create(defaults: ClientOptions) {
    async function send(address: string, input: ClientRequest): Promise<ClientResponse> {
      const url = new URL(address, defaults.baseURL);
      for (const [name, value] of Object.entries(input.query ?? {})) {
        url.searchParams.delete(name);
        for (const item of [value].flat()) {
          if (item != null) url.searchParams.append(name, String(item));
        }
      }

      const headers = { ...defaults.headers, ...input.headers };
      let { body } = input;
      if (input.json !== undefined) {
        body = JSON.stringify(input.json);
        setContentType(headers, "application/json");
      } else if (input.form) {
        const fields = Object.entries(input.form).filter(([, value]) => value != null);
        body = new URLSearchParams(fields.map(([name, value]) => [name, String(value)])).toString();
        setContentType(headers, "application/x-www-form-urlencoded");
      }

      const key = input.permissionKey ?? defaults.permissionKey ?? "network";
      const result = await request({
        permissionKey: typeof key === "function" ? key(url) : key,
        url: url.href,
        method: input.method,
        headers,
        body,
        timeoutMs: input.timeoutMs,
        responseType: input.responseType,
        operation: input.operation,
      });

      const response = { status: result.status, headers: result.headers, data: result.body };
      const ok = response.status >= 200 && response.status < 300;
      if (!ok && input.throwHttpErrors !== false) throw new HttpError(response, url.origin);
      return response;
    }

    return {
      request: send,
      authorize: async (permissionKey: string) => checkPermission(permissionKey),
      get: async (address: string, input: ClientRequest) =>
        (await send(address, { ...input, method: "GET" })).data,
      post: async (address: string, input: ClientRequest) =>
        (await send(address, { ...input, method: "POST" })).data,
    };
  }

  return { request, create };
}

/** 日志里的网址：保留参数名，值隐藏，参数里可能有卡密 */
function redactedUrl({ origin, pathname, searchParams }: URL) {
  const names = [...new Set(searchParams.keys())];
  return (
    origin + pathname + (names.length > 0 ? `?${names.map((n) => `${n}=<已隐藏>`).join("&")}` : "")
  );
}

function setContentType(headers: Record<string, string>, value: string) {
  const exists = Object.keys(headers).some((name) => name.toLowerCase() === "content-type");
  if (!exists) headers["Content-Type"] = value;
}

/** 能解析成 JSON 就给对象，否则原样给字符串，由插件自己处理 */
function parseBody(body: ArrayBuffer): JsonValue {
  const text = new TextDecoder().decode(body);
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

/** 操作被取消或请求超时，都会中断请求 */
async function withSignal<T>(
  parent: AbortSignal,
  timeoutMs: number,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  parent.throwIfAborted();
  const controller = new AbortController();
  const cancel = () => controller.abort(parent.reason);
  const timer = setTimeout(() => controller.abort(new Error("请求超时")), timeoutMs);
  parent.addEventListener("abort", cancel);
  try {
    return await work(controller.signal);
  } catch (error) {
    // 各端抛出的取消错误不一样，统一成真正的原因
    controller.signal.throwIfAborted();
    throw error;
  } finally {
    clearTimeout(timer);
    parent.removeEventListener("abort", cancel);
  }
}
