import { angDiff, clamp } from './math.js';

/** 道筋に覚えておく点の数です。 */
export const CAP = 4096;

/** 点を、ある点のまわりに回す関数を作ります。@param {number} a 角度(ラジアン) @param {number} [cx] 中心X @param {number} [cz] 中心Z @returns {(x:number,z:number)=>number[]} */
export const spinner = (a, cx = 0, cz = 0) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return (x, z) => [cx + (x - cx) * c - (z - cz) * s, cz + (x - cx) * s + (z - cz) * c];
};

/**
 * 龍の体を、頭が通った道筋として持つクラスです。
 * 道筋の点は輪状の配列に入り、体の長さより古い点は使いません。
 */
export class SerpentPath {
  /** @param {number} x 初期位置X @param {number} z 初期位置Z @param {number} dir 向き(ラジアン) @param {number} length 体の長さ */
  constructor(x, z, dir, length) {
    this.px = new Float32Array(CAP);
    this.pz = new Float32Array(CAP);
    this.ps = new Float64Array(CAP);
    this.reset(x, z, dir, length);
  }
  /** 体をまっすぐ伸ばした状態に戻します。引数はコンストラクタと同じです。 */
  reset(x, z, dir, length) {
    this.x = x;
    this.z = z;
    this.dir = dir;
    this.length = length;
    this.s = 0;
    this.head = 0;
    this.count = 0;
    const step = Math.max(0.5, (length * 1.3) / (CAP - 8)),
      n = Math.min(CAP - 4, Math.ceil((length * 1.3) / step));
    for (let i = n; i >= 0; i--) {
      this.s = (n - i) * step;
      this._push(x - Math.cos(dir) * i * step, z - Math.sin(dir) * i * step);
    }
  }
  /** 体の形を、少ない点に写します。@param {number} most 点の数の上限 @returns {{x:number,z:number,dir:number,length:number,pts:number[]}} pts は頭から尾への [x,z] の並び */
  pack(most) {
    const n = Math.min(most, Math.max(24, Math.ceil(this.length / 0.6))),
      out = new Float32Array(n * 2);
    this.sample(n, out);
    return { x: this.x, z: this.z, dir: this.dir, length: this.length, pts: Array.from(out, (v) => Math.round(v * 100) / 100) };
  }
  /** 写した形に戻します。@param {ReturnType<SerpentPath['pack']>} q 写した形 */
  unpack({ x, z, dir, length, pts }) {
    Object.assign(this, { x, z, dir, length, head: 0, count: 0 });
    const n = pts.length / 2,
      step = length / (n - 1);
    for (let i = n - 1; i >= 0; i--) {
      this.s = (n - 1 - i) * step;
      this._push(pts[i * 2], pts[i * 2 + 1]);
    }
  }
  /** 道筋全体の座標を移し、縮めます。世界が入れ替わるときに使います。@param {number} cx 中心X @param {number} cz 中心Z @param {number} k 倍率 */
  transform(cx, cz, k) {
    for (let i = 0; i < CAP; i++) {
      this.px[i] = (this.px[i] - cx) * k;
      this.pz[i] = (this.pz[i] - cz) * k;
      this.ps[i] *= k;
    }
    this.x = (this.x - cx) * k;
    this.z = (this.z - cz) * k;
    this.s *= k;
    this.length *= k;
  }
  /** 道筋全体を、ある点のまわりに回します。形は変わりません。@param {number} a 角度(ラジアン) @param {number} [cx] 中心X @param {number} [cz] 中心Z */
  turn(a, cx = 0, cz = 0) {
    const spin = spinner(a, cx, cz);
    for (let i = 0; i < CAP; i++) [this.px[i], this.pz[i]] = spin(this.px[i], this.pz[i]);
    [this.x, this.z] = spin(this.x, this.z);
    this.dir += a;
  }
  /** 点を1つ加えます。 */
  _push(x, z) {
    this.head = (this.head + 1) % CAP;
    this.px[this.head] = x;
    this.pz[this.head] = z;
    this.ps[this.head] = this.s;
    if (this.count < CAP) this.count++;
  }
  /**
   * 頭を進めます。
   * @param {number} dist 進む距離 @param {number} minStep 点を打つ間隔
   */
  advance(dist, minStep) {
    this.x += Math.cos(this.dir) * dist;
    this.z += Math.sin(this.dir) * dist;
    this.s += dist;
    if (this.s - this.ps[this.head] >= minStep) this._push(this.x, this.z);
  }
  /** 頭から数えて k 番目の点の、配列上の添字を返します。@param {number} k 番号 @returns {number} */
  idx(k) {
    return (this.head - k + CAP) % CAP;
  }
  /**
   * 体のうち、その場所にいちばん近い点を探します。
   * @param {number} x 位置X @param {number} z 位置Z @param {number} r 探す距離 @returns {{x:number,z:number,q:number}|null} 点と、そこまでの距離。近くに体がなければ null
   */
  nearest(x, z, r) {
    let best = null,
      q = r * r;
    for (let k = 0; k < this.count; k++) {
      const i = this.idx(k);
      if (this.s - this.ps[i] > this.length) break;
      const w = (this.px[i] - x) ** 2 + (this.pz[i] - z) ** 2;
      if (w >= q) continue;
      q = w;
      best = i;
    }
    return best === null ? null : { x: this.px[best], z: this.pz[best], q: Math.sqrt(q) };
  }
  /**
   * 体に沿って等間隔に点を取り出します。
   * @param {number} n 点の数 @param {Float32Array} out 出力 [x,z]*n @param {number} [len] 取り出す長さ
   */
  sample(n, out, len = this.length) {
    let k = 0,
      ax = this.x,
      az = this.z,
      as = this.s;
    let b = this.idx(0);
    for (let i = 0; i < n; i++) {
      const target = this.s - (len * i) / (n - 1);
      while (k < this.count - 1 && this.ps[b] > target) {
        ax = this.px[b];
        az = this.pz[b];
        as = this.ps[b];
        k++;
        b = this.idx(k);
      }
      const d = as - this.ps[b],
        t = d > 1e-6 ? clamp((as - target) / d, 0, 1) : 0;
      out[i * 2] = ax + (this.px[b] - ax) * t;
      out[i * 2 + 1] = az + (this.pz[b] - az) * t;
    }
  }
}

