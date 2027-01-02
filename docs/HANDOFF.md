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
  src/update         应用内更新：检查新版本、下载并校验 APK、打开系统安装界面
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
- `audio-cache.native.ts`：播放器直接播放**正在下载的文件**，收到第一批数据就打开，所以每首歌只请求一次。下载完整才写入 SQLite。
- **音质**：播放页和设置页选的是同一个默认音质（`player.ts` 的 `setQuality`），存在本机，以后所有歌都用它。歌曲没有这一档时用更低的，但默认音质不变，下一首有就用回来。
  - 音质弹层勾选的是想要的音质，进度条下的按钮显示实际播放的，两者可能不同。
  - 高低以音源 manifest 里 `qualities` 的顺序为准，音源没有这一档时才按 `quality.ts` 的顺序比；不认识的音质当作最高。
  - 用户主动选了音质却播不了时弹 Toast，切歌时自动降级不提示。
- **缓存的音质比想要的低时**：表里的 `settled` 表示已确认过，音源明确没有更高的，直接用缓存。没确认过的（上次超时、限流而换源，以及 1.0.7 及以前的缓存），或用户刚选了音质，就问一次歌曲自己的音源（`fetch-track.ts` 的 `fetchBetter`，最多 3 秒）：有更高的就重新下载，没有或没取到就继续用缓存。
- **边下边播靠 `expo-audio` 的补丁**（只有安卓，见第 9 节「升级 `expo-audio`」）：地址写成 `file:///路径?size=总大小`，播放器读到已下载的末尾时等文件变长，不当作播完，所以一首歌只打开一次。拖到没下载的位置，包括在通知栏、锁屏、车机上拖动，也是播放器自己等，JS 不用处理。
- 播放器等数据时报 `isBuffering`，界面显示加载中，有数据后自己接着播。这时的 `playing` 不准，不能用。
- 下载中断时会删掉文件。播放器先播完已读到的部分，再报错，`onPlaybackError` 换音源从原位置接着放。
- Expo Go、iOS 没有补丁，或服务器没说总大小时，等整首下完再打开（`Download.ready()`）。
- **蓝牙歌词**：车机只显示歌名和歌手，所以播放有时间轴歌词的歌时，把当前行放在「歌名」、把「歌名 - 歌手」放在「歌手」发给系统（`player.ts` 的 `lockScreenInfo`），手机的通知栏和锁屏也会这样显示。没有开关，一直开启。
  - 第一行之前、纯文本歌词、没有歌词、获取失败时，照常显示歌名和歌手；只发原文，不发翻译；`offsetMs` 和歌词页用同一个函数算。
  - 歌词存在 `music/use-lyrics.ts` 的模块级状态里，播放页和播放器共用一份，不打开播放页也会请求。播放器在取到音频之后才请求，播放页在加载期间也不请求，不让歌词挡在播放前面。
  - 换行、换歌时用 `updateLockScreenMetadata`，只改信息；`setActiveForLockScreen` 只在每首歌加载好时调用一次。
  - 换行跟着播放进度走，每 0.2 秒一次（`player.ts` 的 `STATUS_INTERVAL`），由原生定时，在后台也不停。不要改成 JS 定时器，退到后台会停。
  - 不向系统发布播放队列（`expo-audio` 的补丁）：安卓蓝牙发现队列里的歌名和当前歌名不一致时，最多等 2 秒才通知车机，歌词就会晚、会丢行。

**应用内更新（`src/update`、`components/update-sheet.tsx`）**

