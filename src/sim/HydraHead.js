import { BODY, Pillar, WRAP } from './Pillar.js';
import { clamp } from './math.js';

/**
 * 首の太さです。least は、大きさ1あたりの半径の下限で、無限龍戦の3倍のボスの体と同じ太さです。over は、自分の龍がちょうど囲める太さに対する、始まりの倍率、
 * most は半径の上限、low は、弱ったときの、囲める太さに対する割合です。
 */
const THICK = { least: 8, over: 1.3, most: 10.5, low: 0.58 };
/** 傷の量です。loop は体の輪が首にかかったとき、art は技の輪がかかったとき、most は1回の輪で減る上限、ripe は、弱って囲めるようになる体力の割合、floor は、囲みきるまで残る体力の割合です。 */
const WOUND = { loop: 3.2, art: 0.35, most: 4.4, ripe: 0.36, floor: 0.03 };
/** 頭1つの体力です。 */
const HP = 15;
/**
 * 動きの時間です(秒)。warn は叩きつける前の予告、set は、狙いが止まってから落ちるまで、drop は落ちる間、stuck は頭が地面に刺さっている間、back は待つ姿勢に戻るまで、
 * aim は大技の構え、pour は大技を出したあと、lay は首を寝かせるまで、wall は寝ている間、dive はもぐる間、close は檻が閉じるまで、jail は閉じたあとです。
 */
const TIME = { warn: 2.45, set: 0.85, drop: 0.34, stuck: 4.6, back: 1.2, aim: 1.25, pour: 2.6, lay: 1.5, wall: 5.2, dive: 0.75, close: 3, jail: 2.4, die: 3 };
/** 頭が落ちたとき、傷つく範囲です(首の半径に対する割合)。予告の円は、これより少し広く見せます。 */
const BITE = { hit: 1.05, mark: 1.3 };
/** 首の届く長さ(大きさ1あたり)と、自分の根元から離す最小の距離(首の半径あたり)です。 */
const REACH = { most: 165, least: 2.7 };
/** 首の曲線を分けて、長さを測る数です。 */
const CUT = 26;
/** 描く首の長さの下限です(大きさ1あたり)。余りは、いつも地の底にあります。 */
const LONG = 150;

/** 大技の出どころです。ACTS の技は、これを、技を出す龍として扱います。位置は、開いた口の真下です。 */
class Mouth {
  /** @param {Head} head 頭 */
  constructor(head) {
    this.head = head;
    this.game = head.game;
  }
  /** @returns {number} 位置X */
  get x() {
    return this.head.pose.tx;
  }
  /** @returns {number} 位置Z */
  get z() {
    return this.head.pose.tz;
  }
  /** @returns {number} 向き */
  get dir() {
    return this.head.dir;
  }
  /** 技を、その龍の色で場に出します。@param {import('./DragonArts.js').Art} a 技 */
  put(a) {
    a.rgb = this.head.act.rgb;
    this.game.arts.add(a);
  }
  /** 続きを、あとで出します。範囲の広い技ほど、ゆっくり続けます。@param {number} t 秒 @param {() => void} f 出し方 */
  later(t, f) {
    this.head.queue.push({ t: t * this.game.lag, f });
  }
  /** 首に沿った点です。@param {number} u 頭からの割合 @returns {number[]} [x, z] */
  point(u) {
    const q = this.head.at(this.head.s * (1 - u), { x: 0, y: 0, z: 0 });
    return [q.x, q.z];
  }
  /** 首の両側から、棘の弾を放ちます。@param {number} step 点の間隔(70点あたり) */
  spray(step) {
    const n = Math.floor(70 / step),
      v = 11 * Math.pow(this.game.d.g, 0.8);
    for (let i = 0; i < n; i++) {
      const [x, z] = this.point((i + 0.5) / n);
      for (const k of [1.35, -1.35]) this.game.shoot(x, z, this.dir + k, v);
    }
  }
}

/**
 * 夢幻大蛇の頭1つと、その首です。首は、根元で地面を貫いて立ち、頭まで弧を描いて伸びます。根元より先の体は、地の底にあります。
 * 首の形は、根元(root)と、頭の位置・向き・曲がりの強さ(pose)から決まる、3次の曲線です。動きは、pose の行き先を変えることで表します。
 * 首が地面の近くにある所は固く、頭を外へ押し出します。高い所の下は、くぐれます。
 */