/** プレイヤーの龍です。移動・加速・息を扱います。頭に当たったときの扱いは、Game の hurt が受け持ちます。 */
export class Dragon {
  /** @param {object} st 強化を反映した能力値 */
  constructor(st) {
    this.st = st;
    this.path = new SerpentPath(0, 0, -Math.PI / 2, 60);
    this.speed = 0;
    this.dashing = false;
    this.dashT = 0;
    this.stamina = 1;
    this.inv = 0;
    this.g = 1;
    this.turn = 0;
    this.stun = 0;
    /** 加速しない龍(虚空ノ龍)なら真です。 */
    this.still = false;
    /** 頭と体の太さです。1がふつうの龍です。長さとは別に決まります。thick は、無限龍戦で伸びた分の太さの倍率です。 */
    this.girth = 1;
    this.thick = 1;
    /** 体の長さの倍率です。grown は、無限龍戦で伸びた分の倍率です。 */
    this.long = 1;
    this.grown = 1;
    /** 見た目の太さの倍率と、その行き先です。ラスボス戦で欠片を集めるたびに、段階的に太くなります。当たりの大きさや長さには関わりません。 */
    this.bulk = this.bulkTo = 1;
  }
  /** 頭と体の太さの、いまの倍率です。大きさ g と違い、敵や弾の大きさには関わりません。@returns {number} */
  get size() {
    return this.girth * this.thick;
  }
  /** 自分の技とパッシブスキルの、広さの物差しです。ふだんは大きさ g と同じで、ラスボス戦で体が太くなるほど、広くなります。技の力は、この2乗で強くなります。@returns {number} */
  get might() {
    return this.g * Math.sqrt(this.bulk);
  }
  /** 体が目指す長さです。@returns {number} */
  get full() {
    return 76 * this.st.length * this.g * this.long * this.grown;
  }
  /** 敵を追い立てる勢いがあるかどうかです。加速しない龍は、いつもあります。@returns {boolean} */
  get rush() {
    return this.dashing || this.still;
  }
  /** @returns {number} 頭のX */ get x() {
    return this.path.x;
  }
  /** @returns {number} 頭のZ */ get z() {
    return this.path.z;
  }
  /** @returns {number} 向き */ get dir() {
    return this.path.dir;
  }
  /** @returns {number} 体の長さ */ get length() {
    return this.path.length;
  }
  /** 見た目の太さを、行き先へ寄せます。@param {number} dt 秒 */
  fatten(dt) {
    this.bulk += (this.bulkTo - this.bulk) * (1 - Math.exp(-dt * 5));
  }
  /**
   * 1ステップ動かします。
   * @param {{dir:number|null,dash:boolean,trail?:boolean}} input 目標の向きと加速。trail が真の間は、尾がその場に残り、進んだ分だけ体が伸びつづけます @param {number} dt 秒 @param {number} arena 世界の半径 @param {{x:number,z:number}} pull 外からの引力
   */
  update(input, dt, arena, pull) {
    const st = this.st,
      g = this.g;
    this.inv = Math.max(0, this.inv - dt);
    this.fatten(dt);
    const want = !this.still && input.dash && this.stamina > (this.dashing ? 0 : 0.12);
    if (want && !this.dashing) {
      this.dashT = 0;
      this.inv = Math.max(this.inv, st.dashInv);
    }
    this.dashing = want;
    if (want) {
      this.dashT += dt;
      this.stamina = Math.max(0, this.stamina - (dt * 0.42) / st.stamina);
    } else this.stamina = Math.min(1, this.stamina + dt * 0.27 * st.staminaRegen);
    const target = 25 * st.speed * (want ? 1.75 : 1) * g;
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * 9));
    let turn = 0;
    if (input.dir !== null) turn = clamp(angDiff(this.path.dir, input.dir) * 9, -1, 1) * 3.5 * st.turn * (want ? 1.18 : 1);
    this.turn += (turn - this.turn) * (1 - Math.exp(-dt * 16));
    this.path.dir += this.turn * dt;
    this.path.length += input.trail ? this.speed * dt : (this.full - this.path.length) * (1 - Math.exp(-dt * 2.5));
    this.path.x += pull.x * dt;
    this.path.z += pull.z * dt;
    // 体がとても長いときは、点の間隔を広げて、道筋の配列に収めます
    this.path.advance(this.speed * dt, Math.max(0.45 * g, (this.path.length * 1.35) / CAP));
    const d = Math.hypot(this.path.x, this.path.z);
    if (d > arena) {
      this.path.x *= arena / d;
      this.path.z *= arena / d;
      return true;
    }
    return false;
  }
}
