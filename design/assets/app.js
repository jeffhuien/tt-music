// 仅用于设计稿演示：切换状态、主题、弹层。不是业务实现。
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const root = document.documentElement;

// 主题：?theme=dark|light，默认跟随系统
const setTheme = (t) => (root.dataset.theme = t);
setTheme(
  params.get("theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
);

// 主题色：?accent=teal|blue|violet|rose|orange|graphite
function setAccent(name) {
  root.dataset.accent = name;
  for (const b of $$("[data-accent-value]"))
    b.setAttribute("aria-checked", b.dataset.accentValue === name);
}
setAccent(params.get("accent") ?? "teal");
addEventListener("message", (e) => {
  if (e.data?.theme) setTheme(e.data.theme);
  if (e.data?.accent) setAccent(e.data.accent);
});

// 播放页的爱心，封面页和歌词页一起变
function setLiked(liked) {
  for (const b of $$(".like-btn")) {
    b.setAttribute("aria-pressed", liked);
    b.setAttribute("aria-label", liked ? "取消喜欢" : "喜欢");
    $(".icon", b).classList.toggle("solid", liked);
  }
}

// 状态：data-state="a b" 的元素只在 a 或 b 状态显示
function setState(name) {
  document.body.dataset.current = name;
  for (const el of $$("[data-state]")) el.hidden = !el.dataset.state.split(" ").includes(name);
  if (name === "progress") runImport();
  if (name.endsWith("liked")) setLiked(true);
  // 播放页：圆点跟着当前页，歌词页显示后要重新滚到当前行
  for (const d of $$(".dot"))
    d.setAttribute(
      "aria-selected",
      (d.dataset.go === "lyrics") === (name.startsWith("lyrics") || name === "adjust"),
    );
  globalThis.onPlayerState?.();
  const link = $("#link");
  if (link) {
    link.parentElement.classList.toggle("bad", name === "error");
    if (name === "error") {
      link.value = "https://example.com/share/abc";
      $("#start").disabled = false;
    }
  }
}
setState(params.get("state") ?? document.body.dataset.default ?? "default");

let toastTimer;
function toast(text) {
  $(".toast")?.remove();
  const el = Object.assign(document.createElement("div"), {
    className: "toast",
    textContent: text,
  });
  el.setAttribute("role", "status");
  $(".phone").append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2000);
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[href]");
  if (link) {
    // 页面之间跳转时保留主题
    const url = new URL(link.href);
    url.searchParams.set("theme", root.dataset.theme);
    url.searchParams.set("accent", root.dataset.accent);
    link.href = url.href;
    return;
  }
  if (e.target.matches(".overlay"))
    return setState(e.target.dataset.back ?? document.body.dataset.default ?? "default");
  // 播放页里点歌词区域也能换页，那些区域不是按钮，用 data-go 标出来
  const b = e.target.closest("button, [data-go]");
  if (!b) return;
  if (b.dataset.fill) {
    const i = $("#link");
    i.value = b.dataset.fill;
    i.dispatchEvent(new Event("input"));
  }
  if (b.role === "switch") b.setAttribute("aria-checked", b.ariaChecked !== "true");
  if (b.role === "tab")
    for (const t of $$("[role=tab]", b.parentElement)) t.setAttribute("aria-selected", t === b);
  if (b.role === "radio") {
    for (const r of $$("[role=radio]", b.parentElement)) r.setAttribute("aria-checked", r === b);
    if ($(".quality")) $(".quality").textContent = $(".name", b).textContent;
  }
  if (b.matches(".row[data-track]"))
    for (const r of $$(".row[data-track]", b.closest(".list")))
      r.setAttribute("aria-current", r === b);
  // 左滑后点「删除」：直接删掉这一行，不确认
  if (b.matches("[data-remove]")) b.closest(".srow").remove();
  if (b.matches(".like-btn")) {
    const liked = b.getAttribute("aria-pressed") !== "true";
    setLiked(liked);
    toast(liked ? "已加入我喜欢" : "已取消喜欢");
  }
  if (b.dataset.accentValue) {
    setAccent(b.dataset.accentValue);
    // 在总览里点选时，同步到所有页面
    if (parent !== window) parent.postMessage({ accent: b.dataset.accentValue }, "*");
  }
  if (b.dataset.play !== undefined) togglePlay();
  if (b.dataset.reveal) {
    const i = $(b.dataset.reveal);
    i.type = i.type === "password" ? "text" : "password";
    b.setAttribute("aria-pressed", i.type === "text");
  }
  if (b.dataset.once) {
    b.textContent = b.dataset.once;
    b.disabled = true;
  }
  if (b.dataset.clear) {
    const i = $(b.dataset.clear);
    i.value = "";
    i.focus();
  }
  if (b.dataset.toggleAll !== undefined) {
    const picks = $$(".pick");
    const all = picks.every((p) => p.getAttribute("aria-checked") === "true");
    for (const p of picks) p.setAttribute("aria-checked", !all);
    b.textContent = all ? "全选" : "取消全选";
  }
  if (b.dataset.go) setState(b.dataset.go);
  if (b.dataset.toast) toast(b.dataset.toast);
});

// 没有内容时不能提交
for (const i of $$("[data-enables]")) {
  const sync = () => ($(i.dataset.enables).disabled = !i.value.trim());
  i.addEventListener("input", sync);
}

