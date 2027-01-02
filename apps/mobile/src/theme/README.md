# 样式与主题色

样式用 Tailwind CSS v4 类名，由 [Uniwind](https://docs.uniwind.dev) 转成 React Native 样式。

| 文件                               | 内容                                                     |
| ---------------------------------- | -------------------------------------------------------- |
| `src/global.css`                   | 颜色变量（深浅两套）、字号、圆角、快捷类                 |
| `src/theme/accents.ts`             | 6 套主题色的数值，与 `design/assets/tokens.css` 一致     |
| `src/theme/accent.ts`              | 切换、保存、恢复主题色：`setAccent(name)`、`useAccent()` |
| `src/theme/use-colors.ts`          | 取颜色值，只给不支持 `className` 的组件用                |
| `src/lib/cn.ts`                    | 合并类名，后写的覆盖先写的                               |
| `src/components/screen.tsx`        | 页面外壳：底色和右上角光晕                               |
| `src/components/icon.tsx`          | Lucide 图标，用 `size-*`、`text-*` 控制                  |
| `src/components/accent-picker.tsx` | 主题色选择，设置页直接用                                 |

## 常用类名

- 颜色：`bg-primary` `text-primary-foreground` `bg-background` `text-foreground` `bg-muted` `text-muted-foreground` `bg-popover` `border-border` `text-destructive` `bg-scrim`；不跟随主题色的：`bg-success` 已缓存对勾、`text-gold` `bg-gold-muted` 高音质标签
- 字号：`text-title` 28、`text-heading` 20、`text-nav` 17、`text-body` 16、`text-sub` 13、`text-label` 12
- 尺寸：`px-gutter` 页面边距、`min-h-hit` / `size-hit` 点击区域、`rounded-control` `rounded-cover` `rounded-sheet`
- 快捷类：`center` 居中、`row` 横排且垂直居中、`between` 横排两端对齐、`fill` 铺满父容器
- 安全区：`pt-safe` `pb-safe` `pt-safe-offset-4`

加快捷类：在 `global.css` 里写 `@utility 名字 { ... }`。

## 注意

- 类名要写完整，不能拼接（`` `bg-${name}` `` 不会生效）。
- 深浅色跟随系统，颜色变量会自动切换，一般不需要 `dark:`。
- 改了 `metro.config.js` 后，用 `npx expo start --clear` 重启。
