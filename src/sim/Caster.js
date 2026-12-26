import { Rival } from './Rival.js';
import { Tsui } from './TrueArts.js';
import { spinner } from './Dragon.js';

/**
 * 時を止めて別の場所へ移り、世界のすべてを喰う技へつなげる動きの値です。warn は、移る先を見せる秒数、still は、時が止まってから移るまでの秒数、
 * safe は、移る先の体と自分の龍の頭との、いちばん近い距離、head は、移ったあとの頭の、ちょうどよい距離、gone は、いまの頭の場所から離れる最小の距離、
 * hold は、覚醒した色でいる秒数、ghost は、移ってから世界を喰い終えるまでの、体に触れても傷つかない秒数。
 */
export const LEAP = { warn: 1.1, still: 0.02, safe: 26, head: 50, gone: 60, hold: 5.4, ghost: 3.4 };
/**
 * 世界のすべてを喰う技(Tsui)の、逃げこめる輪の値です。n は輪の数、r は輪のいちばん小さい半径、far は自分の龍の頭からの距離の範囲、
 * rim は端からの余裕、apart は龍の体からの余裕、rest は喰い終えてから次の技までの秒数です。
 */
const HAVEN = { n: 3, r: 12, far: [22, 34], rim: 16, apart: 5, rest: 0.8 };
/**
 * 喰ってきた龍たちの技を、大がかりにして使う虚空ノ龍の、共通の動きです。
 * 技の続きを順に出すこと、時を止めて別の場所へ移ること、世界のすべてを喰う技(終の刻)を受け持ちます。どの技を使うかは、継ぐ側が決めます。
 */