// 从播放页点歌名、歌手过来：带上搜索词，返回时回到播放页
if (params.has("q") && $("#q")) {
  $("#q").value = params.get("q");
  $(".searchrow a.iconbtn").href = "player.html";
}

// ---------- 播放演示 ----------
let playing = true;
function togglePlay() {
  playing = !playing;
  for (const b of $$("[data-play]")) {
    b.setAttribute("aria-label", playing ? "暂停" : "播放");
    $(".i-pause", b).toggleAttribute("hidden", !playing);
    $(".i-play", b).toggleAttribute("hidden", playing);
  }
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const seek = $("#seek");
if (seek) {
  const lines = $$(".lyrics p");
  const box = $(".lyrics");
  const aimBox = $(".lyrics-seek");
  let last;
  let aim; // 手动滑动时对准的那一行；没在滑动时是 undefined
  let timer;
  const scrollTop = (p) => p.offsetTop - box.offsetTop - box.clientHeight * 0.36;
  const render = () => {
    const t = +seek.value;
    seek.style.setProperty("--p", `${(t / seek.max) * 100}%`);
    seek.setAttribute("aria-valuetext", fmt(t));
    $("#now").textContent = fmt(t);
    const on = lines.findLast((l) => +l.dataset.t <= t);
    // 封面页的两行：当前行和下一行
    if ($("#cl-now")) {
      $("#cl-now").textContent = on?.textContent ?? "";
      $("#cl-next").textContent = (on ? lines[lines.indexOf(on) + 1] : lines[0])?.textContent ?? "";
    }
    if (on === last) return;
    last?.classList.remove("on");
    on?.classList.add("on");
    // 手动滑动期间不自动滚动
    if (on && !aim)
      box.scrollTo({
        top: scrollTop(on),
        behavior:
          last && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto",
      });
    last = on;
  };
  // 手动滑动：停下 3 秒后按钮消失，歌词滚回当前行
  const stopBrowsing = () => {
    clearTimeout(timer);
    aim?.classList.remove("aim");
    aim = undefined;
    aimBox.hidden = true;
    if (last) box.scrollTo({ top: scrollTop(last), behavior: "smooth" });
  };
  for (const e of ["wheel", "touchstart", "touchmove"]) {
    box.addEventListener(
      e,
      () => {
        aim ??= last ?? lines[0];
        clearTimeout(timer);
        timer = setTimeout(stopBrowsing, 3000);
      },
      { passive: true },
    );
  }
  box.addEventListener("scroll", () => {
    if (!aim) return; // 自动滚动，不处理
    const y = box.scrollTop + box.clientHeight * 0.36;
    const gap = (p) => Math.abs(p.offsetTop - box.offsetTop - y);
    const next = lines.reduce((a, p) => (gap(p) < gap(a) ? p : a));
    aim.classList.remove("aim");
    aim = next;
    if (aim !== last) aim.classList.add("aim");
    $("#lyric-time").textContent = fmt(+aim.dataset.t);
    aimBox.hidden = false;
  });
  // 点高亮条跳到这一行播放，条和时间再留 1 秒，然后恢复自动跟随
  $("#lyric-play").addEventListener("click", () => {
    seek.value = aim.dataset.t;
    if (!playing) togglePlay();
    clearTimeout(timer);
    timer = setTimeout(stopBrowsing, 1000);
    render();
  });
  // 歌词调整：字号和对齐，点了立刻生效并记住；歌词保持对准当前行
  const adjust = (key, value) => {
    $(".phone").dataset[key] = value;
    for (const b of $$(`.adjust-row [data-${key}]`))
      b.setAttribute("aria-selected", b.dataset[key] === value);
    if (last) box.scrollTo({ top: scrollTop(last) });
  };
  for (const [key, initial] of [
    ["size", "medium"],
    ["align", "left"],
  ]) {
    adjust(key, params.get(key) ?? localStorage.getItem(`lyric-${key}`) ?? initial);
    for (const b of $$(`.adjust-row [data-${key}]`))
      b.addEventListener("click", () => {
        adjust(key, b.dataset[key]);
        localStorage.setItem(`lyric-${key}`, b.dataset[key]);
      });
  }
  seek.addEventListener("input", render);
  globalThis.onPlayerState = () => {
    last = undefined;
    if (document.body.dataset.current === "opening") seek.value = 0;
    render();
  };
  globalThis.onPlayerState();
  setInterval(() => {
    const stopped = ["limited", "auth", "opening", "buffering"];
    if (!playing || stopped.includes(document.body.dataset.current)) return;
    seek.value = +seek.value >= +seek.max ? 0 : +seek.value + 1;
    render();
  }, 1000);
}

// ---------- 导入进度演示 ----------
let importTimer;
function runImport() {
  if (params.has("still")) return;
  let n = 0;
  clearInterval(importTimer);
  importTimer = setInterval(() => {
    if (document.body.dataset.current !== "progress") return clearInterval(importTimer);
    n = Math.min(128, n + 8);
    $("#got").textContent = n;
    $("[role=progressbar]").setAttribute("aria-valuenow", n);
    $("#bar").style.transform = `scaleX(${n / 128})`;
    if (n === 128) {
      clearInterval(importTimer);
      setTimeout(() => setState("done"), 300);
    }
  }, 180);
}
