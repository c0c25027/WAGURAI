import { BODY, Pillar, WRAP } from './Pillar.js';
import { Feed } from './Feed.js';
import { STAGES } from './stages.js';
import { clamp } from './math.js';

/**
 * 虚空ノ龍の、第1の姿です。体が大きすぎて、はじめは囲めません。
 * vast は、立体に動く巨大な体を持つ主の印です。
 */
export const VOID_TITAN = { ...STAGES[6].dragon, vast: true, sub: '地の底から 世界を囲む龍', hp: 300 };

/** 始まりの体の太さ(自分の龍が囲める太さに対する倍率)と、その下限と上限(大きさ1あたりの半径)です。長い龍ほど早く囲めるように、幅を決めます。 */
const THICK = { over: 12, min: 90, max: 120 };
/** 傷を負わせきったときの、体の太さの割合です。 */
const SHRINK = 0.72;
/** 傷の量です。whole は柱を1周囲んだとき、loop は体の輪がかかったとき、art は技の輪がかかったときの量、floor は、技だけでは減らせずに残る体力の割合です。 */
const WOUND = { whole: 6, loop: 1.5, art: 0.35, floor: 0.04 };
/**
 * 外壁との挟み撃ちです。deep は、自分の龍から、弧の下の抜け道までの距離(大きさ1あたり)、span は弧の幅(体の太さあたり)、high は弧の高さ(体の太さあたり)、
 * warn は、ふだんの予告に対する、予告の長さの倍率です。
 */
const SNARE = { deep: 26, span: 3.4, high: 1.7, warn: 1.2 };
/**
 * 育ちの決まりです。need は満ちるまでの欠片の数、steps は段の数、grow は満ちたときの自分の大きさの倍率です。
 * near は、満ちたときの虚空ノ龍の太さと、傷で細くなったときの下限です(どちらも、太さ1の龍に対する倍率)。
 * 旅の界の龍6体の太さの平均(1.33〜1.90、平均1.68)に合わせてあり、ふつうの龍戦と同じ比のまま、第2の姿が始まります。
 * fit は、満ちたときに柱を1周できる度合い、bulk は、満ちたときの自分の見た目の太さの下限と上限です。
 */
const GROW = { need: 130, steps: 10, grow: 3.4, near: [1.68, 1.4], fit: 1.08, bulk: [1.5, 3.2] };
/**
 * 弧1つの時間です(秒)。warn は地面を貫く前の予告、fly は弧を渡る間、stay は貫いた体がその場に残る間、
 * sink は沈みきるまで、gap は次の弧までの間、hang は頭を出して止まる間、aim は振り下ろす構えに入ってからの間です。
 */
const TIME = { warn: 2.9, fly: 1.5, stay: 5.2, sink: 1.5, gap: 0.75, hang: 2.6, aim: 2.2 };
/** 頭を出して止まる所です(弧の上の割合)。 */
const HANG = 0.32;
/** 地の底を進む速さ(体の太さあたり、1秒)です。 */
const UNDER = 6;
/** 貫く瞬間に、頭が傷つく範囲です(体の太さに対する割合)。見た目より、少し狭くします。 */
const BITE = 0.38;
/** 描く体の長さ(始まりの太さに対する倍率)です。尾は、いつも地の底にあります。 */
const LONG = 54;
/** 突き上げと落下が続く順番です。rise は足元から、fall は遠い空から、loom は頭を出して技を放ってから襲います。bind は、貫いた体と外壁の体で、自分の龍を挟みます。 */
const ACTS = ['loom', 'rise', 'bind', 'fall', 'rise', 'loom', 'bind', 'fall', 'rise', 'rise', 'fall'];

/** 弧の上の割合 u(0〜1)の場所です。半分の楕円なので、両端では、地面を垂直に貫きます。 */
const curve = (L, u, o) => {
  const a = u * Math.PI,
    k = (1 - Math.cos(a)) / 2;
  o.x = L.ax + (L.bx - L.ax) * k;
  o.y = L.high * Math.sin(a);
  o.z = L.az + (L.bz - L.az) * k;
  return o;
};
/** 弧を分けて長さを測る数です。 */
const CUT = 28;

