// 几个页面共用的示例数据、列表、弹层和底部，只用于设计稿演示，不是业务实现。
// 图标是 Lucide，页面里写 <svg data-lucide="图标名"></svg> 即可
const ICONS = {
  play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />',
  pause:
    '<rect x="14" y="3" width="5" height="18" rx="1" /><rect x="5" y="3" width="5" height="18" rx="1" />',
  "skip-forward":
    '<path d="M21 4v16" /><path d="M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z" />',
  ellipsis:
    '<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />',
  plus: '<path d="M5 12h14" /><path d="M12 5v14" />',
  "chevron-right": '<path d="m9 18 6-6-6-6" />',
  "chevron-left": '<path d="m15 18-6-6 6-6" />',
  link: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" /><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" /><path d="m9 15 6-6" />',
  "refresh-cw":
    '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" />',
  trash:
    '<path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />',
  settings:
    '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /><circle cx="12" cy="12" r="3" />',
  puzzle:
    '<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z" />',
  "file-up":
    '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5" /><path d="M12 12v6" /><path d="m15 15-3-3-3 3" />',
  x: '<path d="M18 6 6 18" /><path d="m6 6 12 12" />',
  check: '<path d="M20 6 9 17l-5-5" />',
  "circle-alert": '<circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" />',
  import:
    '<path d="M12 3v12" /><path d="m8 11 4 4 4-4" /><path d="M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4" />',
  house:
    '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  "list-music":
    '<path d="M16 5H3" /><path d="M11 12H3" /><path d="M11 19H3" /><path d="M21 16V5" /><circle cx="18" cy="16" r="3" />',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />',
  history:
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" />',
  heart:
    '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />',
  "heart-off":
    '<path d="M10.5 4.893a5.5 5.5 0 0 1 1.091.931.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 1.872-1.002 3.356-2.187 4.655" /><path d="m16.967 16.967-3.459 3.346a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5a5.5 5.5 0 0 1 2.747-4.761" /><path d="m2 2 20 20" />',
  "chevron-down": '<path d="m6 9 6 6 6-6" />',
  "sliders-horizontal":
    '<path d="M10 5H3" /><path d="M12 19H3" /><path d="M14 3v4" /><path d="M16 17v4" /><path d="M21 12h-9" /><path d="M21 19h-5" /><path d="M21 5h-7" /><path d="M8 10v4" /><path d="M8 12H3" />',
  repeat:
    '<path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" />',
  "skip-back":
    '<path d="M17.971 4.285A2 2 0 0 1 21 6v12a2 2 0 0 1-3.029 1.715l-9.997-5.998a2 2 0 0 1-.003-3.432z" /><path d="M3 20V4" />',
  "list-plus":
    '<path d="M16 5H3" /><path d="M11 12H3" /><path d="M16 19H3" /><path d="M18 9v6" /><path d="M21 12h-6" />',
};
const icon = (name, cls = "") => `<svg class="${cls}" data-lucide="${name}"></svg>`;
const cover = (id) => `<img class="cover" src="assets/covers/${id}.svg" alt="" />`;
const BARS = '<span class="bars" role="img" aria-label="正在播放"><i></i><i></i><i></i></span>';