- 只在安卓正式包里启用。Expo Go、开发版、网页版、iOS 和测试包都不检查。
- 更新地址是 `app.json` 的 `extra.updateUrl`，会写死在安装包里：换地址后，旧版本仍然访问老地址。
- 每次启动 3 秒后都检查，失败不提示；设置页点「版本」手动检查。用 `versionCode` 比较，不看 `version`。
- 有新版就弹出。关闭过弹层（取消、✕、点遮罩、返回键都算）的当天不再自动弹出，第二天启动时再弹，设置页仍显示「有新版本」。`latest.json` 里有 `minVersionCode` 时，低于它的 App 每次启动都弹出，但仍然可以关闭。
- APK 下载到缓存目录，大小和 sha256 都对才安装。断了会自动接着下，失败或取消后也保留已下载的部分，下次继续。
- 默认从 `latest.json` 同目录下载 APK；`latest.json` 里有 `url` 时改用这个完整地址（1.0.4 起支持）。
- 更新日志是 git 提交记录，存在 `src/update/changelog.json`，由 `scripts/changelog.py` 生成，用法见「发布安卓正式版」。
- 安装用 `expo-file-system` 的 `file.preview()` 打开系统安装界面，需要 `REQUEST_INSTALL_PACKAGES` 权限。

## 4. 已完成的功能

| 功能         | 说明                                                                                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 插件         | 从文件或链接导入、启用/停用、重启后恢复；加载失败有提示。插件只能导入，不支持维护（改配置、卡密、移除）                                                                                                                                                                        |
| 插件详情     | 只读：音源、权限；运行日志在底部弹层里，可搜索、按类型筛选，点一条看完整信息（接口调用、网络请求、异常，只存内存，每个插件最近 300 条，网址里的查询参数值会隐藏）；「卡密失效」提示的「去检查」跳到这里                                                                        |
| 首页         | 右上角图标切换音源（默认酷狗；图标来自 manifest 的 `icon`，宿主图标在 `assets/images/platforms`）、排行榜、推荐歌单，下滑加载更多                                                                                                                                              |
| 搜索         | 两层：先显示搜索历史（可单删、清空）和热门搜索，搜索后显示结果。歌曲和歌单两类，下滑加载更多                                                                                                                                                                                   |
| 播放         | 列表循环（默认）、单曲循环、随机播放；切换音质；播放队列                                                                                                                                                                                                                       |
| 换源         | 播放失败自动换平台，全部失败才提示或跳到下一首                                                                                                                                                                                                                                 |
| 缓存         | 上限 1 GB，先删最久没听的；不同音质分开存，没取到想要的音质时以后会再试                                                                                                                                                                                                        |
| 恢复播放     | 重开 App 后恢复列表、歌曲、进度和音质，停在暂停状态                                                                                                                                                                                                                            |
| 播放历史     | 入口在「我的」最上面。播出声音才记录（`player.ts` 的 `onStatus`），同一首只留一条，最多 200 首；按今天、昨天、更早分组，可左滑删除、清空。存在 `music/play-history.ts`                                                                                                         |
| 歌曲行标记   | 已缓存的绿色对勾：按当前默认音质，整首下完才有（`audio-cache.native.ts` 的 `useCached`）。最高音质标签：无损灰色、更高的金色，只看歌曲自带的 `qualities`，不代表能播到，QQ 的无损就播不了（`quality.ts` 的 `qualityTag`）                                                      |
| 播放页       | 封面页 / 歌词页左右滑动或点歌词切换（默认封面页）、点歌名、歌手去搜索、往下滑关闭、封面下两行歌词（换行有滑动动画）、歌词按行吸附滑动跳转、歌词调整（字号三档、左对齐 / 居中）、封面铺满顶部并融进取色渐变背景、可拖动进度条（显示已下载的部分，等待数据时呼吸）、模式切换提示 |
| 底部播放栏   | 首页、搜索页都有，可以拖动进度                                                                                                                                                                                                                                                 |
| 锁屏和通知栏 | 封面、进度、暂停、上一首/下一首、蓝牙歌词（只在打包版有效）                                                                                                                                                                                                                    |
| 本地歌单更新 | 可更新的歌单：通过链接导入的，和在线歌单、排行榜点「加入本地歌单」加进来的；来源存在歌单上（链接导入存插件、导入来源和原链接，在线的存 ref）。更新要确认，可取消，用最新内容整个替换，失败或取消时不变。这个功能上线前导入或加入的老歌单没有来源，不显示「更新」，也不补救     |

