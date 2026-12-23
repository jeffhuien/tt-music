import { colorNames, type Colors } from "./color-names";

// 网页版直接引用 CSS 变量：服务端渲染和浏览器的结果一致，换主题时由 CSS 更新
const colors = Object.fromEntries(
  colorNames.map((name) => [name, `var(--color-${name})`]),
) as Colors;

export function useColors() {
  return colors;
}
