import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { unzlibSync } from "fflate";

import type { CoverColors } from "./cover-colors";

export type { CoverColors };

/** 封面缩成这么大再取色：上下各一半，每半边有几百个点就够算主色 */
const SAMPLE = 24;

/** 封面最上面这一段（占封面高度的比例）压着状态栏和收起按钮，看它的亮度决定图标深浅 */
const COVER_TOP_RATIO = 0.2;
/** 图标背后的颜色亮度低于这个值用浅色图标，否则用深色图标（黑白两种图标对比度相同的亮度，约 0.18） */
const ICON_DARK_BELOW_LUMINANCE = 0.18;

let counter = 0;

/**
 * 读出封面上半部分和下半部分的主色。
 * 做法：下载封面 → 用 expo-image-manipulator 缩成小图（Expo Go 自带）→ 在 JS 里解出像素求平均。
 * 失败时抛出错误，调用方当作没有封面处理。
 */
export async function readCoverColors(url: string, signal: AbortSignal): Promise<CoverColors> {
  counter += 1;
  const source = new File(Paths.cache, `cover-source-${Date.now()}-${counter}`);
  let small: File | undefined;
  try {
    await File.downloadFileAsync(url, source, { signal, idempotent: true });
    const image = await ImageManipulator.manipulate(source.uri)
      .resize({ width: SAMPLE, height: SAMPLE })
      .renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.PNG });
    small = new File(saved.uri);
    const pixels = decodePng(new Uint8Array(await small.arrayBuffer()));
    const { top, bottom, darkBackground } = chooseText(
      mainColor(pixels, 0, pixels.height / 2),
      mainColor(pixels, pixels.height / 2, pixels.height),
    );
    const coverTop = averageColor(pixels, 0, Math.ceil(pixels.height * COVER_TOP_RATIO));
    return {
      top: css(top),
      bottom: css(bottom),
      darkBackground,
      coverTopDark: luminance(coverTop) < ICON_DARK_BELOW_LUMINANCE,
    };
  } finally {
    if (source.exists) source.delete();
    if (small?.exists) small.delete();
  }
}

type Pixels = { width: number; height: number; channels: number; data: Uint8Array };

/** 解 8 位的 RGB / RGBA PNG（expo-image-manipulator 输出的就是这两种） */
function decodePng(bytes: Uint8Array): Pixels {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  let channels = 0;
  const parts: Uint8Array[] = [];
  // 前 8 个字节是 PNG 标记；之后每块：长度(4) 类型(4) 数据 校验(4)
  for (let pos = 8; pos + 8 <= bytes.length;) {
    const length = view.getUint32(pos);
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const body = bytes.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = view.getUint32(pos + 8);
      height = view.getUint32(pos + 12);
      const [depth, colorType, , , interlace] = body.subarray(8);
      if (depth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
        throw new Error("不支持的 PNG 格式");
      }
      channels = colorType === 6 ? 4 : 3;
    } else if (type === "IDAT") {
      parts.push(body);
    }
    pos += 12 + length;
  }

  const compressed = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    compressed.set(part, offset);
    offset += part.length;
  }
  const raw = unzlibSync(compressed);

  // 每行开头 1 个字节是滤波方式，要按它还原成真实像素
  const stride = width * channels;
  const data = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i];
      const left = i >= channels ? data[y * stride + i - channels] : 0;
      const up = y > 0 ? data[(y - 1) * stride + i] : 0;
      const upLeft = y > 0 && i >= channels ? data[(y - 1) * stride + i - channels] : 0;
      data[y * stride + i] = (x + predict(filter, left, up, upLeft)) & 255;
    }
  }
  return { width, height, channels, data };
}

function predict(filter: number, left: number, up: number, upLeft: number) {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter === 4) {
    // Paeth：在 left、up、upLeft 里挑最接近 left + up - upLeft 的
    const p = left + up - upLeft;
    const pa = Math.abs(p - left);
    const pb = Math.abs(p - up);
    const pc = Math.abs(p - upLeft);
    return pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
  }
  return 0;
}

/** 取 [from, to) 行的主色：求平均，颜色越鲜艳权重越大，免得灰白背景把封面的主色冲淡 */
function mainColor({ width, channels, data }: Pixels, from: number, to: number) {
  let r = 0;
  let g = 0;
  let b = 0;
  let total = 0;
  for (let y = from; y < to; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      const [pr, pg, pb] = [data[i], data[i + 1], data[i + 2]];
      const saturation = (Math.max(pr, pg, pb) - Math.min(pr, pg, pb)) / 255;
      const weight = 0.2 + saturation;
      r += pr * weight;
      g += pg * weight;
      b += pb * weight;
      total += weight;
    }
  }
  return [r / total, g / total, b / total] as const;
}

/** 取 [from, to) 行的平均色，不加权：看的是肉眼实际看到的亮度 */
function averageColor({ width, channels, data }: Pixels, from: number, to: number) {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let y = from; y < to; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
  }
  const count = (to - from) * width;
  return [r / count, g / count, b / count] as const;
}

type Rgb = readonly [number, number, number];

const css = ([r, g, b]: Rgb) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

/** 亮度 0（黑）~ 1（白），公式见 WCAG */
function luminance(rgb: Rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 深色字要在最暗的那个颜色上也有 7:1 的对比度（亮度约 0.3），次要文字比正文浅，要留余量 */
const DARK_TEXT_MIN_LUMINANCE = 0.3;
/** 浅色字时背景的亮度上限。比这亮的颜色整体压暗，免得中间色调上浅色字看不清 */
const LIGHT_TEXT_MAX_LUMINANCE = 0.12;

/**
 * 按背景选字色：上下两色都够亮才用深色字，否则用浅色字，并把背景压暗到浅色字看得清。
 * 中间色调两种字色都不清楚，所以归到浅色字这边。
 */
function chooseText(top: Rgb, bottom: Rgb) {
  if (Math.min(luminance(top), luminance(bottom)) >= DARK_TEXT_MIN_LUMINANCE) {
    return { top, bottom, darkBackground: false };
  }
  let scale = 1;
  while (
    scale > 0.1 &&
    Math.max(luminance(scaled(top, scale)), luminance(scaled(bottom, scale))) >
      LIGHT_TEXT_MAX_LUMINANCE
  ) {
    scale -= 0.05;
  }
  return { top: scaled(top, scale), bottom: scaled(bottom, scale), darkBackground: true };
}

const scaled = ([r, g, b]: Rgb, scale: number): Rgb => [r * scale, g * scale, b * scale];