### 验证到什么程度

- 主要在 MuMu 模拟器上用 Expo Go 测过，包括换源、缓存、队列和播放模式的各种情况。
- 小米真机（安卓 17）的打包版确认过：安装、播放、状态栏颜色、锁屏进度条。
- **没测过**：iOS 运行、网页版运行、缓存满 1 GB 后的清理、锁屏连续播放 5 分钟以上、蓝牙耳机切歌、在锁屏上拖动进度。
- **蓝牙歌词**：在 MuMu（安卓 12）上用测试包确认过发给系统的内容：没有播放队列；歌词逐行更新，平均晚约 0.1 秒、最多约 0.2 秒，前台后台一样；通知栏拖动、切歌和媒体按键正常；连续切歌时控件不消失、进度条不变灰。
- **没有在真车机上验证过**。待验证：车机上的显示和延迟、方向盘切歌、蓝牙耳机按键、通知栏拖到未下载的位置。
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
- 播放页分「封面页」和「歌词页」，用户左右滑动、点封面、点歌词切换（封面页点封面或封面下两行歌词去歌词页，歌词页点歌词区域或「暂无歌词」回封面页），不再按有没有歌词自动切换；歌词页顶部是歌名、歌手两行，对齐方式跟歌词一样，没有封面；封面页两行歌词在上、歌名和歌手在下，都靠左；两页的圆点在顶部栏中间，和收起箭头同色。点歌名用歌名搜、点歌手用歌手名搜（多位歌手各点各的）：带着 `query` 和歌曲所属音源 `provider` 打开 `/search`，直接显示结果、记入搜索历史，返回时直接回到播放页；插件没有歌手接口，搜歌手就是拿歌手名搜歌曲。播放页和搜索页会互相叠着打开，所以状态栏图标、拦截返回键都只在页面处于最上层时生效（`useIsFocused`）。每次打开默认封面页，切歌停留在当前页。封面页固定两行歌词（时间轴：当前行和下一行；纯文本：前两行；没有歌词或加载中：「暂无歌词」或占位，布局不变）。播放页往下滑，页面跟手下移，松手时滑过约 1/4 屏或快速下划就关闭（和左上角收起按钮一样），否则弹回；播放页是透明弹层（`_layout.tsx` 里 `presentation: "transparentModal"`），下拖时整页一起下移，露出打开播放页之前的页面，不露底色；只在封面页、歌词页顶部歌名区、顶部栏、没有歌词的空白区生效，歌词滚动区域和进度条不响应，实现在 `components/player/use-drag-close.tsx`（react-native-gesture-handler 的 Pan，手势在 UI 线程里算，不经过 JS；允许下拖的区域用 `DragZone` 包起来）。歌词手动滑动时按行吸附（`snapToOffsets`，每次停下来焦点位置正好对着一整行），焦点位置出现通栏半透明高亮条，高度等于这一行（有翻译时连翻译一起盖住）：左边是这一行的开始时间，右边是播放三角按钮；点播放三角从这一行的开始时间播放（暂停时也开始播放），高亮条和时间再留约 1 秒后消失，随后恢复自动跟随；不点则停止滑动约 3 秒后消失并滚回当前行。播放三角是真正的按钮，条上其他位置不拦截触摸（`components/player/lyrics.tsx` 的 `TimedLyrics`）。没在滑动时点歌词仍然切回封面页；纯文本歌词没有时间，不出现高亮条。歌词页右下角有「歌词调整」按钮，打开底部弹层选字号（20 / 24 / 28，翻译行同比例）和对齐（左对齐、居中，默认左对齐），点了立刻生效；弹层用 `Sheet` 的 `clear`，不压暗页面，方便看着歌词调。选择存在本地存储（`music/lyric-style.ts`），有时间轴和纯文本的歌词都生效，不影响封面页的两行歌词；没有歌词时不显示按钮。背景（和酷狗一样，封面和背景连成一片）：每首歌从封面取两个颜色（封面上半部分、下半部分的主色），从上到下渐变铺满整个播放页，不分 App 的浅色、深色主题，只看封面；封面页的封面不再是圆角卡片，而是铺满宽度贴着页面顶部（高度最多是宽度的 1.15 倍），下半部分渐渐融进背景下半色，左右滑动时封面跟页面一起滑走；没有封面或取色失败时不画封面，沿用页面底色。封面顶部不压暗。状态栏图标和收起箭头始终同色，按它们后面的颜色选：后面偏亮用深色、偏暗用浅色；封面页看封面最上面 20% 的平均亮度（`coverTopDark`，亮度低于 0.18 算偏暗），歌词页看背景（和字色一样跟着背景走）；左右切页时状态栏图标跟着切，收起箭头深浅两个叠在一起淡入淡出。封面页两行歌词换行时，旧行淡出、新行从下面滑上来淡入，约 0.35 秒。取色在 `music/cover-colors.native.ts`：下载封面到缓存目录 → `expo-image-manipulator`（Expo Go 自带）缩成 24×24 的 PNG → 用 `fflate` 解出像素 → 上下半边各求加权平均（颜色越鲜艳权重越大）；用完删除临时文件，不缓存结果；网页版不取色（`cover-colors.ts`）。字和图标的深浅跟背景走：上下两色都够亮（亮度 ≥ 0.3）才用深色字，否则用浅色字，并把背景压暗到浅色字看得清（亮度 ≤ 0.12）；做法是用 Uniwind 的 `ScopedTheme` 把播放页内容整体切到 dark / light 配色（主题色、播放按钮不变），顶部状态栏图标也跟着变，底部弹层（播放队列）不跟着变。换歌时新颜色算出来之前保持旧背景，算出来后新封面和新背景淡入，淡入完成后移除旧的一层（`components/player/backdrop.tsx`）。设计稿：`design/player.html`。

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
- **高音质**：QQ 的无损和更高音质返回加密流（带 `stream` 字段；2026-12-28 抽查 11 首，无损全部如此），现在自动降档，所以 QQ 的歌最高只能播 320k。需要实现 `streams.registerTransform`。
- **自动化测试**：建议优先覆盖 `plugin/compile.ts`、`music/find-same.ts`、`player/play-mode.ts`、`player/quality.ts`，核心逻辑都不依赖手机界面。
- **iOS**：第一次播放要等整首下载完（没有边下边播的补丁），体验需要评估。

