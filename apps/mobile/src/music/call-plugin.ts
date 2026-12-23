import type { OperationContext } from "@repo/core";

const TIMEOUT = 20_000;
let nextId = 0;

/**
 * 调用一次插件接口。每次都新建操作上下文，不复用。
 * signal 取消或超时后立即失败，即使插件没有理会 op.signal。
 */
export function callPlugin<T>(
  signal: AbortSignal,
  call: (op: OperationContext) => Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const stop = () => {
      controller.abort();
      reject(new Error("操作已取消或超时"));
    };
    if (signal.aborted) return stop();

    const timer = setTimeout(stop, TIMEOUT);
    signal.addEventListener("abort", stop);
    const op = {
      id: String(++nextId),
      deadlineAt: Date.now() + TIMEOUT,
      signal: controller.signal,
    };

    // 放进 then 里，插件同步抛出的错误也能接住
    Promise.resolve()
      .then(() => call(op))
      .then(resolve, reject)
      .finally(() => {
        clearTimeout(timer);
        signal.removeEventListener("abort", stop);
      });
  });
}
