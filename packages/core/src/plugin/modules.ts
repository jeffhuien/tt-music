import { TextDecoder } from "@exodus/bytes/encoding.js";
import { cbc, ecb } from "@noble/ciphers/aes.js";
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha256, sha512 } from "@noble/hashes/sha2.js";
import { Buffer } from "buffer";
import { decompressSync, unzlibSync } from "fflate";

import type { PluginHost } from "./host.ts";

// 宿主提供给插件的模块，方法与官方 SDK 的 compat 目录一致，
// 用法接近 Node 的同名方法，但只支持各平台接口用得到的算法。

type Data = string | Uint8Array;
type Encoding = "hex" | "base64";

const hashes = { md5, sha1, sha256, sha512 };
const RSA_NO_PADDING = 3;

/** 字符串按 UTF-8 转换 */
const toBytes = (data: Data) =>
  new Uint8Array(typeof data === "string" ? Buffer.from(data, "utf8") : data);

export function createModules(host: PluginHost) {
  const randomBytes = (size: number) => Buffer.from(host.randomBytes(size));

  const modules: Record<string, unknown> = {
    "@ceru/crypto": {
      createHash,
      createCipheriv: createAes("encrypt"),
      createDecipheriv: createAes("decrypt"),
      publicEncrypt,
      randomBytes,
      randomUUID() {
        const bytes = randomBytes(16);
        bytes[6] = (bytes[6]! & 0x0f) | 0x40;
        bytes[8] = (bytes[8]! & 0x3f) | 0x80;
        return bytes.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
      },
      constants: { RSA_NO_PADDING },
    },
    "@ceru/compression": { unzipSync, inflate },
    "@ceru/encoding": {
      decode: (bytes: Uint8Array, encoding: string) => new TextDecoder(encoding).decode(bytes),
    },
  };

  return (name: string) => {
    if (!modules[name]) throw new Error(`宿主还没有提供模块 ${name}`);
    return modules[name];
  };
}

function createHash(name: string) {
  const algorithm = hashes[name.toLowerCase() as keyof typeof hashes];
  if (!algorithm) throw new Error(`不支持的哈希算法 ${name}`);
  const hash = algorithm.create();
  const api = {
    update(value: Data) {
      hash.update(toBytes(value));
      return api;
    },
    digest(encoding?: Encoding) {
      const result = Buffer.from(hash.digest());
      return encoding ? result.toString(encoding) : result;
    },
  };
  return api;
}

/** 目前只有 AES 的 ECB、CBC 模式，PKCS#7 填充 */
const createAes =
  (direction: "encrypt" | "decrypt") => (algorithm: string, key: Data, iv: Data | null) => {
    const [, bits, mode] = /^aes-(128|192|256)-(ecb|cbc)$/i.exec(algorithm) ?? [];
    if (!mode) throw new Error(`不支持的加密算法 ${algorithm}`);
    const keyBytes = toBytes(key);
    if (keyBytes.length * 8 !== Number(bits)) throw new Error("密钥长度不对");
    const cipher = mode.toLowerCase() === "ecb" ? ecb(keyBytes) : cbc(keyBytes, toBytes(iv ?? ""));

    const chunks: Uint8Array[] = [];
    return {
      // 数据先攒着，在 final 里一次处理
      update(value: Data) {
        chunks.push(toBytes(value));
        return Buffer.alloc(0);
      },
      final: () => Buffer.from(cipher[direction](new Uint8Array(Buffer.concat(chunks)))),
    };
  };

/** RSA 公钥加密，只支持无填充 */
function publicEncrypt(options: { key: Data; padding?: number }, value: Data) {
  if (options.padding !== RSA_NO_PADDING) throw new Error("RSA 只支持无填充");
  const pem = Buffer.from(toBytes(options.key)).toString("utf8");
  const [modulus, exponent] = readPublicKey(pem);
  const size = Math.ceil(modulus.toString(16).length / 2);
  const data = toBytes(value);
  const message = toBigInt(data);
  if (data.length !== size || message >= modulus) throw new Error("RSA 数据长度不对");

  let result = 1n;
  let base = message;
  for (let rest = exponent; rest > 0n; rest >>= 1n) {
    if (rest & 1n) result = (result * base) % modulus;
    base = (base * base) % modulus;
  }
  return Buffer.from(result.toString(16).padStart(size * 2, "0"), "hex");
}

const toBigInt = (bytes: Uint8Array) => BigInt(`0x${Buffer.from(bytes).toString("hex") || "0"}`);

/** 从 PEM 里取出模数和指数。它们是 DER 结构中仅有的两个整数 */
function readPublicKey(pem: string): [modulus: bigint, exponent: bigint] {
  const der = Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ""), "base64");
  const integers: bigint[] = [];

  function read(start: number, end: number) {
    let at = start;
    while (at < end) {
      const tag = der[at]!;
      let length = der[at + 1]!;
      at += 2;
      if (length & 0x80) {
        const size = length & 0x7f;
        length = der.readUIntBE(at, size);
        at += size;
      }
      if (tag === 0x02) integers.push(toBigInt(der.subarray(at, at + length)));
      // SEQUENCE；BIT STRING 的第一个字节是填充位数，跳过
      else if (tag === 0x30) read(at, at + length);
      else if (tag === 0x03) read(at + 1, at + length);
      at += length;
    }
  }

  read(0, der.length);
  const [modulus, exponent] = integers;
  if (integers.length !== 2 || !modulus || !exponent) throw new Error("无法识别的 RSA 公钥");
  return [modulus, exponent];
}

/** gzip 或 zlib */
const unzipSync = (input: Uint8Array) => Buffer.from(decompressSync(new Uint8Array(input)));

/** 不能用 setTimeout 回调：App 在后台时定时器不走，会卡住插件之后的所有请求 */
function inflate(
  input: Uint8Array,
  callback: (error: Error | null, result?: Buffer) => void,
): void {
  let result: Buffer;
  try {
    result = Buffer.from(unzlibSync(new Uint8Array(input)));
  } catch (error) {
    queueMicrotask(() => callback(error as Error));
    return;
  }
  queueMicrotask(() => callback(null, result));
}
