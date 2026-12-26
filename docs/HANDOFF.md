# tt-music 交接文档

更新于 2026-12-24，对应提交 `d4d49e3`。以代码为准；文档和代码不一致时，请修正文档。

## 1. 项目是什么

一个手机音乐 App（安卓优先，iOS 和网页版以后再测），本身不带任何音源。用户安装「澜音 v3 插件」（一个 `.js` 文件，从本地文件或链接导入），搜索、歌单、播放地址都由插件提供。App 是插件的**宿主**：负责加载插件、调用它的接口、展示和播放。

产品取向：**简约但有美感，只做基础功能，不堆功能**。

目前可用的流程：安装插件 → 首页看榜单和推荐 → 搜索 → 播放（含锁屏控制、换源、缓存、恢复上次播放）。
最大的缺口：**点歌单或排行榜，进去还是占位页**。

## 2. 先读这些

| 文件                                                                    | 内容                                                                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `apps/mobile/AGENTS.md`                                                 | Expo 开发规则。**必须遵守**：用 Expo API 前先查 SDK 58 的文档                                        |
| `design/README.md`、`design/index.html`                                 | 全部页面的设计稿和交互约定，用浏览器打开                                                             |
| `apps/mobile/src/theme/README.md`                                       | 主题色的用法                                                                                         |
| [澜音插件官方文档](https://ceru.docs.shiqianjiang.cn/guide/plugins/v3/) | 插件接口。类型以 [reference](https://ceru.docs.shiqianjiang.cn/guide/plugins/v3/reference.html) 为准 |
| `ceru-host-docs`（不在仓库里，向项目负责人要）                          | 宿主的需求和实现方案，`docs/guide/` 下的 Markdown                                                    |

## 3. 技术栈和结构

pnpm 12 + Turborepo。手机端：Expo SDK 58、Expo Router、React Native 0.88、React 19.3（开启 React Compiler）、Uniwind（Tailwind 类名）、Reanimated。检查工具：oxlint、oxfmt。

```
apps/mobile        手机 App，主要工作都在这里
  src/app            页面（Expo Router，一个文件一个页面）
  src/components     组件，按页面分子目录
  src/music          调用音源：注册表、分页、首页数据、热搜、搜索历史、找同一首歌
  src/player         播放：队列、播放模式、换源、缓存、恢复播放
  src/plugins        插件的安装、启用、启动时恢复
  src/theme          6 套主题色，深浅色跟随系统
packages/core      插件运行环境，不依赖 React Native
patches            expo-audio 的补丁，安装依赖时自动应用
apps/web、packages/ui  网页版，只有脚手架，没有业务功能
design             HTML 设计稿
```

### 几处关键实现

**插件运行（`packages/core/src/plugin`）**

- `compile.ts`：手机上的 Hermes 引擎不支持部分语法，安装时先改写插件代码。改了改写逻辑要把 `COMPILER_VERSION` 加一。
- `context.ts`：提供给插件的 `ctx`。文件末尾「以下还没做」列出了只有空实现的接口。
- `load.ts`：校验、激活、整理出 `Provider` 列表。
- `lifecycle.onAppReady`：启动后约 4 秒触发，插件在这里检查更新。插件检查到新版后调用 `ctx.ui.pluginUpdate.request({ url })`，App 下载并替换该插件（`plugins/plugins.ts` 的 `updatePlugin`）；下载的文件必须是同一个插件 id。其余生命周期（onUpdate 等）只登记、不触发。
- 插件和 App 在同一个 JS 环境里运行，**没有隔离**。

**调用插件**：一律用 `callPlugin(signal, (op) => ...)`，它会新建操作上下文并处理超时和取消。插件内部是串行执行的，不要堆积请求；换条件时先取消上一个。

**播放（`src/player`）**

- `player.ts`：唯一的播放器，模块级状态，用 `usePlayer()` 和 `useProgress()` 订阅。只有它依赖 `expo-audio`。
- `fetch-track.ts`：先用歌曲自己的平台，失败就到其他平台找同一首歌（`music/find-same.ts`）。每个平台最多 3 秒。
- `audio-cache.native.ts`：播放器直接播放**正在下载的文件**，所以每首歌只请求一次。下载完整才写入 SQLite。
- 播放器只读到打开文件时的末尾。没下完时播到那里会重新打开，相关字段是 `source.opened`，改动前先看懂注释。

## 4. 已完成的功能

| 功能         | 说明                                                                                                                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 插件         | 从文件或链接导入、启用/停用、重启后恢复；加载失败有提示。插件只能导入，不支持维护（改配置、卡密、移除）                                                                                                                                                                    |
| 插件详情     | 只读：音源、权限；运行日志在底部弹层里，可搜索、按类型筛选，点一条看完整信息（接口调用、网络请求、异常，只存内存，每个插件最近 300 条，网址里的查询参数值会隐藏）；「卡密失效」提示的「去检查」跳到这里                                                                    |
| 首页         | 切换音源、排行榜、推荐歌单，下滑加载更多                                                                                                                                                                                                                                   |
| 搜索         | 两层：先显示搜索历史（可单删、清空）和热门搜索，搜索后显示结果。歌曲和歌单两类，下滑加载更多                                                                                                                                                                               |
| 播放         | 列表循环（默认）、单曲循环、随机播放；切换音质；播放队列                                                                                                                                                                                                                   |
| 换源         | 播放失败自动换平台，全部失败才提示或跳到下一首                                                                                                                                                                                                                             |
| 缓存         | 上限 1 GB，先删最久没听的；不同音质分开存                                                                                                                                                                                                                                  |
| 恢复播放     | 重开 App 后恢复列表、歌曲、进度和音质，停在暂停状态                                                                                                                                                                                                                        |
| 播放页       | 封面页 / 歌词页左右滑动或点歌词切换（默认封面页）、歌词页顶部歌名歌手两行居中、往下滑关闭、封面下两行歌词（换行有滑动动画）、歌词按行吸附滑动跳转、字号三档、封面铺满顶部并融进取色渐变背景、可拖动进度条、模式切换提示                                                    |
| 底部播放栏   | 首页、搜索页都有，可以拖动进度                                                                                                                                                                                                                                             |
| 锁屏和通知栏 | 封面、进度、暂停、上一首/下一首（只在打包版有效）                                                                                                                                                                                                                          |
| 本地歌单更新 | 可更新的歌单：通过链接导入的，和在线歌单、排行榜点「加入本地歌单」加进来的；来源存在歌单上（链接导入存插件、导入来源和原链接，在线的存 ref）。更新要确认，可取消，用最新内容整个替换，失败或取消时不变。这个功能上线前导入或加入的老歌单没有来源，不显示「更新」，也不补救 |

### 验证到什么程度

- 主要在 MuMu 模拟器上用 Expo Go 测过，包括换源、缓存、队列和播放模式的各种情况。
- 小米真机（安卓 17）的打包版确认过：安装、播放、状态栏颜色、锁屏进度条。
- **没测过**：iOS 运行、网页版运行、缓存满 1 GB 后的清理、锁屏连续播放 5 分钟以上、蓝牙耳机切歌、在锁屏上拖动进度。
- **仓库里没有自动化测试**，之前用的是临时脚本，没有保留。

## 5. 负责人明确定过的规则

改动这些行为前先问。

1. **点歌**：放到播放列表第一首并立即播放，不替换列表；已在列表里的移到第一首，不重复。在播放队列弹层里点歌只跳转，不改顺序。
2. **缓存**：整首下载完才入库；中途切歌就丢弃，下次重新请求。不能出现两倍流量，也不要预加载下一首。
3. **缓存的 key 必须包含音质**，换音质要重新请求。
4. **换源**：初次播放和每次换源都是 3 秒超时，全部失败才算失败。
5. **切歌按钮始终显示**，不管列表里有几首。
6. **播放页布局**：模式按钮在控制栏最左、只显示图标，切换时弹提示；音质在进度条下方正中，显示中文名而不是码率。
7. **弹层从底部弹出**，不用居中对话框。开关动画都在 `components/sheet.tsx`：打开约 260 毫秒（遮罩淡入、面板滑上来，结尾减速），点遮罩、✕、安卓返回键或 `SheetCancel` 会先播关闭动画（约 200 毫秒）再调用 `onClose`；调用方直接卸载弹层则没有关闭动画。弹层之间切换（加入歌单 → 新建歌单、更新确认 → 进度）要在同一个 `Sheet` 里换标题和内容，不要卸载再挂载，否则两个窗口交替会闪一下。
8. **样式**：元素宁小勿大，要有过渡动画，不要生硬跳变。

## 6. 计划功能

按建议的优先级排列。动手前先看对应的设计稿。

### P0 歌单详情页

现状：`src/app/playlist.tsx` 是占位页，路由参数已经传好（`ref` 是 JSON 字符串，另有 `title`）。首页和搜索结果都会跳到这里。

- 歌单调 `playlists.get(ref, cursor, op)`，排行榜调 `charts.getTracks(ref, cursor, op)`，按 `ref.kind` 区分，两者共用这个页面。
- `ref` 要原样传回，不能只留 `id`；用 `findProvider(ref)` 找音源。
- 分页用现成的 `usePages`，歌曲行用 `TrackRow`，加载更多用 `LoadMore`。
- 设计稿：`design/playlist.html`。

完成标准：六个平台和聚合的歌单、排行榜都能打开并加载完；点歌符合第 5 节第 1 条；有加载、空、失败三种状态。

**待负责人确认**：「播放全部」是替换当前列表，还是加到列表前面？

### P1 歌词

- 接口 `tracks.lyrics(ref, op)`，返回 `CrLyric`：`lines[]` 有 `startTimeMs`、`text`、`translation`、`romanization`，部分歌曲有逐字的 `words[]`；`offsetMs` 是整体偏移；只有 `plainText` 时表示没有时间轴；两者都空就是没有歌词。
- 要先在 `packages/core/src/types.ts` 补上类型。
- 换源播放时，歌词仍用原歌曲的 `ref` 请求。
- 播放页分「封面页」和「歌词页」，用户左右滑动、点封面、点歌词切换（封面页点封面或封面下两行歌词去歌词页，歌词页点歌词区域或「暂无歌词」回封面页），不再按有没有歌词自动切换；歌词页顶部是歌名、歌手两行居中，没有封面；每次打开默认封面页，切歌停留在当前页。封面页封面下固定两行歌词（时间轴：当前行和下一行；纯文本：前两行；没有歌词或加载中：「暂无歌词」或占位，布局不变）。播放页往下滑，页面跟手下移，松手时滑过约 1/4 屏或快速下划就关闭（和左上角收起按钮一样），否则弹回；播放页是透明弹层（`_layout.tsx` 里 `presentation: "transparentModal"`），下拖时整页一起下移，露出打开播放页之前的页面，不露底色；只在封面页、歌词页顶部歌名区、顶部栏、没有歌词的空白区生效，歌词滚动区域和进度条不响应，实现在 `components/player/use-drag-close.tsx`（react-native-gesture-handler 的 Pan，手势在 UI 线程里算，不经过 JS；允许下拖的区域用 `DragZone` 包起来）。歌词手动滑动时按行吸附（`snapToOffsets`，每次停下来焦点位置正好对着一整行），焦点位置出现通栏半透明高亮条，高度等于这一行（有翻译时连翻译一起盖住）：左边是这一行的开始时间，右边是播放三角按钮；点播放三角从这一行的开始时间播放（暂停时也开始播放），高亮条和时间再留约 1 秒后消失，随后恢复自动跟随；不点则停止滑动约 3 秒后消失并滚回当前行。播放三角是真正的按钮，条上其他位置不拦截触摸（`components/player/lyrics.tsx` 的 `TimedLyrics`）。没在滑动时点歌词仍然切回封面页；纯文本歌词没有时间，不出现高亮条。歌词页右下角有字号按钮，点一下按 小 → 中 → 大 → 小 切换（20 / 24 / 28，翻译行同比例），弹 Toast 提示档位，选择存在本地存储（`music/lyric-size.ts`），只影响有时间轴的歌词，不影响封面页的两行歌词。背景（和酷狗一样，封面和背景连成一片）：每首歌从封面取两个颜色（封面上半部分、下半部分的主色），从上到下渐变铺满整个播放页，不分 App 的浅色、深色主题，只看封面；封面页的封面不再是圆角卡片，而是铺满宽度贴着页面顶部（高度最多是宽度的 1.15 倍），下半部分渐渐融进背景下半色，左右滑动时封面跟页面一起滑走；没有封面或取色失败时不画封面，沿用页面底色。封面顶部不压暗。状态栏图标和收起箭头始终同色，按它们后面的颜色选：后面偏亮用深色、偏暗用浅色；封面页看封面最上面 20% 的平均亮度（`coverTopDark`，亮度低于 0.18 算偏暗），歌词页看背景（和字色一样跟着背景走）；左右切页时状态栏图标跟着切，收起箭头深浅两个叠在一起淡入淡出。封面页两行歌词换行时，旧行淡出、新行从下面滑上来淡入，约 0.35 秒。取色在 `music/cover-colors.native.ts`：下载封面到缓存目录 → `expo-image-manipulator`（Expo Go 自带）缩成 24×24 的 PNG → 用 `fflate` 解出像素 → 上下半边各求加权平均（颜色越鲜艳权重越大）；用完删除临时文件，不缓存结果；网页版不取色（`cover-colors.ts`）。字和图标的深浅跟背景走：上下两色都够亮（亮度 ≥ 0.3）才用深色字，否则用浅色字，并把背景压暗到浅色字看得清（亮度 ≤ 0.12）；做法是用 Uniwind 的 `ScopedTheme` 把播放页内容整体切到 dark / light 配色（主题色、播放按钮不变），顶部状态栏图标也跟着变，底部弹层（播放队列）不跟着变。换歌时新颜色算出来之前保持旧背景，算出来后新封面和新背景淡入，淡入完成后移除旧的一层（`components/player/backdrop.tsx`）。设计稿：`design/player.html`。

### P1 本地歌单和导入

- 「歌单」标签页目前是占位页。需要本地歌单的列表、详情、删除，建议用已有的 `expo-sqlite` 存，歌曲要保存完整的 `ref`。
- 导入：先实现 `context.ts` 里的 `playlistImporters.register`，再循环调用 `getTracks({ value, cursor, limit }, op)`。导入来源、占位文字、示例都取自 manifest 的 `provides.importers`，不要写死。
- 防死循环：连续两页 `nextCursor` 相同，或某页为空，就停止。
- 设计稿：`design/playlists.html`、`design/import.html`。

### P1 设置页

- 主题色：`components/accent-picker.tsx` 和切换逻辑已写好，只差页面。
- 默认音质：和播放页是同一个值，见 `player.ts` 的 `setQuality`。
- 缓存管理：显示占用、清空。`audio-cache.native.ts` 还没有这两个方法。
- 设计稿：`design/settings.html`。

### P2 其他

- **搜索联想**：插件有 `search.tips` 动作，接法参考 `load.ts` 里的 `hotSearchOf`。
- **高音质**：QQ 部分高音质返回加密流（带 `stream` 字段），现在自动降档。需要实现 `streams.registerTransform`。
- **平台图标**：来自 manifest 的 `icon`。
- **自动化测试**：建议优先覆盖 `plugin/compile.ts`、`music/find-same.ts`、`player/play-mode.ts`、`player/quality.ts`，核心逻辑都不依赖手机界面。
- **iOS**：第一次播放要等整首下载完（系统限制），体验需要评估。

### 明确不做

收藏、播放历史、评论、下载管理、账号、定时关闭。插件签名校验和权限弹窗暂不做：manifest 里声明过的权限默认允许。

## 7. 已知问题

- 六个平台都没有响应时，最长约 18 秒才提示失败。
- 网速慢、边下边播时，播到已下载部分的末尾会停顿约 0.07 秒。
- 没下完时，锁屏上的总时长可能不准，个别格式会偏短。
- 插件的运行方式有一部分是对照一个插件文件反推的，换成别的作者的插件可能需要补接口。
- 汽水音乐和 Apple Music 没有热搜，会用其他音源的代替。Apple Music 目前不可用。

## 8. 开发

```bash
pnpm install
cd apps/mobile && npx expo start --localhost
adb reverse tcp:8081 tcp:8081      # 模拟器或手机重启、重连后要重新执行
```

然后在 Expo Go 里打开 `exp://127.0.0.1:8081`。需要自备插件文件，在「我的」里安装。

提交前运行：

```bash
pnpm typecheck && pnpm lint
pnpm exec oxfmt <改动的文件>        # 不要不带参数运行，会格式化整个仓库
```

### 约定

- 代码注释和提交说明用中文，只写原因，不复述代码。
- 尺寸和颜色用 `global.css` 里的变量，不写死颜色。点击范围不小于 48，图标可以更小，用 `hitSlop` 补足。
- 平台差异用 `.native.ts` 和 `.ts` 两个文件区分，参考 `lib/local-storage`。
- 加依赖用 `npx expo install`，版本要匹配 SDK 58。
- 不要手改 `android/` 和 `ios/`，它们是生成的。

### 打包安卓

本地：在 `rn-android` 这个 WSL 发行版里打包。先把代码同步过去，再执行：

```bash
cd apps/mobile && npx expo prebuild -p android --no-install && cd android
K=$(realpath ../signing)
./gradlew app:assembleRelease --max-workers=4 -PreactNativeArchitectures=arm64-v8a \
  -Pandroid.injected.signing.store.file=$K/test.jks \
  -Pandroid.injected.signing.store.password=$(cat $K/test.password) \
  -Pandroid.injected.signing.key.alias=tt-music-test \
  -Pandroid.injected.signing.key.password=$(cat $K/test.password)
```

云端：`eas build -p android -e test`，需要项目的 Expo 账号和本机的 `credentials.json`。

- 签名文件在 `apps/mobile/signing/`，**不在 git 里**，向负责人要。换了签名就不能覆盖安装现有的 App。
- arm64 的包在 x86 模拟器上一启动就崩溃，要加上 `x86_64`。两种架构一起编很占内存，16 GB 的电脑会占满。

## 9. 踩过的坑

- **Expo Go 看不到的问题**：锁屏控制、通知栏、状态栏颜色只有打包版能验证。
- **锁屏进度条变灰**：必须等音频加载好、时长已知后再调用 `setActiveForLockScreen`。
- **升级 `expo-audio`**：要重做 `patches/` 里的补丁。它让单曲播放器支持切歌按钮；`package.json` 里的 `buildFromSource` 是让补丁生效的，不能删。
- **Hermes 的循环变量**：运行时编译的代码里，`for (const x of ...)` 每轮共用同一个变量，闭包会拿到最后一个值。插件代码已由 `compile.ts` 处理，自己用 `new Function` 时要注意。
- **页面切换动画**：统一配置在两个 `_layout.tsx` 里，新加页面不用额外写。
  - 二级页面：`src/app/_layout.tsx` 的 `Stack` 里 `animation: "ios_from_right"`，进入从右滑入、返回反向滑出；播放页单独设为从底部弹出。新页面放在 `src/app/` 下即可自动套用。
  - 底部标签：`src/app/(tabs)/_layout.tsx` 的 `Tabs` 里 `animation: "fade"`，150 毫秒淡入，比二级页面轻。
  - 防白屏：`Stack` 的 `contentStyle`、`Tabs` 的 `sceneStyle` 以及窗口底层（`SystemUI.setBackgroundColorAsync`）都用主题的 `background` 色，深色模式转场中不会露出白底。
  - 系统关闭动画时，原生导航会自动跳过动画。
- **动画**：位移和旋转放在同一个 `Animated.View` 会互相覆盖，要分两层；正在消失的元素，父容器高度要固定，否则会跳。

## 10. 安全

- 插件文件里可能有用户的卡密。**不要提交插件文件，也不要把卡密写进代码、日志、文档或提交说明。**
- `signing/`、`credentials.json` 已在 `.gitignore` 里，不要移除。
- 远程仓库是 GitHub 上的 `origin`，主分支 `main`。推送前检查改动里没有上面这些内容。
