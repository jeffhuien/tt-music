import { getStorage } from "@/lib/local-storage";

/** 列表循环、单曲循环、随机播放 */
export type PlayMode = "list" | "one" | "shuffle";

const MODES: PlayMode[] = ["list", "one", "shuffle"];
const DEFAULT_MODE: PlayMode = "list";
const STORAGE_KEY = "play-mode";
// 网页版在服务端渲染时没有存储
const isServer = typeof window === "undefined";

export function readMode(): PlayMode {
  const saved = isServer ? null : getStorage().getItem(STORAGE_KEY);
  return MODES.find((mode) => mode === saved) ?? DEFAULT_MODE;
}

export const saveMode = (mode: PlayMode) => getStorage().setItem(STORAGE_KEY, mode);

/** 点一下按钮后换成的模式 */
export const modeAfter = (mode: PlayMode) => MODES[(MODES.indexOf(mode) + 1) % MODES.length];

/**
 * 随机播放的顺序。提前排好而不是每次现抽：每首都放过一遍才会重复，
 * 而且“上一首”能回到刚听过的歌。用 key 记录，不受队列顺序变化的影响。
 */
export class ShuffleOrder {
  private keys: string[] = [];

  /** 重新排，从 first 开始 */
  reset(all: string[], first: string) {
    this.keys = [first, ...shuffle(all.filter((key) => key !== first))];
  }

  /** 用户点了一首歌：排到当前歌曲后面，再往后仍按原来的顺序 */
  insert(key: string, current: string | undefined) {
    const keys = this.keys.filter((item) => item !== key);
    keys.splice(current === undefined ? 0 : keys.indexOf(current) + 1, 0, key);
    this.keys = keys;
  }

  /** 全部放完后重新排，新一轮不会接着放刚放完的这首 */
  next(current: string) {
    const following = this.keys[this.keys.indexOf(current) + 1];
    if (following !== undefined) return following;
    const others = shuffle(this.keys.filter((key) => key !== current));
    if (others.length === 0) return current;
    const at = 1 + Math.floor(Math.random() * others.length);
    this.keys = [...others.slice(0, at), current, ...others.slice(at)];
    return this.keys[0];
  }

  /** 只看不动：当前歌曲前后各一首。下一首还没排好（这一轮放完才重新排）时没有 */
  peek(current: string, step: 1 | -1): string | undefined {
    return this.keys[this.keys.indexOf(current) + step];
  }

  /** 已经是第一首时返回它自己 */
  previous(current: string) {
    return this.keys[this.keys.indexOf(current) - 1] ?? current;
  }
}

function shuffle(keys: string[]) {
  const result = [...keys];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