### 明确不做

收藏、评论、下载管理、账号、定时关闭。插件签名校验和权限弹窗暂不做：manifest 里声明过的权限默认允许。

## 7. 已知问题

- 六个平台都没有响应时，最长约 18 秒才提示失败。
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
- 短暂提示一律调用 `components/toast.tsx` 的 `showToast()`。全局只有一个，在根布局，所有页面位置相同；高度由 `BOTTOM` 决定，要高过标签栏、迷你播放栏和播放页进度条。
- 加依赖用 `npx expo install`，版本要匹配 SDK 58。
- 不要手改 `android/` 和 `ios/`，它们是生成的。

### 打包安卓

正式包和测试包的签名不同，所以包名也不同，可以同时安装：

|      | 正式包                             | 测试包                                           |
| ---- | ---------------------------------- | ------------------------------------------------ |
| 包名 | `com.ttmusic.app`                  | `com.ttmusic.app.test`（`app.config.ts` 里改的） |
| 签名 | `tt-music-release.jks`             | `apps/mobile/signing/test.jks`                   |
| 打包 | 本地，`rn-android` 这个 WSL 发行版 | 同左；Expo 云端作备用                            |
| 更新 | 应用内更新                         | 不检查更新                                       |

打测试包，输出到 `apps/mobile/dist/tt-music-<版本号>.apk`：

