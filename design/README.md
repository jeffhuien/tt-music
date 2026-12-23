# tt-music App 设计稿

用浏览器打开 `index.html` 查看全部页面和状态，顶部切换主题色和深浅色。每个页面也能单独打开，页面之间可以点击跳转。

查看指定状态：`player.html?state=queue&theme=dark&accent=violet`，状态名见 `index.html` 里各稿的链接。

歌名、歌手、歌词和封面都是虚构的示例。

## 页面与接口

| 页面        | 功能                                                           | 插件接口 / 数据                     |
| ----------- | -------------------------------------------------------------- | ----------------------------------- |
| 首页（Tab） | 切换音源；排行榜；推荐歌单，下滑加载更多                       | `charts.list`、`playlists.list`     |
| 搜索        | 切换音源；搜歌曲、搜歌单；加载更多                             | `tracks.search`、`playlists.search` |
| 歌单（Tab） | 本地歌单列表；导入入口                                         | 本地数据                            |
| 歌单详情    | 播放全部；加入本地歌单；删除（仅本地歌单）。排行榜共用此页     | `playlists.get`、`charts.getTracks` |
| 导入歌单    | 选来源、粘贴链接、看进度                                       | `importers[].getTracks`             |
| 播放页      | 歌词、进度、播放 / 暂停、上一首 / 下一首、音质、队列、错误提示 | `tracks.resolve`、`tracks.lyrics`   |
| 我的（Tab） | 插件列表、启用 / 停用、安装；设置入口                          | 插件加载                            |
| 插件详情    | 编辑 config；查看音源和权限；移除                              | `ctx.config`、manifest              |
| 设置        | 主题色；默认音质；关于                                         | 本地数据                            |

## 比原型文档多出的接口

`ceru-host-docs` 把首页分区和歌词排在 P1，这份设计已经用到，实现时要提前：

- 首页：`charts.list`、`charts.getTracks`、`playlists.list`
- 歌词：`tracks.lyrics`

只显示音源实际实现了的分区；`tracks.lyrics` 没有返回时，播放页改为显示大封面。

## 约定

- 点列表里的歌曲：立即播放，当前列表成为播放队列。
- 播放页切换音质会同时改掉设置里的默认音质，两处是同一个值。
- 音质选项来自 manifest 的 `qualities` 与歌曲 `metadata.qualities` 的交集，稿中的四档只是示例。
- 音源、导入来源、占位文字、示例和操作说明都来自插件 manifest，不要写死。
- 没有播放内容时，不显示迷你播放栏。
- 所有弹层都贴底弹出，包括删除、移除的确认框，不用居中对话框。

## 没有做

文档和需求里都没有的功能一律没画：收藏、播放历史、搜索历史、热搜、评论、下载、账号、循环 / 随机、定时关闭、新建空歌单、把单曲加入歌单。

## 样式

- 变量在 `assets/tokens.css`，颜色都是十六进制 / rgba，可以直接用在 RN 里。
- 主题色有 6 个预设：青绿（默认）`teal`、天蓝 `blue`、藤紫 `violet`、莓粉 `rose`、暖橙 `orange`、石墨 `graphite`，每个都有深浅两套。用户在设置页选择，深浅色跟随系统。
- 主题色只用在主按钮、选中项、进度、当前歌曲和当前歌词上，其余文字保持中性色。
- 右上角光晕由 `--glow-a`、`--glow-b` 两个径向渐变叠成，画法见 `app.css` 的 `.phone::before`。它固定在页面背景层，不随内容滚动；播放页的光晕更高。RN 可用 `react-native-svg` 的 `RadialGradient` 做成一个公共背景组件。
- 图标是 Lucide，每个 `<svg>` 的 `data-lucide` 就是图标名，RN 可用 `lucide-react-native`。
- 点击区域不小于 44px，左右边距 20px，列表行高 64px。
- `assets/app.js` 只用于演示交互，不要移植到 App。