// 示例数据，全部虚构。liked 表示已经在「我喜欢」里
const SONGS = [
  {
    name: "晚风经过第七站",
    artist: "林屿",
    album: "末班地铁",
    cover: "01",
    time: "4:08",
    tag: "母带",
    top: true,
    cached: true,
    liked: true,
  },
  {
    name: "把夏天寄给你",
    artist: "周末海岸",
    album: "把夏天寄给你",
    cover: "07",
    time: "3:42",
    tag: "无损",
    cached: true,
  },
  {
    name: "海边的信号灯",
    artist: "北野",
    album: "回信",
    cover: "08",
    time: "3:36",
    tag: "Hi-Res",
    top: true,
    liked: true,
  },
  { name: "不下雨的星期三", artist: "许听澜", album: "气象台", cover: "03", time: "3:27" },
  {
    name: "山谷回信",
    artist: "北野、苏木",
    album: "回信",
    cover: "02",
    time: "5:02",
    tag: "全景声",
    top: true,
    cached: true,
    liked: true,
  },
  {
    name: "凌晨四点的便利店",
    artist: "陈知遥",
    album: "城市失眠录",
    cover: "05",
    time: "4:31",
    tag: "无损",
  },
  {
    name: "旧相机",
    artist: "何以舟",
    album: "三十六张底片",
    cover: "04",
    time: "3:55",
    tag: "无损",
    cached: true,
    liked: true,
  },
  {
    name: "向海的房间",
    artist: "林屿",
    album: "末班地铁",
    cover: "06",
    time: "4:16",
    tag: "母带",
    top: true,
  },
  {
    name: "月亮背面",
    artist: "沈星野",
    album: "轨道之外",
    cover: "09",
    time: "4:44",
    tag: "Hi-Res",
    top: true,
    liked: true,
  },
];
// 「我喜欢」里的歌，最新喜欢的排最前
const LIKED = [
  ...SONGS.filter((song) => song.liked),
  {
    name: "第十三封信",
    artist: "陈小满",
    album: "第十三封信",
    cover: "12",
    time: "4:12",
    tag: "无损",
  },
  {
    name: "慢一点，再慢一点",
    artist: "周末海岸",
    album: "慢一点",
    cover: "10",
    time: "4:59",
    cached: true,
  },
  {
    name: "蓝色信号灯",
    artist: "无人电台",
    album: "调频 98.6",
    cover: "11",
    time: "3:36",
    tag: "无损",
  },
];
// source 是歌单的来源，有来源的才能更新
const PLAYLISTS = [
  { name: "傍晚六点，吹着晚风回家", count: 128, cover: "01", source: "链接导入" },
  { name: "深夜写字楼，适合戴耳机的 50 首", count: 50, cover: "05", source: "链接导入" },
  { name: "周末开车听", count: 24, cover: "10" },
  { name: "睡前半小时", count: 32, cover: "09" },
  { name: "热歌榜", count: 100, cover: "chart-1", source: "排行榜" },
  { name: "三十六张底片", count: 18, cover: "04" },
  { name: "雨天窗边", count: 41, cover: "11", source: "链接导入" },
];

// ---------- 歌曲行 ----------
// 左滑时歌曲行不动，按钮从右边盖上来，还看得到是哪首歌。从左到右：喜欢、加入歌单、删除。删除前面空 8，和其他按钮分开
const swipeButtons = (song, kind) => `
  <div class="acts">
    <button class="act like">${song.liked || kind === "liked" ? `${icon("heart-off")}取消喜欢` : `${icon("heart")}喜欢`}</button>
    <button class="act">${icon("list-plus")}加入歌单</button>
    ${kind === "local" ? `<button class="act danger" data-remove>${icon("trash")}删除</button>` : ""}
  </div>`;

/** kind：online 在线列表，local 本地歌单和播放历史（多一个删除），liked 我喜欢 */
function songRow(song, { kind, open, pick, current }) {
  const tag = song.tag ? `<span class="tag ${song.top ? "top" : ""}">${song.tag}</span>` : "";
  const cached = song.cached
    ? '<svg class="cached" viewBox="0 0 24 24" role="img" aria-label="已缓存"><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>'
    : "";
  // 「我喜欢」里每首都喜欢，不用再标
  const heart = song.liked && kind !== "liked" ? icon("heart", "solid liked-mark") : "";
  return `
    <div class="srow ${kind} ${open ? "open" : ""}">
      <button class="row" data-track aria-current="${Boolean(current)}">
        ${pick === undefined ? "" : `<span class="pick" aria-checked="${pick}">${pick ? icon("check") : ""}</span>`}
        <span class="art">${cover(song.cover)}${current ? BARS : ""}</span>
        <span class="main"><span class="name clip">${song.name}</span>
        <span class="sub clip">${cached}${tag}${song.artist} · ${song.album}</span></span>
        <span class="end">${heart}<span class="time">${song.time}</span></span>
      </button>
      ${open ? swipeButtons(song, kind) : ""}
    </div>`;
}

// <div data-songs="online" data-open="1">：open 是左滑展开的那一行，从 0 数
for (const el of document.querySelectorAll("[data-songs]")) {
  const kind = el.dataset.songs;
  const { open, picks, from = 0, to = 99 } = el.dataset;
  const songs = kind === "liked" ? LIKED : SONGS;
  el.innerHTML = songs
    .slice(from, to)
    .map((song, i) =>
      songRow(song, {
        kind,
        open: open === String(i),
        pick: picks && picks.split(",").includes(String(i)),
        current: song === SONGS[0] && !picks,
      }),
    )
    .join("");
}