export class Head extends Pillar {
  /** 頭1つの、始まりの体力です。 */
  static hp = HP;
  /** 頭が落ちて傷つく範囲の、予告の円に対する割合です。 */
  static bite = BITE.hit / BITE.mark;
  /** @param {import('./Hydra.js').Hydra} body 夢幻大蛇 @param {object} act 大技(ACTS の1つ) @param {object} def 定義 @param {number} i 番号 */
  constructor(body, act, def, i) {
    super(body.game, def, 0, 0);
    this.body = body;
    this.act = act;
    this.i = i;
    /** 待つ場所と、いまの根元です。 */
    this.seat = { x: 0, z: 0 };
    this.root = { x: 0, z: 0 };
    this.row = 0;
    /** 頭の位置(t)・向き(d)・曲がりの強さ(h は根元の側、k は頭の側)です。 */
    this.pose = { tx: 0, ty: 0, tz: 0, dx: 0, dy: -0.4, dz: 1, h: 1, k: 1 };
    /** いまの動きと、始まってからの秒数です。待つ間は idle です。 */
    this.move = 'idle';
    this.mt = 0;
    /** 地の底へもぐっている割合です(0 立っている、1 全部もぐった)。 */
    this.sink = 1;
    /** 首の傷が、体の太さに出ている度合いです。なめらかに追いつきます。 */
    this.worn = 0;
    /** 開いた口の大きさです(0〜1)。描画が使います。 */
    this.jaw = 0;
    /** 大技の続きです。 */
    this.queue = [];
    this.mouth = new Mouth(this);
    this.told = false;
    this.gone = false;
    this.threat = null;
    this.phase = i * 1.7;
    this.sum = new Float32Array(CUT + 1);
    this.pts3 = new Float32Array(3 * (CUT + 1));
  }
  /** 待つ場所に、もぐった姿で置きます。始まりに、1つずつ順に生えてきます。 */
  settle() {
    Object.assign(this.root, this.seat);
    Object.assign(this.pose, this._rest());
    this.patT = -0.5 - this.i * 0.16;
    this._measure();
    this._stand();
  }
  /** 自分の龍が、ちょうど1周できる首の半径です。@returns {number} */
  get _fits() {
    return Math.max(1.2 * this.game.d.g, this.game.d.full / (6.2832 * WRAP.slack) - this._gap);
  }
  /** 傷のないときの、首の半径です。@returns {number} */
  get big() {
    const s = this.game.d.g;
    return clamp(THICK.over * this._fits, THICK.least * s, THICK.most * s);
  }
  /** いまの首の半径です。傷を負うほど細くなり、弱ると、必ず囲める太さになります。@returns {number} */
  get r() {
    if (!this.body) return 1;
    const big = this.big;
    return big * Math.pow(Math.min(0.62, (THICK.low * this._fits) / big), this.worn);
  }
  /** 半径は、太さと傷から決まります。土台のクラスが書く値は使いません。 */
  set r(_v) {}
  /** 弱って、体で囲めば倒せるかどうかです。@returns {boolean} */
  get ripe() {
    return this.hp <= this.max * WOUND.ripe;
  }
  /** 怒りの段階はありません。@returns {boolean} */
  get rage() {
    return false;
  }
  /** 攻めている途中かどうかです。頭が地面に刺さって動けない間は、数えません。@returns {boolean} */
  get busy() {
    return !['idle', 'back', 'stuck'].includes(this.move) && !this.dead;
  }
  /** 次の攻めに移れるかどうかです。@returns {boolean} */
  get ready() {
    return this.move === 'idle' && this.sink < 0.02 && this.stagger <= 0;
  }
  /** 描く首の長さです。@returns {number} */
  get long() {
    return Math.max(LONG * this.game.d.g, this.s + 3 * this.r);
  }
  /** 地面を貫いている所のうち、いちばん近い所までの距離です。@param {{x:number,z:number}} p 場所 @returns {number} */
  reach(p) {
    return this.cols.reduce((b, c) => Math.min(b, Math.hypot(c.x - p.x, c.z - p.z)), Math.hypot(this.root.x - p.x, this.root.z - p.z));
  }
  /** 動きを変えます。@param {string} move 動き @param {object} [o] その動きの値 */
  _to(move, o = null) {
    this.move = move;
    this.mt = 0;
    this.job = o;
    this.from = { ...this.pose };
  }
  /** 予告の秒数です。やさしいほど長くします。@param {number} t もとの秒数 @returns {number} */
  _warn(t) {
    return t * this.game.hard.warn;
  }

