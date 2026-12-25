import type { OperationContext, ProviderImpl } from "../types.ts";

/** 插件运行日志的一条。只记名称、结果和耗时，不记请求参数、请求头和响应内容 */
export interface PluginLogEntry {
  /** 毫秒时间戳 */
  time: number;
  /** call 插件接口被调用；http 插件发出的网络请求；log 插件自己写的日志和加载失败 */
  kind: "call" | "http" | "log";
  title: string;
  /** false 会归入「异常」。插件自己的日志（log）只有 error 级别算失败 */
  ok: boolean;
  /** 插件日志的级别 */
  level?: "debug" | "info" | "warn" | "error";
  /** 失败原因 */
  detail?: string;
  /** 网络请求的 HTTP 状态码 */
  status?: number;
  /** 网络请求的完整网址，查询参数的值已替换成「<已隐藏>」，因为参数里可能有卡密 */
  url?: string;
  ms?: number;
}

export type PluginLogger = (entry: PluginLogEntry) => void;

type Method = (...args: unknown[]) => Promise<unknown>;

/**
 * 包一层，记录每次调用的结果和耗时。被用户取消的调用不记，免得换条件时刷出一堆「失败」。
 * 没有声明失败的结果（如 resolve 返回 ok: false）也算失败。
 */
export async function traceCall<T>(
  record: PluginLogger,
  title: string,
  signal: AbortSignal | undefined,
  work: () => Promise<T>,
  failureOf: (result: T) => string | undefined = () => undefined,
): Promise<T> {
  const time = Date.now();
  const entry = { time, kind: "call", title } as const;
  try {
    const result = await work();
    const detail = failureOf(result);
    record({ ...entry, ok: detail === undefined, detail, ms: Date.now() - time });
    return result;
  } catch (error) {
    if (!signal?.aborted) {
      record({ ...entry, ok: false, detail: (error as Error).message, ms: Date.now() - time });
    }
    throw error;
  }
}

/** 记录音源实现里 tracks、playlists、charts 下每个方法的调用 */
export function traceProvider(providerId: string, impl: ProviderImpl, record: PluginLogger) {
  const traced: Record<string, unknown> = {};
  for (const [group, methods] of Object.entries(impl)) {
    if (!methods) continue;
    traced[group] = Object.fromEntries(
      Object.entries(methods as Record<string, Method>).map(([name, method]) => [
        name,
        (...args: unknown[]) => {
          const { signal } = args.at(-1) as OperationContext;
          return traceCall(
            record,
            `${providerId} ${group}.${name}`,
            signal,
            () => method.apply(methods, args),
            (result) => (isFailure(result) ? result.error.message || result.error.code : undefined),
          );
        },
      ]),
    );
  }
  return traced as ProviderImpl;
}

function isFailure(result: unknown): result is { error: { code: string; message: string } } {
  return (result as { ok?: unknown } | undefined)?.ok === false;
}