/** 地面から出て、また地面へもぐる体の弧1つです。体は1本につながっていて、弧と弧の間は地の底を通ります。 */
class Arch {
  /**
   * @param {{x:number,z:number}} a 出る場所 @param {{x:number,z:number}} b もぐる場所 @param {number} high 高さ
   * @param {{s:number,pre:number,warn:number,fly:number,stay:number,hang?:number,far?:boolean}} o s は始まりの道のり、pre は地面に出るまでに地の底を進む道のり、far は遠くから来る弧なら真
   */
  constructor(a, b, high, { s, pre, warn, fly, stay, hang = 0, far = false }) {
    this.ax = a.x;
    this.az = a.z;
    this.bx = b.x;
    this.bz = b.z;
    this.high = high;
    Object.assign(this, { s0: s, pre, warn, fly, stay, hang, far });
    this.t = 0;
    /** 沈んだ深さです。 */
    this.sink = 0;
    /** 出る所と、もぐる所を、もう貫いたかどうかです。 */
    this.out = false;
    this.in = false;
    this.cast = false;
    this._measure();
  }
  /** 弧の長さを測り、道のりから割合を引ける表を作ります。 */
  _measure() {
    const p = { x: 0, y: 0, z: 0 },
      q = { x: 0, y: 0, z: 0 };
    this.sum = [0];
    curve(this, 0, q);
    for (let i = 1; i <= CUT; i++) {
      curve(this, i / CUT, p);
      this.sum.push(this.sum[i - 1] + Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
      Object.assign(q, p);
    }
    this.len = this.sum[CUT];
  }
  /** 弧の始まりからの道のり q の場所です。始まりより前と、終わりより先は、地の底です。@param {number} q 道のり @param {{x:number,y:number,z:number}} o 結果を入れる先 @returns {object} */
  at(q, o) {
    if (q <= 0) Object.assign(o, { x: this.ax, y: q, z: this.az });
    else if (q >= this.len) Object.assign(o, { x: this.bx, y: this.len - q, z: this.bz });
    else {
      let i = 1;
      while (this.sum[i] < q) i++;
      curve(this, (i - 1 + (q - this.sum[i - 1]) / (this.sum[i] - this.sum[i - 1])) / CUT, o);
    }
    o.y -= this.sink;
    return o;
  }
  /** 弧が沈んだ分だけ、地面を貫く場所は、内側へ寄ります。@param {boolean} end もぐる側なら真 @returns {{x:number,z:number}} */
  foot(end) {
    const k = (1 - Math.cos(Math.asin(clamp(this.sink / this.high, 0, 1)))) / 2,
      u = end ? 1 - k : k;
    return { x: this.ax + (this.bx - this.ax) * u, z: this.az + (this.bz - this.az) * u };
  }
}

/**
 * 立体に動く、巨大な虚空ノ龍です。空から降り、地の底から突き上げ、頭を出して技を放ちます。世界を囲む外壁も、この龍の体です。
 * 体当たりと技のたびに、星の欠片が散ります。欠片と周りの星を集めるほど自分の龍が大きく強くなり、相手は小さく見えていきます。
 * 地面を貫いている体(柱)に、輪をかけるか、技を当てると傷つきます。傷を負わせきると、体をほどいて、第2の姿に変わります。
 */
export class VoidTitan extends Pillar {
  /** @param {import('./Game.js').Game} game ゲーム本体 @param {object} def 定義 */
  constructor(game, def) {
    super(game, def, 0, 0);
    const d = game.d,
      fits = d.length / (6.2832 * WRAP.slack) - this._gap;
    /** 始まりの体の半径です。 */
    this.wide = clamp(fits * THICK.over, THICK.min * d.g, THICK.max * d.g);
    const { bulk, low } = this._plan();
    /** 体を奪われきったときの、太さの割合です。 */
    this.low = low;
    /** 散らばる欠片と、自分の龍の育ちです。 */
    this.feed = new Feed(game, { need: GROW.need, steps: GROW.steps, grow: GROW.grow, bulk: [1, bulk], saga: [0, 1] });
    /** 欠片を奪われた分だけ細くなった割合です。なめらかに追いつきます。 */
    this.lean = 1;
    /** 囲める太さになったことを、もう知らせたかどうかです。 */
    this.told = false;
    /** 外壁の体とで、自分の龍を挟もうとしている範囲です。画面の警告に使います。@type {{poly:number[],near:number}|null} */
    this.threat = null;
    /** 頭がある道のりです。体は、ここから後ろへ続きます。 */
    this.s = 0;
    /** @type {Arch[]} */
    this.arches = [];
    /** 次の弧までの秒数と、弧の番号です。 */
    this.wait = 1.2;
    this.n = 0;
    this.x = d.x;
    this.z = d.z - 40 * d.g;
  }
  /**
   * 満ちたときの太さを決めます。ふつうの龍戦と同じ太さの比になった柱を、ちょうど1周できる太さです。体が短い龍ほど、細くなります。
   * @returns {{bulk:number,low:number}} bulk は自分の見た目の太さ、low は虚空ノ龍の太さの割合
   */
  _plan() {
    const d = this.game.d,
      loop = d.length / d.g / (6.2832 * WRAP.slack * GROW.fit),
      bulk = clamp((loop - 0.5) / (d.size + GROW.near[0]) / BODY, ...GROW.bulk);
    return { bulk, low: Math.min(1, (GROW.near[0] * bulk * BODY * d.g * GROW.grow) / this.wide) };
  }
  /** 散らばっている欠片です。@returns {object[]} */
  get shards() {
    return this.feed.list;
  }
  /** いまの体の半径です。傷を負わせても、自分の龍より細くはなりません。@returns {number} */
  get r() {
    return Math.max(this.wide * this.slim * (this.lean ?? 1), (GROW.near[1] * this._mine) / this.game.d.size);
  }
  /** 半径は、太さと傷から決まります。土台のクラスが書く値は使いません。 */
  set r(_v) {}
  /** 描く体の長さです。@returns {number} */
  get long() {
    return LONG * this.wide;
  }
  /** 傷で細くなった割合です。@returns {number} */
  get slim() {
    return 1 - (1 - SHRINK) * clamp(1 - this.hp / this.max, 0, 1);
  }
  /** 柱を1周囲める大きさになったかどうかです。@returns {boolean} */
  get ripe() {
    return this.fit >= 1;
  }
  /** 自分の龍の、育ちの進み具合です。@returns {number} 0〜1 */
  get ready() {
    return this.feed.k;
  }
  /** 弱点は柱です。怒りの段階はありません。@returns {boolean} */
  get rage() {
    return false;
  }
  /** 頭の場所です。@param {{x:number,y:number,z:number}} o 結果を入れる先 @returns {object} */
  head(o) {
    return this.at(this.s, o);
  }
  /** 道のり s の体の場所です。弧のない所は、地の底です。@param {number} s 道のり @param {object} o 結果を入れる先(x・y・z) @returns {object} */
  at(s, o) {
    let L = null;
    for (const a of this.arches) if (s >= a.s0) L = a;
    if (!L) return Object.assign(o, { x: this.x, y: -9 * this.wide, z: this.z });
    return L.at(s - L.s0 - L.pre, o);
  }
  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    this.t += dt;
    this.cold = Math.max(0, (this.cold || 0) - dt);
    const k = dt * (this.cold > 0 ? 0.6 : 1);
    if (this.stagger > 0) this.stagger -= dt;
    this._run(k);
    this._stand();
    this.fend(dt);
    this._feed(dt);
    this.threat = this._closing();
    if (this.told || !this.ripe) return;
    this.told = true;
    this.game.emit('ripe', { x: this.x, z: this.z });
  }
  /** 時が止まっている間の1ステップです。体は固いまま、欠片だけ集められます。@param {number} dt 秒 */
  halted(dt) {
    this.fend(dt);
    this._feed(dt);
  }
  /** 欠片を進め、奪われた分だけ体を細くします。@param {number} dt 秒 */
  _feed(dt) {
    this.feed.step(dt);
    // 段が上がるたびに、同じ割合ずつ細くなります。自分の太り方と合わせて、比がなめらかに縮みます
    this.lean += (Math.pow(this.low, this.feed.grown) - this.lean) * (1 - Math.exp(-dt * 3));
  }
  /** すぐに決着させ、第2の姿へ進めます(確認用の版で使います)。 */
  finish() {
    const was = this.game.gMul;
    this.feed.got = this.feed.need;
    this.feed.apply();
    this.game.d.bulk = this.game.d.bulkTo;
    this.game.d.g *= this.game.gMul / was;
    this.game.d.path.length = this.game.d.full;
    this.lean = this.low;
    this.dead = true;
  }
  /** 外壁の体とで閉じかけている範囲と、外壁への向き、閉じるまでの近さです。@returns {{poly:number[],out:number,near:number}|null} */
  _closing() {
    const a = this.arches[this.arches.length - 1];
    if (!a?.snare || a.in) return null;
    return { poly: a.snare, out: a.out, near: clamp(a.t / (a.warn + a.fly), 0, 1) ** 2 };
  }
  /** 弧を進め、終わった弧を片づけ、次の弧を作ります。@param {number} dt 秒 */
  _run(dt) {
    for (const a of this.arches) {
      a.t += dt;
      if (a === this.arches[this.arches.length - 1]) this._lead(a, dt);
      if (a.in && (a.stay -= dt) <= 0) a.sink += ((a.high + 1.6 * this.r) / TIME.sink) * dt * clamp(-a.stay * 3 + 0.15, 0, 1);
    }
    const last = this.arches[this.arches.length - 1];
    if (last && !last.in) return;
    // 弧と弧の間も、体は地の底を進みつづけます
    this.s += UNDER * this.wide * dt;
    this.arches = this.arches.filter((a) => a.sink < a.high + 1.5 * this.r);
    if (this.stagger > 0 || (this.wait -= dt) > 0) return;
    this._next();
  }
  /** いちばん新しい弧の上で、頭を進めます。@param {Arch} a 弧 @param {number} dt 秒 */
  _lead(a, dt) {
    const g = this.game;
    if (a.in) return;
    if (a.t < a.warn) {
      this.s = a.s0 + (a.pre * a.t) / a.warn;
      return;
    }
    if (!a.out) {
      a.out = true;
      if (!a.far) this._pierce(a.ax, a.az, true);
    }
    // 頭を出す弧は、途中で止まり、技を放ってから襲います
    let u = (a.t - a.warn) / a.fly;
    if (a.hang) {
      const up = 0.9,
        t = a.t - a.warn;
      if (t < up) u = HANG * (1 - (1 - t / up) ** 2);
      else if (t < up + a.hang) {
        u = HANG + 0.012 * Math.sin((t - up) * 3);
        if (!a.cast && t > up + 0.35) {
          a.cast = true;
          this._cast(a);
        }
        // 襲う先は、頭を振り下ろす直前まで、自分の龍を追います
        if (t < up + a.hang - this._warn(TIME.aim)) this._retarget(a);
        else a.set = true;
      } else {
        const k = (t - up - a.hang) / 0.55;
        u = HANG + (1 - HANG) * k * k;
      }
    } else a.set = true;
    this.s = a.s0 + a.pre + a.len * clamp(u, 0, 1);
    if (u < 1) return;
    a.in = true;
    this.s = a.s0 + a.pre + a.len;
    this._pierce(a.bx, a.bz, false);
    if (a.snare) g.snap(a.snare, this);
    this.wait = (TIME.gap * (this.chain-- > 0 ? 0.35 : 1)) / g.hard.pace;
    // 前の弧は、次の柱が立ったら沈みはじめます。柱が増えすぎて、画面をふさがないようにします
    for (const b of this.arches) if (b !== a) b.stay = Math.min(b.stay, 1.2);
  }
  /** 予告の秒数です。やさしいほど長くします。@param {number} t もとの秒数 @returns {number} */
  _warn(t) {
    return t * this.game.hard.warn;
  }
  /** 貫いた場所の真ん中から、傷つく範囲までの割合です(体の半径に対する割合)。その外側では、体に押しのけられるだけです。@returns {number} */
  get bite() {
    return BITE;
  }
  /** もうすぐ体が貫く場所です。画面の予告と、自動プレイが使います。@returns {{x:number,z:number,r:number,k:number,left:number,down:boolean}[]} k は予告の進み具合、left は残りの秒数、down は空から降る方なら真 */
  get strikes() {
    const a = this.arches[this.arches.length - 1];
    if (!a || a.in) return [];
    if (!a.out && !a.far) return [{ x: a.ax, z: a.az, r: this.r, k: a.t / a.warn, left: a.warn - a.t, down: false }];
    if (!a.set && !a.far) return [];
    const all = a.hang ? this._warn(TIME.aim) + 0.55 : a.far ? a.warn + a.fly : a.fly,
      left = (a.hang ? 0.9 + a.hang + 0.55 : a.fly) + a.warn - a.t;
    return [{ x: a.bx, z: a.bz, r: this.r, k: clamp(1 - left / all, 0, 1), left, down: true }];
  }
  /** 襲う先を、いまの自分の龍の行く手に合わせます。@param {Arch} a 弧 */
  _retarget(a) {
    const p = this._ahead(0.5),
      s = this.s - a.s0 - a.pre;
    a.bx += (p.x - a.bx) * 0.06;
    a.bz += (p.z - a.bz) * 0.06;
    a._measure();
    // 弧の長さが変わっても、尾の側の体がずれないようにします
    if (s > a.len) this.s = a.s0 + a.pre + a.len;
  }
  /** 自分の龍の行く手です。柱のまわりを回れる場所だけに置きます。@param {number} t 先読みの秒数 @returns {{x:number,z:number}} */
  _ahead(t) {
    const d = this.game.d;
    return this._keep(d.x + Math.cos(d.dir) * d.speed * t, d.z + Math.sin(d.dir) * d.speed * t);
  }
  /** 端に近すぎる場所を、内側へ寄せます。@param {number} x 横 @param {number} z 奥 @returns {{x:number,z:number}} */
  _keep(x, z) {
    const g = this.game,
      R = Math.max(20, g.rim.pen - this.r - 14 * g.d.g),
      q = Math.hypot(x, z),
      k = q > R ? R / q : 1;
    return { x: x * k, z: z * k };
  }
  /** 次の弧を作ります。 */
  _next() {
    const g = this.game,
      act = ACTS[this.n++ % ACTS.length],
      C = this.r,
      warn = this._warn(TIME.warn),
      o = { s: this.s, warn, fly: TIME.fly, stay: TIME.stay / Math.sqrt(g.hard.pace) };
    let a, b, high;
    if (act === 'fall') {
      // 奥の空から弧を描いて、頭から落ちてきます
      b = this._ahead(0.9);
      const w = g.rng.range(-0.6, 0.6),
        far = 5 * C;
      a = { x: b.x + Math.sin(w) * far, z: b.z - Math.cos(w) * far };
      high = 3.1 * C;
      Object.assign(o, { far: true, warn: warn * 0.35, fly: TIME.fly * 1.35 * g.hard.warn });
    } else if (act === 'rise') {
      // 足元から突き上げ、その先へもぐります
      a = this._ahead(0.75);
      b = this._beyond(a, 3.4 * C);
      high = 2.1 * C;
      this.chain = 1;
    } else if (act === 'bind') {
      ({ a, b, out: o.out } = this._flank());
      high = SNARE.high * C;
      o.warn *= SNARE.warn;
    } else {
      // 少し離れた奥に頭を出し、にらみます
      const w = g.rng.range(-0.7, 0.7),
        q = 1.9 * C + 14 * g.d.g;
      a = this._keep(g.d.x + Math.sin(w) * q, g.d.z - Math.cos(w) * q);
      b = this._ahead(0.5);
      high = 1.75 * C;
      o.hang = TIME.hang;
    }
    o.pre = Math.max(5 * this.wide, UNDER * this.wide * o.warn);
    const L = new Arch(a, b, high, o);
    if (act === 'bind') Object.assign(L, { out: o.out, snare: this._snare(L, o.out) });
    this.arches.push(L);
    this.act = act;
    g.emit('stir', { x: L.far ? b.x : a.x, z: L.far ? b.z : a.z, act, r: C });
  }
  /** 外壁と挟むための、弧の両端です。自分の龍から見て、世界の中央の側を、体でふさぎます。弧の下は、くぐって抜けられます。@returns {{a:{x:number,z:number},b:{x:number,z:number},out:number}} out は、挟む側(外壁)への向き */
  _flank() {
    const { d, rng } = this.game,
      p = this._ahead(0.4),
      out = Math.hypot(p.x, p.z) > 30 * d.g ? Math.atan2(p.z, p.x) : rng.range(0, 6.283),
      half = ((rng.next() < 0.5 ? 1 : -1) * SNARE.span * this.r) / 2,
      x = p.x - Math.cos(out) * SNARE.deep * d.g,
      z = p.z - Math.sin(out) * SNARE.deep * d.g,
      end = (k) => this._keep(x - Math.sin(out) * half * k, z + Math.cos(out) * half * k);
    return { a: end(1), b: end(-1), out };
  }
  /** 弧と外壁の体で囲まれる範囲です。弧の両端から、外壁までを結びます。@param {Arch} L 弧 @param {number} out 外壁への向き @returns {number[]} 多角形 */
  _snare(L, out) {
    const R = this.game.rim.r,
      // 自分の龍のいる側(弧の外側)を回ります
      turn = (w) => out + Math.atan2(Math.sin(w - out), Math.cos(w - out)),
      from = turn(Math.atan2(L.bz, L.bx)),
      to = turn(Math.atan2(L.az, L.ax)),
      poly = [L.ax, L.az, L.bx, L.bz],
      n = 40;
    for (let i = 0; i <= n; i++) {
      const w = from + ((to - from) * i) / n;
      poly.push(Math.cos(w) * R, Math.sin(w) * R);
    }
    return poly;
  }
  /** 突き上げた先の、もぐる場所です。カメラの前をふさがないように、奥か横を選びます。@param {{x:number,z:number}} a 出る場所 @param {number} span 離れる距離 @returns {{x:number,z:number}} */
  _beyond(a, span) {
    let best = null,
      low = 1e9;
    for (let i = 0; i < 6; i++) {
      const w = this.game.rng.range(-1.7, 1.7),
        x = a.x + Math.sin(w) * span,
        z = a.z - Math.cos(w) * span,
        p = this._keep(x, z),
        off = Math.hypot(p.x - x, p.z - z);
      if (off < low) {
        low = off;
        best = { x, z, p };
      }
    }
    // どの向きも端に近いときは、内側へもぐります
    if (low < 0.3 * span) return best.p;
    const q = Math.hypot(a.x, a.z) || 1;
    return { x: a.x - (a.x / q) * span, z: a.z - (a.z / q) * span };
  }
  /** 体が地面を貫いた瞬間です。近くの頭を傷つけ、欠片を散らします。@param {number} x 横 @param {number} z 奥 @param {boolean} up 下から突き上げたなら真 */
  _pierce(x, z, up) {
    const g = this.game,
      d = g.d;
    g.emit('pierce', { x, z, r: this.r, up });
    if (Math.hypot(x - d.x, z - d.z) < this.r * BITE && !d.inv) {
      // 避けられなかったときは、その顔を、画面いっぱいに見せます
      g.emit('maw', { x: d.x, z: d.z, up, r: this.r });
      g.hurt('slam');
    }
    this.scatter(x, z, this.r, 14);
  }
  /** 頭を出したときの技です。技の跡からも、欠片が散ります。@param {Arch} a 弧 */
  _cast(a) {
    const g = this.game,
      d = g.d,
      sc = Math.pow(d.g, 0.8),
      h = this.head({ x: 0, y: 0, z: 0 }),
      to = Math.atan2(d.z - h.z, d.x - h.x),
      kind = ['ring', 'fan', 'lantern'][this.casts++ % 3];
    g.emit('loom', { x: h.x, z: h.z, y: h.y, kind });
    if (kind === 'ring') g.ringWave(a.ax, a.az, 20 * sc, 1);
    else if (kind === 'fan') for (let k = 0; k < 2; k++) for (let i = 0; i < 7; i++) g.shoot(h.x, h.z, to + (i - 3) * 0.2 + k * 0.1, (11 + k * 4) * sc);
    else
      for (let i = 0; i < 6; i++) {
        const w = (i / 6) * 6.283 + this.t,
          q = 13 * d.g;
        g.zone(d.x + Math.cos(w) * q, d.z + Math.sin(w) * q, 4.6 * d.g, 1.5 + i * 0.1);
      }
    this.scatter(a.ax, a.az, this.r, 10);
  }
  /** 使った技の数です。 */
  casts = 0;
  /** 続けて突き上げる、残りの数です。 */
  chain = 0;
  /** 欠片を、地面を貫いた所のまわりのうち、自分の龍のいる側へ散らします。@param {number} x 横 @param {number} z 奥 @param {number} r 中心から離す距離 @param {number} n 数 */
  scatter(x, z, r, n) {
    const g = this.game;
    // 体が太いほど、狭い角度に集めて、集めに行ける所へ落とします
    this.feed.scatter(x, z, r, n, { x: 0, z: 0, r: g.rim.pen - 15 * g.d.g }, clamp((90 * g.d.g) / r, 0.9, 6.283));
  }
  /** 立っている柱を並べ直し、いちばん近い柱を、狙う相手の場所にします。 */
  _stand() {
    const d = this.game.d;
    this.cols = [];
    for (const a of this.arches) {
      if (a.sink > a.high * 0.8) continue;
      if (a.out && !a.far) this.cols.push({ ...a.foot(false), a });
      if (a.in) this.cols.push({ ...a.foot(true), a });
    }
    let q = 1e9;
    for (const c of this.cols) {
      const w = Math.hypot(c.x - d.x, c.z - d.z);
      if (w >= q) continue;
      q = w;
      this.x = c.x;
      this.z = c.z;
    }
    if (this.cols.length) return;
    const s = this.strikes[0];
    if (s) {
      this.x = s.x;
      this.z = s.z;
    }
  }
  /**
   * 閉じた輪に、柱が捕らえられたかを調べます。欠片は、囲むとまとめて集まります。
   * 自分の体で閉じた輪が、柱の1本を丸ごと囲むと、深い傷になります。体にかかっただけの輪は、かかった分だけの傷になります。
   * @param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @param {string} src 原因 @param {number[]} poly 輪の形 @returns {number} いつも0(傷は、ここで負います)
   */
  caught(inside, src, poly) {
    const mine = src === 'loop' || src === 'tail';
    this.feed.loop(inside, mine);
    if (!this.cols.length || this.dead) return 0;
    const count=this.cols.filter(c=>mine&&this._whole(c,poly)).length;
    const touch=this._touched(inside);
    if(!touch&&!count)return 0;
    const portion=Math.max(count/this.cols.length,touch/(72*this.cols.length));
    // 地上に出た弧の両端が揃い、すべての断面を包んだときだけ形態を突破する。
    const all=count===this.cols.length&&count>=2&&this.arches.every(a=>a.out&&a.in&&!a.far);
    const amount=count?6*(.92+.68*portion):mine?1.5*(.36+1.35*portion):.35*Math.min(1,touch/24);
    this._lose(all?this.hp:Math.min(this.max*.13,amount*this._force),mine);
    if(count)this.scatter(this.cols[0].x,this.cols[0].z,this.r,12);
    return 0;
  }
  /** 自分の龍の、傷の深さの倍率です。太くなるほど、強くなります。@returns {number} */
  get _force() {
    return this.game.st.slay * this.game.d.bulk;
  }
  /** 技が当たったときの傷です。技だけでは、倒れません。@param {number} dmg 傷の量 */
  wound(dmg) {
    if (this.cols.length) this._lose(Math.max(0, dmg) * this.game.d.bulk, false);
  }
  /** 体力を減らします。尽きるのは、自分の体の輪で傷を負わせたときだけです。@param {number} q 減る量 @param {boolean} mine 自分の体で閉じた輪なら真 */
  _lose(q, mine) {
    const step = () => Math.floor((this.hp / this.max) * 8),
      was = step();
    this.hp = mine ? this.hp - q : Math.min(this.hp, Math.max(this.max * WOUND.floor, this.hp - q));
    if (step() < was) this.game.emit('slim', { x: this.x, z: this.z, k: this.slim });
    this.dead = this.hp <= 0;
  }
  /** 囲まれたときの傷は、caught が決めます。ほかの力では、技と同じ傷になります。@param {number} dmg 傷の量 */
  hit(dmg) {
    this.wound(dmg);
  }
  /** 別の龍の輪では、傷つきません。 */
  coiled() {}
}
