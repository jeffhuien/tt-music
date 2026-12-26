/** 播放页背景用的两个颜色：封面上半部分和下半部分的主色，如 "rgb(40, 60, 90)" */
export type CoverColors = {
  top: string;
  bottom: string;
  /** 背景偏暗，上面要用浅色字 */
  darkBackground: boolean;
  /** 封面顶部（状态栏、收起按钮压着的那一块）偏暗，上面要用浅色图标 */
  coverTopDark: boolean;
};

// 网页版不取色，播放页沿用页面底色；手机端见 cover-colors.native.ts
export async function readCoverColors(_url: string, _signal: AbortSignal): Promise<CoverColors> {
  throw new Error("网页版不支持封面取色");
}
