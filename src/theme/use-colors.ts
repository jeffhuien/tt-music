import { useCSSVariable } from "uniwind";

import { colorNames, type Colors } from "./color-names";

const variables = colorNames.map((name) => `--color-${name}`);

/**
 * 取当前主题的颜色值，只给不支持 className 的地方用（导航栏、SVG 渐变等）。
 * 换主题色或系统切换深浅色时会自动更新。
 */
export function useColors() {
  const values = useCSSVariable(variables);
  return Object.fromEntries(colorNames.map((name, i) => [name, values[i]])) as Colors;
}