```bash
apps/mobile/scripts/release-android.sh test
```

- 只打包当前分支已提交的代码。以前拉的分支里没有这个命令，要先合并 `dev`。
- 需要 `apps/mobile/signing/` 里的 `test.jks` 和 `test.password`。在别的目录里打包时，用环境变量指过去：`SIGNING_DIR=~/tt-music/apps/mobile/signing`。
- 在 `rn-android` 的 `~/tt-music-test` 里从头构建，和正式包的 `~/tt-music-release` 分开。大约要 45 分钟，内存会基本占满，不要同时打别的包。
- 打完自动核对包名、版本号和签名，对不上就报错。
- 备用的云端打包：`cd apps/mobile && eas build -p android -e test`。需要项目的 Expo 账号、本机的 `credentials.json` 和 `signing/`；每月免费次数有限，用完要等下个月。

其他要点：

- **测试版本号自动生成，不要为了打测试包手动改 `app.json`**；`app.json` 的版本号只在发版时改。格式是 `dev.v<正式版本号，最后一位加 1>-<MMDD>-<HHmm>`，如正式版是 1.1.0 时为 `dev.v1.1.1-0102-1518`。加 1 是因为测的是下一版；时间是最新一次提交的北京时间，所以同一个提交打出来的版本号都一样。先提交再打包，否则版本号对应的是上一次提交。
- 测试版本号在 `app.config.ts` 里算，需要 git 记录，读不到就报错。云端打包时云端也会算一次，所以不要用 `EAS_NO_VCS=1`，也不要在 `.easignore` 里排除 `.git`。用 `expo start` 开发时，设置页显示的也是测试版本号。
- 测试包的 `versionCode` 和 `app.json` 一样，不同分支的测试包可以互相覆盖安装。
- 正式签名和密码在 `rn-android` 的 `~/.android-keystores/`，**不在 git 里**。丢了就再也不能给已安装的用户发更新，一定要另外备份。
- 1.0.1 和更早的包都是测试签名，用的却是正式包名，要先卸载才能装正式包。

### 发布安卓正式版

1. 增大 `apps/mobile/app.json` 里的 `version` 和 `versionCode`，规则见下面「版本号」。
2. 生成更新日志：`apps/mobile/scripts/changelog.py`，看一遍输出，删掉用户不关心的条目（见下面「更新日志」）。
3. 把版本号和更新日志放在同一个提交里，标题写「版本号升到 x.y.z，安卓 versionCode 为 n」。
4. 合并到 `dev`，再到 `main`。用 merge commit，不要 squash，否则日志里的提交号会对不上。
5. 打包，输出到 `apps/mobile/dist/`：`apps/mobile/scripts/release-android.sh build`。只打包已提交的代码。
6. 把包装到真机上试一遍。
7. 发布：`apps/mobile/scripts/release-android.sh publish`。

发布前脚本会核对包名、版本号和签名；先传 APK，确认能从外网完整下载后才更新 `latest.json`。上传约 5 分钟，中断后重新运行会接着传。直连服务器丢包严重，所以脚本让 SSH 走 Windows 上的本机代理（默认 `127.0.0.1:7890`，用环境变量 `SSH_PROXY` 改，设为空就直连）。

国内直连 Cloudflare 很慢，几十 MB 要好几分钟。以后可以把 APK 放到国内的对象存储：自己上传后，运行 `APK_URL=https://完整地址 apps/mobile/scripts/release-android.sh publish`，脚本核对内容后只更新 `latest.json`。1.0.3 不认识这个地址，仍会去原来的位置下载，所以要保证 `/root/tt-music/release/app/` 里也有同名的包。

#### 版本号

`version` 由 PM 和负责人在发版前定，按这次的改动选一种：

