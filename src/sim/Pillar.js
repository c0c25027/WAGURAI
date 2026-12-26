import { Boss } from './Boss.js';
import { clamp } from './math.js';

/** 太さ1の体を描いたときの、大きさ1あたりの半径です(SerpentView の体の太さの式から決まります)。 */
export const BODY = 1.387;
/** 体を1周するときに、体の太さのほかに見こむ余裕です。gap は大きさ1あたりの隙間の下限、slack は長さの倍率です。 */
export const WRAP = { gap: 2.6, slack: 1.1 };

/**
 * 地面を貫いて立つ、太い体(柱)を持つ主の土台です。触れても押し出されるだけで、輪をかけると傷つきます。
 * 柱の太さと、傷の決まりは、継ぐ側が決めます。
 */
export class Pillar extends Boss {
  /** 立っている柱です。@type {{x:number,z:number,a?:object}[]} */
  cols = [];
  /** 自分の龍の、見た目の体の半径です。@returns {number} */
  get _mine() {
    const d = this.game.d;
    return BODY * d.bulk * d.size * d.g;
  }
  /** 体の輪と柱の間に要る隙間です。@returns {number} */
  get _gap() {
    const d = this.game.d;
    return Math.max(WRAP.gap * d.g * d.size, this._mine + 0.5 * d.g);
  }
  /** 自分の龍の体で、柱を1周できる度合いです。1以上なら、囲めます。@returns {number} */
  get fit() {
    return this.game.d.length / (6.2832 * (this.r + this._gap) * WRAP.slack);
  }
  /** 囲むべき相手です。@returns {object} */
  aim() {
    return this;
  }
  /** 頭を留める、固い所です。ふつうは柱だけです。@returns {{x:number,z:number}[]} */
  get solid() {
    return this.cols;
  }
  /** 柱は固いため、頭を外へ滑らせます。触れても、傷つきません。@param {number} dt 秒 */
  fend(dt) {
    const g = this.game,
      p = g.d.path,
      w = this.r + Math.max((g.headR + 0.7) * g.d.g, 0.85 * this._mine);
    for (const c of this.solid) {
      const x = p.x - c.x,
        z = p.z - c.z,
        q = Math.hypot(x, z) || 1e-3;
      if (q >= w) continue;
      // 貫かれた所に頭があっても、急に飛ばないように、少しずつ押し出します
      const m = Math.min(w - q, 190 * g.d.g * dt);
      p.x += (x / q) * m;
      p.z += (z / q) * m;
    }
  }
  /** 輪が、柱を丸ごと囲んでいるかを調べます。@param {{x:number,z:number}} c 柱 @param {number[]} poly 輪の形 @returns {boolean} */
  _whole(c, poly) {
    const R = this.r * 0.8,
      n = poly.length;
    let odd = false;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = poly[j] - c.x,
        az = poly[j + 1] - c.z,
        bx = poly[i] - c.x,
        bz = poly[i + 1] - c.z,
        ux = bx - ax,
        uz = bz - az,
        t = clamp(-(ax * ux + az * uz) / (ux * ux + uz * uz || 1), 0, 1);
      if (Math.hypot(ax + ux * t, az + uz * t) < R) return false;
      if (az > 0 !== bz > 0 && ax + (ux * -az) / uz > 0) odd = !odd;
    }
    return odd;
  }
  /** 輪が、柱の縁のどれだけにかかったかです。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @returns {number} かかった点の数(柱1本で最大72) */
  _touched(inside) {
    let n = 0;
    for (const c of this.cols) for (let i = 0; i < 72; i++) if (inside(c.x + Math.cos(i * 0.08727) * this.r, c.z + Math.sin(i * 0.08727) * this.r)) n++;
    return n;
  }
}