// ---------- 我喜欢的入口：「我的」和「歌单」两页共用 ----------
// data-liked：有歌时 86，没有歌时 0；多选时 locked
for (const el of document.querySelectorAll("[data-liked]")) {
  const { liked, hint } = el.dataset;
  const empty = liked === "0";
  el.outerHTML = `
    <div class="liked-card ${liked === "locked" ? "locked" : ""}" ${el.dataset.state ? `data-state="${el.dataset.state}"` : ""}>
      <a href="liked.html${empty ? "?state=empty" : ""}">
        <span class="stack">${empty ? "" : cover("08") + cover("01")}<span class="heart">${icon("heart", "solid")}</span></span>
        <span class="main"><span class="name">我喜欢</span><span class="sub">${hint ?? "86 首"}</span></span>
      </a>
      ${empty || liked === "locked" ? "" : `<button class="iconbtn go" aria-label="播放我喜欢">${icon("play", "solid")}</button>`}
    </div>`;
}

// ---------- 歌单行 ----------
// <div data-playlists="manage">：manage 是「歌单」页的完整样式，brief 是「我的」里的简化样式；open 是左滑展开的那一行
for (const el of document.querySelectorAll("[data-playlists]")) {
  const { playlists: kind, count = 99, picks, open } = el.dataset;
  el.innerHTML = PLAYLISTS.slice(0, count)
    .map(({ name, count: n, cover: c, source }, i) => {
      const checked = picks?.split(",").includes(String(i));
      const from = source && kind === "manage" ? ` · ${icon("refresh-cw")}${source}` : "";
      return `
        <div class="plrow">
          <a class="row ${kind === "manage" ? "tall" : ""}" href="playlist.html?state=local">
            ${picks ? `<span class="pick" aria-checked="${checked}">${checked ? icon("check") : ""}</span>` : ""}
            ${cover(c)}
            <span class="main"><span class="name">${name}</span><span class="sub clip">${n} 首${from}</span></span>
          </a>
          ${
            open === String(i)
              ? `<div class="acts"><button class="act" data-go="update">${icon("refresh-cw")}更新</button><button class="act danger" data-go="delete">${icon("trash")}删除</button></div>`
              : ""
          }
          ${
            picks
              ? ""
              : `<button class="iconbtn playbtn" aria-label="播放 ${name}">${icon("play", "solid")}</button>
          <button class="iconbtn morebtn" aria-label="${name} 的更多操作" data-go="more">${icon("ellipsis")}</button>`
          }
        </div>`;
    })
    .join("");
}

// ---------- 弹层 ----------
const sheet = (state, title, body) => `
  <div class="overlay" data-state="${state}">
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${title}">
      <header><h2 class="clip">${title}</h2><button class="iconbtn" aria-label="关闭" data-go="default">${icon("x")}</button></header>
      ${body}
    </section>
  </div>`;
const option = (name, title, sub, attrs = "", cls = "") => `
  <button class="row ${cls}" ${attrs}>
    <span class="badge plain">${icon(name)}</span>
    <span class="main"><span class="name">${title}</span>${sub ? `<span class="sub">${sub}</span>` : ""}</span>
  </button>`;
const input = (id, label, button, done) => `
  <div class="field">
    <div class="control"><input id="${id}" type="text" aria-label="${label}" placeholder="${label}" data-enables="#${id}-ok" /></div>
    <button id="${id}-ok" class="btn primary" disabled data-go="default" data-toast="${done}">${button}</button>
  </div>`;
const confirmBox = (state, title, text, ok, cls, done) => `
  <div class="overlay" data-state="${state}">
    <div class="dialog" role="alertdialog" aria-modal="true" aria-label="${title}">
      <h2>${title}</h2><p>${text}</p>
      <div><button class="btn" data-go="default">取消</button><button class="btn ${cls}" data-go="default" data-toast="${done}">${ok}</button></div>
    </div>
  </div>`;
const plugin = (sub, cls, error = "") => `
  <div class="plugin">
    <a class="row" href="plugin.html"><span class="badge" aria-hidden="true">聆</span>
      <span class="main"><span class="name clip">聆澜音源</span><span class="sub ${cls}">${sub}</span></span>${icon("chevron-right", "sm muted")}</a>
    <div class="enable"><span>启用</span><button class="switch" role="switch" aria-checked="true" aria-label="启用 聆澜音源"></button></div>
  </div>
  ${error ? `<p class="error" role="alert">${icon("circle-alert", "sm")}${error}</p>` : ""}
  <div class="sheet-foot"><button class="btn" data-go="install">${icon("plus", "sm")}安装插件</button></div>`;