- 只修 bug：最后一位加 1，如 1.1.0 → 1.1.1。
- 有新功能：中间一位加 1，最后一位归零，如 1.1.1 → 1.2.0。
- 大改版，或不兼容旧数据：第一位加 1，后面归零，如 1.2.0 → 2.0.0。

`versionCode` 每次加 1，和 `version` 怎么变无关。

#### 更新日志

`scripts/changelog.py` 从 git 提交记录生成 `src/update/changelog.json`。设置页的「更新日志」和更新弹层里的说明都用这个文件，不用另外手写。

```bash
apps/mobile/scripts/changelog.py              # 从上一版之后算起，平时用这个
apps/mobile/scripts/changelog.py beff59a      # 从指定的提交之后算起（不含它本身）
```

- 要先增大 `version` 再运行，否则会报错。「上一版」指上一次提交 `changelog.json` 的地方，所以它要和版本号一起提交。
- **提交标题会直接给用户看**，要写得用户能看懂：写「减少列表占用的内存」，不要写「重构 swipe-row」。
- 自动跳过这些提交：合并；标题以「版本号」开头的；没有改到 App 的（只改文档、设计稿、脚本）；标题是「撤销「某标题」」的，连同被撤销的那条。
- 生成后可以直接改 `changelog.json`：删掉条目，或把标题改得更好懂。再次运行脚本会覆盖手动的修改。
- 忘了生成时，打包和发布都会报错「更新日志不是 x.y.z 的」。

#### 撤回

要撤回一个版本，就把服务器上的 `latest.json` 换回上一版的内容；已经装上新版的用户不会降级。

#### 服务器

SSH 主机 `vps1`，用 Windows 里的密钥。

- 文件在 `/root/tt-music/release/app/`，只读挂载到 `/srv/tt-music` 给 nginx 用（`/etc/fstab`）。
- nginx 配置是 `/etc/nginx/sites-available/tt-music-apk.conf`，监听 8443，因为 443 被别的服务占用。
- 域名 `apk.512800.xyz` 必须保持 Cloudflare 代理（橙云）：由 Origin Rule 把请求转到 8443，关掉代理就访问不到了。
- 证书由 certbot 自动续期。

### 打包的坑

- 测试签名在 `apps/mobile/signing/`，**不在 git 里**，向负责人要。
- 原生库已压缩（`app.json` 里的 `useLegacyPackaging`），安装包变小，代价是安装后占用略增。
- arm64 的包在 x86 模拟器上一启动就崩溃，要加上 `x86_64`。两种架构一起编很占内存，16 GB 的电脑会占满。

## 9. 踩过的坑

