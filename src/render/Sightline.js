import { clamp } from '../sim/math.js';

/** 見下ろす角度の上限(ラジアン)と、試す刻みです。真上に近いほど、立つ体に隠れにくくなります。 */
const STEEP = 1.42,
  STEP = 0.07;
/** 頭のほかに見えていてほしい所です。体に沿った割合で表します。頭に近いほど、大事な所として数えます。 */
const SPOTS = [
  { u: 0, w: 4 },
  { u: 0.06, w: 2 },
  { u: 0.14, w: 1 },
  { u: 0.24, w: 1 },
];
/** 隠れている割合が、これ以下なら、見えていることにします。 */
const FINE = 0.13;
/** さえぎる体を、丸い塊に分ける数です(弧1つあたり)。 */
const CUT = 18;
/** 塊の大きさの割合です。体の縁にかすっただけでは、隠れたことにしません。 */
const CORE = 0.92;
/** 体を透かして見せる所です。体に沿った割合と、透かす広さ(体の大きさに対する倍率)です。頭のまわりは、敵の技も見えるように広くします。 */
export const KEEP = [
  { u: 0, r: 34 },
  { u: 0.07, r: 15 },
  { u: 0.15, r: 14 },
  { u: 0.23, r: 13 },
  { u: 0.32, r: 12 },
  { u: 0.42, r: 11 },
];
/** さえぎる体の画素の、奥にある地面が、透かして見せる所にどれだけ近いか(0〜1)を求める、画素の計算です。 */
export const KEEP_GLSL = `uniform vec3 uKeep[${KEEP.length}];
float keepOf(vec3 p){ if(p.y>cameraPosition.y*.98)return 0.; vec2 h=cameraPosition.xz+(p.xz-cameraPosition.xz)*(cameraPosition.y/max(cameraPosition.y-p.y,.01)); float k=0.; for(int i=0;i<${KEEP.length};i++){ vec3 q=uKeep[i]; if(q.z>0.)k=max(k,smoothstep(1.,.5,distance(h,q.xy)/q.z)); } return k; }
float grainOf(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
/** 外壁の体を調べる幅(ラジアン)と、塊の数です。 */
const WALL = { wide: 0.5, n: 9 };

/**
 * 巨大な体に、自分の龍が隠れないカメラの角度を選びます。
 * カメラと自分の龍の間に体が入るときだけ、必要な分だけ上から見下ろします。横には回しません。進む向きの操作が、途中で変わらないようにするためです。
 */
export class Sightline {
  constructor() {
    /** さえぎる体の塊です(x・y・z・半径の並び)。 */
    this.balls = [];
    this.p = { x: 0, y: 0, z: 0 };
  }
  /** 巨大な虚空ノ龍の体や、夢幻大蛇の首と、世界を囲む体を、塊に分けて集めます。@param {object} B 主(VoidTitan か Hydra) @param {{x:number,z:number}} me 自分の龍 @param {{r:number,y:number,t:number}|null} wall 外壁の体の、中心の半径・高さ・太さ */
  gather(B, me, wall) {
    const S = this.balls,
      p = this.p;
    S.length = 0;
    for (const h of B.heads || [])
      if (h.sink < 0.9)
        for (let i = 0; i <= CUT; i++) {
          h.at((h.s * i) / CUT, p);
          if (p.y > -h.r) S.push(p.x, p.y, p.z, h.r * CORE);
        }
    for (const a of B.arches || []) {
      // 頭がまだ通っていない所には、体がありません
      const long = Math.min(a.len, B.s - a.s0 - a.pre);
      if (long <= -B.r) continue;
      for (let i = 0; i <= CUT; i++) {
        a.at((Math.max(0, long) * i) / CUT, p);
        if (p.y > -B.r) S.push(p.x, p.y, p.z, B.r * CORE);
      }
    }
    if (!wall) return;
    const to = Math.atan2(me.z, me.x);
    for (let i = 0; i < WALL.n; i++) {
      const w = to + (i / (WALL.n - 1) - 0.5) * WALL.wide;
      S.push(Math.cos(w) * wall.r, wall.y, Math.sin(w) * wall.r, wall.t * CORE);
    }
  }
  /** 体を透かして見せる所を、画素の計算へ渡します。@param {{x:number,y:number,z:number}[]} out 渡す先(KEEP と同じ数) @param {Float32Array} pts 体の点 @param {number} n 点の数 @param {number} g 体の大きさ。0 なら、どこも透かしません */
  static mark(out, pts, n, g) {
    KEEP.forEach((k, j) => {
      const i = Math.floor(k.u * (n - 1)) * 2;
      out[j].x = pts[i];
      out[j].y = pts[i + 1];
      out[j].z = k.r * g;
    });
  }
  /** 点からカメラまでの間を、体がさえぎるかどうかです。@param {number} x 点 @param {number} z 点 @param {number} cx カメラ @param {number} cy カメラ @param {number} cz カメラ @returns {boolean} */
  blocked(x, z, cx, cy, cz) {
    const S = this.balls,
      ux = cx - x,
      uz = cz - z,
      q = ux * ux + cy * cy + uz * uz;
    for (let i = 0; i < S.length; i += 4) {
      const ax = S[i] - x,
        az = S[i + 2] - z,
        t = clamp((ax * ux + S[i + 1] * cy + az * uz) / q, 0, 1),
        dx = ux * t - ax,
        dy = cy * t - S[i + 1],
        dz = uz * t - az;
      if (dx * dx + dy * dy + dz * dz < S[i + 3] * S[i + 3]) return true;
    }
    return false;
  }
  /** その角度で、自分の龍がどれだけ隠れるかです。@param {number} pitch 見下ろす角度 @param {number} D カメラの距離 @param {{x:number,z:number}} f 見ている場所 @param {Float32Array} pts 体の点 @param {number} n 点の数 @returns {number} 0〜1 */
  hidden(pitch, D, f, pts, n) {
    const y = Math.sin(pitch) * D,
      z = f.z + Math.cos(pitch) * D;
    let k = 0,
      sum = 0;
    for (const s of SPOTS) {
      const i = Math.floor(s.u * (n - 1)) * 2;
      sum += s.w;
      if (this.blocked(pts[i], pts[i + 1], f.x, y, z)) k += s.w;
    }
    return k / sum;
  }
  /**
   * 自分の龍が隠れない、いちばん浅い角度を選びます。どの角度でも隠れるときは、いちばんよく見える角度を選びます。
   * @param {number} pitch もとの角度 @param {number} D カメラの距離 @param {{x:number,z:number}} f 見ている場所 @param {Float32Array} pts 体の点 @param {number} n 点の数
   * @returns {{pitch:number,left:number}} left は、その角度でも隠れたままの割合です。この分は、体を透かして見せます
   */
  pick(pitch, D, f, pts, n) {
    let best = { pitch, left: 2 };
    for (let a = pitch; ; a += STEP) {
      const k = this.hidden(Math.min(a, STEEP), D, f, pts, n);
      if (k < best.left - 1e-6) best = { pitch: Math.min(a, STEEP), left: k };
      if (k <= FINE || a >= STEEP) return best;
    }
  }
}