  /** 叩きつけを始めます。@param {{side?:number,delay?:number}} [o] side は、狙いを自分の龍の横へずらす向き、delay は、遅らせる秒数 */
  slam({ side = 0, delay = 0 } = {}) {
    this._to('raise', { side, x: this.game.d.x, z: this.game.d.z, all: this._warn(TIME.warn) + delay });
    this._track(1);
    this.game.emit('stir', { x: this.root.x, z: this.root.z, act: 'slam', r: this.r });
  }
  /** 大技の構えに入ります。 */
  cast() {
    this._to('aim', { all: this._warn(TIME.aim), done: false });
    this.game.emit('bossPat', { pat: this.act.how, x: this.pose.tx, z: this.pose.tz });
  }
  /** 首を寝かせて、道を塞ぎます。@param {number} side 自分の龍のどちら側か */
  lay(side) {
    const { d } = this.game,
      gap = 24 * d.g + this.big,
      x = d.x + side * gap,
      z = d.z,
      a = Math.atan2(z - this.root.z, x - this.root.x),
      q = Math.min(REACH.most * d.g, Math.hypot(x - this.root.x, z - this.root.z) + 34 * d.g);
    this._to('lay', { ...this.body._keep(this.root.x + Math.cos(a) * q, this.root.z + Math.sin(a) * q), a, q });
  }
  /** いったんもぐり、檻の一辺になって、a から b へ弧を描きます。@param {{x:number,z:number}} a 出る場所 @param {{x:number,z:number}} b もぐる場所 @param {number[]|null} poly 檻の形。1つの頭だけが受け持ちます */
  arch(a, b, poly) {
    this._to('dive', { a, b, poly });
  }

  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    this.t += dt;
    this.mt += dt;
    this.cold = Math.max(0, (this.cold || 0) - dt);
    this.stagger = Math.max(0, this.stagger - dt);
    const k = this.cold > 0 ? 0.6 : 1;
    this.mt -= dt * (1 - k);
    this.worn += (clamp((1 - this.hp / this.max) / (1 - WOUND.ripe), 0, 1) - this.worn) * (1 - Math.exp(-dt * 3));
    this.threat = null;
    this[`_${this.move}`](dt * k);
    this._measure();
    this._stand();
    this._drain(dt * k);
    if (!this.ripe || this.told || this.dead) return;
    this.told = true;
    this.game.emit('ripe', { x: this.x, z: this.z, B: this });
  }
  /** 大技の続きを進めます。@param {number} dt 秒 */
  _drain(dt) {
    this.queue = this.queue.filter((q) => {
      if ((q.t -= dt) > 0) return true;
      q.f();
      return false;
    });
  }
  /** 頭の行き先へ、なめらかに近づけます。@param {object} to 行き先 @param {number} rate 速さ @param {number} dt 秒 */
  _ease(to, rate, dt) {
    const k = 1 - Math.exp(-dt * rate),
      p = this.pose;
    for (const q in to) p[q] += (to[q] - p[q]) * k;
  }
  /** もぐり具合を変えます。@param {number} to 行き先(0〜1) @param {number} t 端から端までの秒数 @param {number} dt 秒 */
  _rise(to, t, dt) {
    const m = dt / t;
    this.sink += clamp(to - this.sink, -m, m);
  }
  /** 根元を、待つ場所へ、地の底を通して動かします。@param {number} dt 秒 */
  _shift(dt) {
    const x = this.seat.x - this.root.x,
      z = this.seat.z - this.root.z,
      q = Math.hypot(x, z),
      v = Math.min(q, Math.max(10 * this.game.d.g, q * 0.9) * dt);
    if (q < 1e-3) return;
    this.root.x += (x / q) * v;
    this.root.z += (z / q) * v;
  }
  /** 待つ姿勢です。蛇のように首を奥へ引いてもたげ、ゆっくり揺れながら、自分の龍を見ます。手前へは伸ばさないため、首の根元と自分の龍は、頭に隠れません。弱ると、頭を低く垂れます。@returns {object} pose の形 */
  _rest() {
    const { d } = this.game,
      s = d.g,
      R = this.r,
      to = Math.atan2(d.z - this.root.z, d.x - this.root.x),
      sway = 0.5 * Math.sin(this.t * 0.7 + this.phase),
      low = this.ripe,
      f = (low ? 12 : 5) * s + 0.3 * R,
      y = (low ? 7 : (this.row ? 36 : 20) + (this.i % 3) * 4 + 3 * Math.sin(this.t * 1.1 + this.phase)) * s + 0.8 * R;
    this.dir = to;
    return { tx: this.root.x + sway * f, ty: y, tz: this.root.z - f, dx: Math.cos(to) * 0.95, dy: low ? -0.3 : -0.22, dz: Math.sin(to) * 0.95, h: y * 0.9, k: 14 * s + 0.6 * R };
  }
  /** 待つ間の動きです。 */
  _idle(dt) {
    if ((this.patT += dt) < 0) return;
    this._rise(0, 1.1, dt);
    this._shift(dt);
    this._ease(this._rest(), 2.4, dt);
    this.jaw += ((this.ripe ? 0.35 : 0.08) - this.jaw) * (1 - Math.exp(-dt * 4));
  }
  /** 待つ姿勢へ戻ります。 */
  _back(dt) {
    this._idle(dt);
    if (this.mt > TIME.back) this._to('idle');
  }
  /** 狙いを、自分の龍の行く手に合わせます。@param {number} k 近づける割合 */
  _track(k) {
    const { d, arts } = this.game,
      J = this.job,
      p = arts.ahead(0.55),
      w = J.side * (13 * d.g + 0.5 * this.big);
    let x = p.x - Math.sin(d.dir) * w - this.root.x,
      z = p.z + Math.cos(d.dir) * w - this.root.z;
    const q = Math.hypot(x, z) || 1,
      m = clamp(q, REACH.least * this.r, REACH.most * d.g) / q;
    x = this.root.x + x * m;
    z = this.root.z + z * m;
    J.x += (x - J.x) * k;
    J.z += (z - J.z) * k;
  }
  /** 頭を高くもたげて、狙いを定めます。落ちる少し前に、狙いは止まります。 */
  _raise(dt) {
    const J = this.job,
      s = this.game.d.g,
      left = J.all - this.mt;
    if (left > this._warn(TIME.set)) this._track(1 - Math.exp(-dt * 4));
    const x = J.x - this.root.x,
      z = J.z - this.root.z,
      q = Math.hypot(x, z) || 1,
      y = 46 * s + 1.6 * this.r;
    this._rise(0, 0.6, dt);
    this.dir = Math.atan2(z, x);
    // 落ちる直前に、首を引いて、勢いをつけます
    const pull = 0.62 - 0.2 * clamp(1 - left / 0.5, 0, 1);
    this._ease({ tx: this.root.x + x * pull, ty: y * (left < 0.5 ? 1.18 : 1), tz: this.root.z + z * pull, dx: (x / q) * 0.6, dy: -0.8, dz: (z / q) * 0.6, h: y * 0.95, k: q * 0.35 }, 4.5, dt);
    this.jaw += (1 - this.jaw) * (1 - Math.exp(-dt * 3));
    if (left > 0) return;
    this._to('drop', J);
  }
  /** 頭を、狙った所へ落とします。 */
  _drop() {
    const J = this.job,
      u = clamp(this.mt / TIME.drop, 0, 1),
      k = u * u,
      f = this.from,
      to = { tx: J.x, ty: 0.25 * this.r, tz: J.z, dx: 0.12 * Math.cos(this.dir), dy: -1, dz: 0.12 * Math.sin(this.dir), h: 58 * this.game.d.g, k: 46 * this.game.d.g };
    for (const q in to) this.pose[q] = f[q] + (to[q] - f[q]) * k;
    if (u < 1) return;
    this._to('stuck', J);
    this._land(J.x, J.z);
  }
  /** 頭が地面を砕いた瞬間です。真下にいると、傷つきます。@param {number} x 横 @param {number} z 奥 */
  _land(x, z) {
    const g = this.game,
      d = g.d;
    g.emit('pierce', { x, z, r: this.r, up: false });
    if (Math.hypot(x - d.x, z - d.z) < this.r * BITE.hit && !d.inv) g.hurt('drop');
  }
  /** 頭が刺さったまま、しばらく動けません。囲む好機です。 */
  _stuck(dt) {
    this.jaw *= Math.exp(-dt * 6);
    this.pose.ty = 0.25 * this.r;
    if (this.mt > TIME.stuck / Math.sqrt(this.game.hard.pace)) this._to('back');
  }
  /** 大技の構えです。頭を前へ突き出し、口を開きます。 */
  _aim(dt) {
    const { d } = this.game,
      s = d.g,
      J = this.job,
      x = d.x - this.root.x,
      z = d.z - this.root.z,
      q = Math.hypot(x, z) || 1,
      f = clamp(q * 0.42, 1.6 * this.r, 46 * s);
    this._rise(0, 0.6, dt);
    if (!J.done) this.dir = Math.atan2(z, x);
    const c = Math.cos(this.dir),
      n = Math.sin(this.dir);
    this._ease({ tx: this.root.x + c * f, ty: 24 * s + 0.4 * this.r, tz: this.root.z + n * f, dx: c * 0.95, dy: -0.28, dz: n * 0.95, h: 44 * s, k: f * 0.6 }, 3.6, dt);
    this.jaw += (clamp(this.mt / J.all, 0, 1) - this.jaw) * (1 - Math.exp(-dt * 9));
    if (!J.done && this.mt > J.all) {
      J.done = true;
      this.act.cast(this.mouth, this.shown++);
      this.game.emit('art', { id: this.act.how, own: false, big: true, x: this.pose.tx, z: this.pose.tz, B: this, act: this.act });
    }
    if (J.done && !this.queue.length && this.mt > J.all + TIME.pour) this._to('back');
  }
  /** 大技を出した回数です。 */
  shown = 0;
  /** 首を寝かせ、道を塞ぎます。触れても、押し出されるだけです。 */
  _lay(dt) {
    const J = this.job,
      s = this.game.d.g,
      c = Math.cos(J.a),
      n = Math.sin(J.a),
      R = this.r;
    // いちど高く伸び上がってから、倒れこみます
    if (this.mt < TIME.lay * 0.55) this._ease({ tx: this.root.x + c * J.q * 0.55, ty: 52 * s, tz: this.root.z + n * J.q * 0.55, dx: c, dy: 0.1, dz: n, h: 48 * s, k: J.q * 0.3 }, 3.4, dt);
    else this._ease({ tx: J.x, ty: 0.72 * R, tz: J.z, dx: c, dy: -0.05, dz: n, h: 1.9 * R, k: J.q * 0.55 }, 6, dt);
    if (!J.hit && this.mt > TIME.lay) {
      J.hit = true;
      this.game.emit('stomp', { x: (this.root.x + J.x) / 2, z: (this.root.z + J.z) / 2 });
    }
    if (this.mt > TIME.lay + TIME.wall) this._to('back');
  }
  /** 地の底へもぐり、別の場所へ移ります。 */
  _dive(dt) {
    this._rise(1, TIME.dive, dt);
    if (this.sink < 1) return;
    const { a, b } = this.job,
      s = this.game.d.g,
      q = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    this.root = { ...a };
    Object.assign(this.pose, { tx: b.x, ty: -0.2 * this.r, tz: b.z, dx: 0, dy: -1, dz: 0, h: 52 * s, k: 52 * s });
    this.dir = Math.atan2((b.z - a.z) / q, (b.x - a.x) / q);
    this._to('jail', this.job);
    this.game.emit('stir', { x: a.x, z: a.z, act: 'cage', r: this.r });
  }
  /** 檻の一辺になって立ち、時間がきたら閉じます。閉じるまでは、首の下をくぐれます。 */
  _jail(dt) {
    const J = this.job,
      all = this._warn(TIME.close),
      s = this.game.d.g;
    if (this.mt < all + TIME.jail) this._rise(0, 1, dt);
    if (this.mt < all) {
      if (J.poly) this.threat = { poly: J.poly, near: clamp(this.mt / all, 0, 1) ** 2 };
      // 閉じる直前に、首が一気に下がります
      const u = clamp((this.mt - all + 0.35) / 0.35, 0, 1);
      this.pose.h = this.pose.k = (52 - 26 * u * u) * s;
      return;
    }
    if (!J.shut) {
      J.shut = true;
      if (J.poly) this.game.snap(J.poly, this);
      this.game.emit('stomp', { x: this.root.x, z: this.root.z });
    }
    if (this.mt < all + TIME.jail) return;
    this._rise(1, TIME.dive, dt);
    if (this.sink < 1) return;
    Object.assign(this.root, this.seat);
    Object.assign(this.pose, this._rest());
    this._to('back');
  }
  /** 倒れて、地の底へ沈みます。 */
  _die(dt) {
    const s = this.game.d.g,
      f = this.from,
      c = Math.cos(this.dir),
      n = Math.sin(this.dir),
      u = clamp(this.mt / 0.9, 0, 1);
    this._ease({ tx: this.root.x + c * 58 * s, ty: 0.6 * this.r + f.ty * 0.5 * (1 - u), tz: this.root.z + n * 58 * s, dx: c, dy: -0.35, dz: n, h: 16 * s, k: 26 * s }, 4.5, dt);
    this.jaw += (0.9 - this.jaw) * (1 - Math.exp(-dt * 5));
    if (this.mt > 1.1) this._rise(1, 1.9, dt);
    this.gone = this.sink >= 1;
  }
  /** 首の曲線の長さを測り、道のりから場所を引ける表を作ります。 */
  _measure() {
    const p = this.pose,
      P = this.pts3,
      { x: rx, z: rz } = this.root,
      m = Math.hypot(p.dx, p.dy, p.dz) || 1;
    let top = 0;
    for (let i = 0; i <= CUT; i++) {
      const u = i / CUT,
        v = 1 - u,
        a = v * v * v + 3 * v * v * u,
        b = 3 * v * u * u,
        c = u * u * u;
      P[i * 3] = rx * a + (p.tx - (p.dx / m) * p.k) * b + p.tx * c;
      P[i * 3 + 1] = p.h * 3 * v * v * u + (p.ty - (p.dy / m) * p.k) * b + p.ty * c;
      P[i * 3 + 2] = rz * a + (p.tz - (p.dz / m) * p.k) * b + p.tz * c;
      top = Math.max(top, P[i * 3 + 1]);
      this.sum[i] = i ? this.sum[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]) : 0;
    }
    /** 頭までの、首の長さです。 */
    this.s = this.sum[CUT];
    /** 沈んだ深さです。 */
    this.deep = this.sink * (top + 3 * this.r);
    this.face = { x: p.dx / m, y: p.dy / m, z: p.dz / m };
  }
  /** 根元からの道のり s の、首の場所です。根元より前は地の底、頭より先は、頭の向きに伸ばした所です。@param {number} s 道のり @param {{x:number,y:number,z:number}} o 結果を入れる先 @returns {object} */
  at(s, o) {
    const P = this.pts3;
    if (s <= 0) {
      o.x = this.root.x;
      o.y = s;
      o.z = this.root.z;
    } else if (s >= this.s) {
      const q = s - this.s;
      o.x = this.pose.tx + this.face.x * q;
      o.y = this.pose.ty + this.face.y * q;
      o.z = this.pose.tz + this.face.z * q;
    } else {
      let i = 1;
      while (this.sum[i] < s) i++;
      const k = (s - this.sum[i - 1]) / (this.sum[i] - this.sum[i - 1] || 1),
        a = i * 3 - 3,
        b = i * 3;
      o.x = P[a] + (P[b] - P[a]) * k;
      o.y = P[a + 1] + (P[b + 1] - P[a + 1]) * k;
      o.z = P[a + 2] + (P[b + 2] - P[a + 2]) * k;
    }
    o.y -= this.deep;
    return o;
  }
  /** 地面を貫いている所と、固い所を並べ直し、いちばん近い所を、狙う相手の場所にします。 */
  _stand() {
    this.cols = [];
    this.hard = [];
    if (this.sink < 0.55) {
      const P = this.pts3,
        low = 0.75 * this.r;
      this.hard.push({ x: this.root.x, z: this.root.z });
      for (let i = 1; i <= CUT; i++) if (P[i * 3 + 1] - this.deep < low) this.hard.push({ x: P[i * 3], z: P[i * 3 + 2] });
      if (!this.dead) {
        this.cols.push({ x: this.root.x, z: this.root.z });
        if (this.move === 'stuck' || this.move === 'jail') this.cols.push({ x: this.pose.tx, z: this.pose.tz });
      }
    }
    const d = this.game.d,
      c = this.cols.reduce((b, q) => (!b || Math.hypot(q.x - d.x, q.z - d.z) < Math.hypot(b.x - d.x, b.z - d.z) ? q : b), null) || this.root;
    this.x = c.x;
    this.z = c.z;
  }
  /** 地面の近くにある首は、寝ている所も固いため、押し出します。@returns {{x:number,z:number}[]} */
  get solid() {
    return this.hard;
  }
  /** もうすぐ頭が落ちる場所です。@returns {{x:number,z:number,r:number,k:number,left:number,down:boolean}[]} */
  get strikes() {
    const J = this.job;
    if (this.move === 'drop') return [{ x: J.x, z: J.z, r: this.r * BITE.mark, k: 1, left: TIME.drop - this.mt, down: true }];
    if (this.move !== 'raise') return [];
    const left = J.all + TIME.drop - this.mt;
    return [{ x: J.x, z: J.z, r: this.r * BITE.mark, k: clamp(1 - left / (J.all + TIME.drop), 0, 1), left, down: true }];
  }
  /**
   * 閉じた輪に、首が捕らえられたかを調べます。弱った首を、自分の体で丸ごと囲むと倒れます。それまでは、輪がかかった分だけ傷つきます。
   * @param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @param {string} src 原因 @param {number[]} poly 輪の形 @returns {number} いつも0(傷は、ここで負います)
   */
  caught(inside, src, poly) {
    if (this.dead || !this.cols.length) return 0;
    const mine = (src === 'loop' || src === 'tail') && !this.game.stand.sparing,
      whole = mine && this.cols.some((c) => this._whole(c, poly));
    if (whole && this.ripe) {
      this.fall();
      return 0;
    }
    const touch = whole ? 72 : this._touched(inside);
    if (!touch) return 0;
    const dmg = Math.min(WOUND.most, (mine ? WOUND.loop : WOUND.art) * clamp(touch / 24, 0.4, 1) * Math.sqrt(this.game.st.slay * this.game.trait.bite) * (src === 'tail' ? 1.25 : 1));
    this._lose(dmg);
    if (mine) {
      this.stagger = 0.8;
      // 構えている間に傷を負わせると、攻めを止められます
      if (this.move === 'raise' || (this.move === 'aim' && !this.job.done)) this._to('back');
      this.game.emit('bossHit', { x: this.x, z: this.z, dmg, dead: false, main: true, B: this });
    }
    return 0;
  }
  /** 体力を減らします。0にはなりません。@param {number} q 減る量 */
  _lose(q) {
    const was = this.hp;
    this.hp = Math.min(this.hp, Math.max(this.max * WOUND.floor, this.hp - q));
    if (was > this.hp && q >= 1) this.game.emit('slim', { x: this.x, z: this.z, k: 1 - this.worn });
  }
  /** 技が当たったときの傷です。技だけでは、倒れません。@param {number} dmg 傷の量 */
  wound(dmg) {
    if (!this.dead) this._lose(Math.min(0.5, dmg));
  }
  /** 囲まれたときの傷は、caught が決めます。@param {number} dmg 傷の量 */
  hit(dmg) {
    this.wound(dmg);
  }
  /** 味方の輪では、傷つきません。 */
  coiled() {}
  /** 倒れます。首は力を失い、地の底へ沈みます。 */
  fall() {
    this.dead = true;
    this.hp = 0;
    this.queue = [];
    this._to('die');
    this.body.felled(this);
  }
  /** 首を描くときの、大きさ1あたりの倍率です。@returns {number} */
  get scale() {
    return this.r / BODY;
  }
}
