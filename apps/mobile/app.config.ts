import type { ConfigContext, ExpoConfig } from "expo/config";

// 基本配置在 app.json。这里只处理测试包：换包名和名称，能和正式包同时安装，并且不检查更新。
// 测试包和正式包签名不同，包名一样的话互相不能覆盖安装
export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;
  if (process.env.APP_VARIANT !== "test") return base;
  return {
    ...base,
    name: "tt-music 测试",
    scheme: "mobile-test",
    android: { ...base.android, package: "com.ttmusic.app.test" },
    extra: { ...base.extra, updateUrl: undefined },
  };
};