export class Caster extends Rival {
  /** 引数は Rival と同じです。 */
  constructor(game, def, x, z) {
    super(game, def, x, z);
    /** 次に技を出すまでの秒数と、この龍の技を出した回数です。 */
    this.castT = 0;
    this.n = 0;
    /** あとで出す、技の続きです。 */
    this.queue = [];
    /** 時を止めて移る技の、いまの進み具合と、移る先です。使っていなければ null です。 */
    this.leap = null;
    /** 覚醒した色でいる、残りの秒数です。 */
    this.awakeT = 0;
    /** 覚醒の間に、尾を残して伸びた長さと、前の1歩までに泳いだ距離です。 */
    this.trail = 0;
    this.swum = this.serpent.s;
    /** 移った直後の、体に触れても傷つかない残りの秒数です。 */
    this.ghost = 0;
    /** 技の色です。出す技の龍に合わせて変わります。 */
    this.tint = def.look.glow;
  }
  /** 技と、移る先を収める舞台です。@returns {{x:number,z:number,r:number}} 中心と半径 */
  get ground() {
    return { x: 0, z: 0, r: this.game.rim.r };
  }
  /** 移る距離を測る、長さの単位です。@returns {number} */
  get stride() {
    return this.game.d.g;
  }
  /** 覚醒しているかどうかです。時を止めて移ったあとの、技の間だけ真です。@returns {boolean} */
  get awake() {
    return this.awakeT > 0;
  }
  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    this.awakeT = Math.max(0, this.awakeT - dt);
    this.ghost = Math.max(0, this.ghost - dt);
    if (this.leap) this._leaping(dt);
    super.update(dt);
  }
  /** 覚醒の間は、速くなります。ふだんの速さが標準より遅くないため、倍率は、選べる虚空ノ龍の覚醒(標準の2倍)より控えめにします。@returns {number} 速さの倍率 */
  _haste() {
    return this.awake ? 1.4 : 1;
  }
  /** 覚醒の間は、尾がその場に残り、進んだ分だけ体が伸びます。覚醒が終わると、もとの長さへ戻ります。@param {number} dt 秒 */
  _wither(dt) {
    super._wither(dt);
    const s = this.serpent.s;
    this.trail = this.awake ? this.trail + s - this.swum : this.trail * Math.exp(-dt * 2.5);
    this.swum = s;
    this.serpent.length += this.trail;
  }
  /** 体に触れたかを調べます。移った直後は、傷つけません。 */
  _touch() {
    if (!this.ghost) super._touch();
  }
  /**
   * 時を止めて移る先を探します。体の形のまま、体の真ん中と、舞台の中心のまわりに回した場所から選びます。
   * 端の内側に収まり、自分の龍から離れすぎず、触れもしない場所のうち、頭がちょうどよい距離に来る所です。
   * @returns {{a:number,b:number,c:number[],pts:Float32Array}|null} 回す角度(a は舞台の中心、b は体の真ん中 c のまわり)と、移ったあとの体の点。よい場所がなければ null
   */
  _spot() {
    const { d } = this.game,
      { x: hx, z: hz, r: hr } = this.ground,
      P = this.pts,
      N = P.length / 2,
      u = this.stride,
      c = [0, 1].map((q) => P.reduce((s, v, i) => (i % 2 === q ? s + v : s), 0) / N);
    let best = null;
    for (let n = 0; n < 8 * 24; n++) {
      const a = (Math.floor(n / 8) / 24) * 6.28319,
        b = ((n % 8) / 8) * 6.28319,
        own = spinner(b, ...c),
        round = spinner(a, hx, hz),
        pts = new Float32Array(P.length);
      let near = 1e9,
        out = 0;
      for (let i = 0; i < N; i++) {
        const [x, z] = round(...own(P[i * 2], P[i * 2 + 1]));
        pts[i * 2] = x;
        pts[i * 2 + 1] = z;
        near = Math.min(near, Math.hypot(x - d.x, z - d.z));
        out = Math.max(out, Math.hypot(x - hx, z - hz));
      }
      const off = Math.abs(Math.hypot(pts[0] - d.x, pts[1] - d.z) - LEAP.head * u),
        gone = Math.hypot(pts[0] - P[0], pts[1] - P[1]);
      if (near > LEAP.safe * u && out < hr - 12 * u && gone > LEAP.gone * u && (!best || off < best.off)) best = { a, b, c, pts, off };
    }
    return best;
  }
  /** 時を止める構えに入り、移る先を光で見せます。@returns {boolean} 構えたかどうか */
  _poise() {
    if (this.leap) return false;
    const to = this._spot();
    if (!to) return false;
    this.leap = { ...to, t: 0 };
    this.game.emit('poise', { B: this, pts: to.pts, dur: LEAP.warn });
    return true;
  }
  /** 構えを進めます。予告のあと時が止まり、次の瞬間には、見せた場所にいます。@param {number} dt 秒 */
  _leaping(dt) {
    const L = this.leap,
      g = this.game,
      t = L.t;
    L.t += dt;
    if (t < LEAP.warn && L.t >= LEAP.warn) g.emit('freeze', { B: this, x: this.x, z: this.z });
    if (L.t < LEAP.warn + LEAP.still) return;
    this.leap = null;
    this.serpent.turn(L.b, ...L.c);
    this.serpent.turn(L.a, this.ground.x, this.ground.z);
    this.serpent.sample(this.pts.length / 2, this.pts);
    this.x = this.serpent.x;
    this.z = this.serpent.z;
    this.dir = this.serpent.dir;
    this._moved();
    this.ghost = LEAP.ghost;
    this.awakeT = LEAP.hold;
    g.emit('leapt', { B: this, x: this.x, z: this.z });
    this._devour();
  }
  /** 世界のすべてを喰う技を始めます。止まった時の中で、場に出ていた技と弾は消えています。 */
  _devour() {
    const g = this.game;
    g.arts.clear();
    g.rings = [];
    g.bullets = [];
    g.zones = [];
    this.queue = [];
    const a = new Tsui(g, false, 1, { x: this.x, z: this.z, a: this.dir, safe: this._havens() });
    a.r = (Math.hypot(this.x - this.ground.x, this.z - this.ground.z) + this.ground.r) * 1.2;
    a.rgb = this.def.look.awake?.glow || this.tint;
    g.arts.add(a);
    // 喰い終えるまでは、囲み返しも、次の技も出しません
    this.wait = Math.max(this.wait, a.warn + HAVEN.rest);
    this.castT = a.warn + HAVEN.rest;
    g.emit('art', { id: a.kind, own: false, big: true, x: this.x, z: this.z, B: this, act: { rgb: a.rgb, name: this.def.name, move: '終の刻' } });
  }
  /**
   * 逃げこめる輪の場所を選びます。自分の龍の頭のまわりへ散らし、端と、龍の体から離します。
   * 1つめは、いま向いている方を優先し、曲がらなくても届くようにします。
   * @returns {Array<{x:number,z:number,r:number}>} 輪の一覧
   */
  _havens() {
    const { d, rng, st } = this.game,
      H = this.ground,
      s = d.g,
      // 小回りの利かない龍でも、中で回って待てる大きさにします
      R = HAVEN.r * Math.max(1, (1.25 * st.speed) / st.turn) * s,
      P = this.pts,
      out = [],
      /** その場所の、よくない度合いです。0 なら、どの決まりも守れています。 */
      bad = (x, z) => {
        let near = 1e9;
        for (let i = 0; i < P.length; i += 2) near = Math.min(near, Math.hypot(P[i] - x, P[i + 1] - z));
        return Math.max(0, R + HAVEN.apart * s - near) + Math.max(0, Math.hypot(x - H.x, z - H.z) + R + HAVEN.rim * s - H.r) * 4;
      };
    for (let n = 0; n < HAVEN.n; n++) {
      let best = null;
      for (let i = 0; i < 48; i++) {
        // よい場所がなければ、探す向きの幅を広げます
        const a = d.dir + (n * 6.28319) / HAVEN.n + (((i % 8) - 3.5) / 8) * (i < 24 ? 1.7 : 5),
          // 遅い龍ほど近くに出します
          r = (HAVEN.far[0] + (HAVEN.far[1] - HAVEN.far[0]) * ((i % 3) / 2)) * s * Math.min(1, st.speed),
          x = d.x + Math.cos(a) * r,
          z = d.z + Math.sin(a) * r,
          k = bad(x, z) + rng.next() + (i < 24 ? 0 : 1);
        if (!best || k < best.k) best = { x, z, r: R, k };
      }
      out.push({ x: best.x, z: best.z, r: best.r });
    }
    return out;
  }
  /** 時を止めて移った直後に呼ばれます。体に付いている物を、継ぐ側が移します。 */
  _moved() {}
  /** 体の上の点です。@param {number} u 頭からの割合 @returns {number[]} [x, z] */
  point(u) {
    const i = Math.floor(u * (this.pts.length / 2 - 1)) * 2;
    return [this.pts[i], this.pts[i + 1]];
  }
  /** 技を、いまの色で場に出します。@param {import('./DragonArts.js').Art} a 技 */
  put(a) {
    a.rgb = this.casting;
    this.game.arts.add(a);
  }
  /** 続きを、あとで出します。色は、頼んだときの技の色です。@param {number} t 秒 @param {() => void} f 出し方 */
  later(t, f) {
    this.queue.push({ t, f, rgb: this.casting });
  }
  /** 体の両側から、棘の弾を放ちます。@param {number} step 点の間隔 */
  spray(step) {
    const P = this.pts,
      sc = 11 * Math.pow(this.game.d.g, 0.8);
    for (let i = 4; i < P.length / 2 - 2; i += step) {
      const a = Math.atan2(P[i * 2 - 1] - P[i * 2 + 3], P[i * 2 - 2] - P[i * 2 + 2]) + Math.PI / 2;
      for (const s of [0, Math.PI]) this.game.shoot(P[i * 2], P[i * 2 + 1], a + s, sc);
    }
  }
  /** 1つの技を出します。@param {object} q 技(ACTS の1つ) */
  _cast(q) {
    this.casting = q.rgb;
    q.cast(this, this.n);
    this.game.emit('art', { id: q.how, own: false, big: true, x: this.x, z: this.z, B: this, act: q });
  }
  /** あとで出すことにした、技の続きを進めます。@param {number} dt 秒 */
  _drain(dt) {
    this.queue = this.queue.filter((q) => {
      if ((q.t -= dt) > 0) return true;
      this.casting = q.rgb;
      q.f();
      return false;
    });
  }
}