const target = PLAYLISTS[1];
const SHEETS = {
  // 「我的」和「歌单」两页共用：新建或导入、单个歌单的操作
  playlist:
    sheet(
      "add",
      "添加歌单",
      `<div class="list">${option("plus", "新建歌单", "取个名字，再把喜欢的歌加进来", 'data-go="create"')}${option("import", "导入歌单", "粘贴其他平台的歌单链接")}</div>`,
    ) +
    sheet("create", "新建歌单", input("name", "歌单名称", "创建", "已创建")) +
    sheet(
      "more",
      target.name,
      `<div class="list">${option("play", "播放全部", "", 'data-go="default"')}${option("refresh-cw", "更新", "用原歌单的最新内容替换现在的歌", 'data-go="update"')}${option("trash", "删除", "", 'data-go="delete"', "danger")}</div>`,
    ) +
    confirmBox(
      "update",
      "更新这个歌单？",
      "会用原歌单的最新内容替换当前歌曲。",
      "更新",
      "primary",
      "已更新，共 50 首",
    ) +
    confirmBox(
      "delete",
      "删除这个歌单？",
      `“${target.name}”将从本机删除，不影响原平台上的歌单。`,
      "删除",
      "danger",
      "已删除",
    ) +
    confirmBox(
      "delete-many",
      "删除 2 个歌单？",
      "选中的歌单将从本机删除，不影响原平台上的歌单。",
      "删除",
      "danger",
      "已删除",
    ),
  plugin:
    sheet("plugins", "插件", plugin("9.1.6 · 6 个音源", "")) +
    sheet("plugins-failed", "插件", plugin("插件文件丢失，请重新安装", "bad")) +
    sheet(
      "install-failed",
      "插件",
      plugin("9.1.6 · 6 个音源", "", "安装失败：这不是有效的插件文件"),
    ) +
    sheet(
      "install",
      "安装插件",
      `<div class="list">${option("file-up", "从本地文件", "选择 .js 插件文件")}${option("link", "从链接", "输入插件 .js 文件的链接", 'data-go="link"')}</div>`,
    ) +
    sheet("link", "安装插件", input("url", "粘贴插件 .js 文件的链接", "安装", "正在安装…")),
};
for (const el of document.querySelectorAll("[data-sheets]"))
  el.outerHTML = el.dataset.sheets
    .split(" ")
    .map((name) => SHEETS[name])
    .join("");

// ---------- 状态栏和底部 ----------
// 页面里已经写了的不重复加
if (!document.querySelector(".status"))
  document
    .querySelector(".phone")
    .insertAdjacentHTML(
      "afterbegin",
      '<div class="status" aria-hidden="true"><span>9:41</span><i></i></div>',
    );

const tab = (href, name, title, current) =>
  `<a href="${href}" ${current ? 'aria-current="page"' : ""}>${icon(name)}${title}</a>`;
const dock = document.querySelector(".dock:empty");
if (dock) {
  // data-page 是当前标签，二级页面没有标签栏；data-mini 写明哪些状态有迷你播放栏，没有播放内容时不显示
  const { page, mini } = dock.dataset;
  dock.innerHTML = `
    <div ${mini ? `data-state="${mini}"` : ""}><div class="mini">
      <a class="row" href="player.html" aria-label="打开播放页">${cover("01")}
        <span class="main"><span class="name clip">晚风经过第七站</span><span class="sub clip">林屿</span></span></a>
      <button class="iconbtn" aria-label="暂停">${icon("pause", "solid")}</button>
      <button class="iconbtn" aria-label="下一首">${icon("skip-forward", "solid")}</button>
    </div></div>
    ${page ? `<nav class="tabs" aria-label="主导航">${tab("home.html", "house", "首页")}${tab("playlists.html", "list-music", "歌单", page === "playlists")}${tab("mine.html", "user", "我的", page === "mine")}</nav>` : ""}
    <div class="safe"></div>`;
}

// ?state=end：看滑到最下面的样子
if (new URLSearchParams(location.search).get("state") === "end")
  addEventListener("load", () => document.querySelector(".scroll").scrollTo(0, 9999));

for (const svg of document.querySelectorAll("svg[data-lucide]")) {
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  svg.innerHTML = ICONS[svg.dataset.lucide];
}
