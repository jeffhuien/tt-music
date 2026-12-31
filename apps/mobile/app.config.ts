import { execFileSync } from "node:child_process";

import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * 测试版本号，如 dev.v1.0.9-1231-1254，后面是最新一次提交的北京时间。
 * 云端打包时本机和云端各算一次，所以只能用提交里的信息，不能用当前时间。读不到提交时 git 会报错，打包随之中断
 */
function testVersion(version?: string) {
  const seconds = execFileSync("git", ["log", "-1", "--format=%ct"], { encoding: "utf8" });
  const beijing = new Date((Number(seconds) + 8 * 3600) * 1000).toISOString();
  // 2026-12-31T12:54:00.000Z → 1231-1254
  return `dev.v${version}-${beijing.slice(5, 16).replace(/[-:]/g, "").replace("T", "-")}`;
}

// 基本配置在 app.json，这里只处理测试版，正式包原样使用 app.json
export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;
  if (process.env.APP_VARIANT === "test") {
    // 换包名和名称，能和正式包同时安装，并且不检查更新。
    // 测试包和正式包签名不同，包名一样的话互相不能覆盖安装
    return {
      ...base,
      name: "tt-music 测试",
      version: testVersion(base.version),
      scheme: "mobile-test",
      android: { ...base.android, package: "com.ttmusic.app.test" },
      extra: { ...base.extra, updateUrl: undefined },
    };
  }
  // 用 expo start 开发时也显示测试版本号。不能看 NODE_ENV：expo config 也会把它设成 development
  if (process.argv[2] === "start") return { ...base, version: testVersion(base.version) };
  return base;
};