- **Expo Go 看不到的问题**：锁屏控制、通知栏、状态栏颜色、启动图只有打包版能验证。
- **启动图**：只有底色，没有图标和动画，在 `app.json` 的 `expo-splash-screen` 里配置，浅色、深色要和 `global.css` 的 `--color-background` 一致。首页第一帧画好就收起，然后才开始加载插件（`src/app/_layout.tsx`）：加载插件会占住 JS 线程，提前开始会让骨架屏和收起启动图都晚约半秒（模拟器、开发模式下测得）。
- **锁屏进度条变灰**：必须等音频加载好、时长已知后再调用 `setActiveForLockScreen`。每首歌加载好时都会调用一次，但安卓上只有第一次会建媒体会话，之后由补丁沿用，否则切歌时通知栏的媒体卡片会先消失再出现。换文件时时长会短暂未知，补丁在这期间沿用上一首的时长，进度条就不会变灰。
- **列表占内存**：新的长列表要加 `windowSize={LIST_WINDOW}`（`lib/list-window.ts`）。默认值会在上下各留 10 屏，首页因此多占 200 MB 左右。
- **左滑**：用 `components/swipe-row.tsx`，不要换回手势库自带的 `ReanimatedSwipeable`，它每行都很重，歌曲列表滑几屏就多占约 100 MB。
- **升级 `expo-audio`**：要重做 `patches/` 里的补丁；`package.json` 里的 `buildFromSource` 是让补丁生效的，不能删。补丁有四部分，互不相关：
  - 切歌按钮：让单曲播放器支持上一首、下一首。
  - 边下边播：新文件 `GrowingFileDataSource.kt`，和 `AudioModule.kt` 的 `createMediaItem` 里 `"file" ->` 开头的 3 行。升级时用 `pnpm patch expo-audio` 打开新版，把新文件原样复制过去，再把这 3 行加到同一个函数选择 `DataSource.Factory` 的地方，最后 `pnpm patch-commit`。它只用到 media3 的 `BaseDataSource`。
  - 不发布播放队列：`AudioControlsService.kt` 的 `resolveSessionPlayer` 里，`getAvailableCommands` 去掉 `Player.COMMAND_GET_TIMELINE`，只有 1 行。media3 只在有这个命令时才发布队列。升级时加到同一个函数里；如果新版的 media3 改了规则，看它的 `MediaSessionLegacyStub.java` 里 `isQueueEnabled` 的条件。
  - 切歌时沿用媒体会话：都在 `AudioControlsService.kt` 里。`setPlayableOptions` 开头，已有会话时只更新信息、不重建；`resolveSessionPlayer` 里，新歌时长未知时 `getDuration` 返回上一首的时长，`getAvailableCommands` 保留拖动进度的命令。
  - 验证沿用媒体会话：打测试包，播放时下拉通知栏，连续切歌，媒体卡片应该一直在、进度条不变灰；切歌前后运行 `adb shell dumpsys media_session`，`com.ttmusic.app.test` 那一段的会话应该是同一个。
  - 验证不发布队列：打测试包，播放有逐行歌词的歌，运行 `adb shell dumpsys media_session`，看 `com.ttmusic.app.test` 那一段：`queueTitle` 那行应该是 `size=0`，`active item id` 是 `-1`，`description` 开头的歌名随歌词变化。
  - 验证边下边播：Expo Go 里测不了，要打测试包。播一首没缓存的无损歌，应该不到 1 秒出声，此时进度条的已下载部分还没满，并能完整播完；再拖到没下载的位置，应该显示加载中，然后从那里接着播。补丁没生效时，会播一小段就没有声音或跳到下一首。
- **Hermes 的循环变量**：运行时编译的代码里，`for (const x of ...)` 每轮共用同一个变量，闭包会拿到最后一个值。插件代码已由 `compile.ts` 处理，自己用 `new Function` 时要注意。
- **页面切换动画**：统一配置在两个 `_layout.tsx` 里，新加页面不用额外写。
  - 二级页面：`src/app/_layout.tsx` 的 `Stack` 里 `animation: "ios_from_right"`，进入从右滑入、返回反向滑出；播放页单独设为从底部弹出。新页面放在 `src/app/` 下即可自动套用。
  - 底部标签：`src/app/(tabs)/_layout.tsx` 的 `Tabs` 里 `animation: "fade"`，150 毫秒淡入，比二级页面轻。
  - 防白屏：`Stack` 的 `contentStyle`、`Tabs` 的 `sceneStyle` 以及窗口底层（`SystemUI.setBackgroundColorAsync`）都用主题的 `background` 色，深色模式转场中不会露出白底。
  - 系统关闭动画时，原生导航会自动跳过动画。
- **动画**：位移和旋转放在同一个 `Animated.View` 会互相覆盖，要分两层；正在消失的元素，父容器高度要固定，否则会跳。

## 10. 安全

- 插件文件里可能有用户的卡密。**不要提交插件文件，也不要把卡密写进代码、日志、文档或提交说明。**
- `signing/`、`credentials.json` 已在 `.gitignore` 里，不要移除。正式签名不要拷进仓库目录。
- 远程仓库是 GitHub 上的 `origin`，主分支 `main`。推送前检查改动里没有上面这些内容。
