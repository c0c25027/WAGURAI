/** 数学の補助関数と、シード付き乱数です。 */

/** 値を範囲に収めます。@param {number} v 値 @param {number} a 下限 @param {number} b 上限 @returns {number} */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** 線形補間します。@param {number} a 始点 @param {number} b 終点 @param {number} t 割合 @returns {number} */
export const lerp = (a, b, t) => a + (b - a) * t;
/** 時間に依存しない減衰補間です。@param {number} a 現在値 @param {number} b 目標値 @param {number} k 速さ @param {number} dt 秒 @returns {number} */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
/** 滑らかな段差関数です。@param {number} a 開始 @param {number} b 終了 @param {number} x 入力 @returns {number} 0〜1 */
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** 角度の差を -π〜π で返します。@param {number} a 元 @param {number} b 先 @returns {number} */
export const angDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** シードから同じ列を再現できる乱数です(mulberry32)。 */
export class Rng {
  /** @param {number} seed 種 */
  constructor(seed) {
    this.s = seed >>> 0;
  }
  /** @returns {number} 0以上1未満の乱数 */
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** @param {number} a 下限 @param {number} b 上限 @returns {number} 範囲内の実数 */
  range(a, b) {
    return a + (b - a) * this.next();
  }
  /** @param {number} n 個数 @returns {number} 0〜n-1 の整数 */
  int(n) {
    return Math.floor(this.next() * n);
  }
  /** @template T @param {T[]} a 配列 @returns {T} 要素を1つ返します */
  pick(a) {
    return a[this.int(a.length)];
  }
}

/**
 * 点が多角形の内側にあるかを、交差数で判定します。
 * @param {number} x 点のX @param {number} z 点のZ @param {number[]} p [x0,z0,x1,z1,...] @returns {boolean}
 */
export function inPoly(x, z, p) {
  let c = false;
  const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const zi = p[i + 1],
      zj = p[j + 1];
    if (zi > z !== zj > z && x < ((p[j] - p[i]) * (z - zi)) / (zj - zi) + p[i]) c = !c;
  }
  return c;
}
/** 多角形の面積(絶対値)を返します。@param {number[]} p 頂点列 @returns {number} */
export function polyArea(p) {
  let a = 0;
  const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += (p[j] + p[i]) * (p[j + 1] - p[i + 1]);
  return Math.abs(a) / 2;
}
