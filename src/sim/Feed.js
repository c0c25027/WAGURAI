import { clamp, lerp } from './math.js';

/**
 * 欠片の決まりです。life は残る秒数、most は同時に残る数、pull は体が引き寄せる距離、grab は体に触れて集まる距離(どちらも大きさ1あたり)、
 * bonus は、自分の体で囲んで集めたときの倍率です。大きな体でも集めやすいように、頭だけでなく、体のどこでも集まります。
 */
export const SHARD = { life: 20, most: 110, pull: 20, grab: 4.5, bonus: 1.5 };
/**
 * 周りの星を、欠片として数える決まりです。each は、欠片1つ分になる星の数、thin は、体が大きくなって一度に多く喰えるようになる分を、割り引く度合いです。
 * most は、ためておける欠片の数、rate は、1秒あたりに数える欠片の数です。星の多い所を一度囲んだだけで、育ちきらないようにします。
 */
const STAR = { each: 9, thin: 1.7, most: 12, rate: 1 };
/** 1つの段の中で、欠片を集めるたびに少しずつ進む割合です。残りは、段が上がった瞬間に一気に進みます。 */
const CREEP = 0.3;

/**
 * 虚空ノ龍の体から散る星の欠片と、それを集めて自分の龍が大きくなる仕組みです。
 * 育ちには段があり、段が上がるたびに、体が一気に大きく、太くなります。第1の姿と第2の姿が、続けて使います。
 */
export class Feed {
  /**
   * @param {import('./Game.js').Game} game ゲーム
   * @param {{need:number,steps:number,grow:number,bulk:number[],saga:number[],span?:number,peak?:{k:number,len:number},boon?:Object<string,number>}} o need は満ちるまでの欠片の数、steps は段の数、grow は大きさの倍率、bulk は見た目の太さの始まりと終わり(どの段でも、同じ割合ずつ太くなります)、saga は戦いの進み具合(Game の saga)の始まりと終わり、span は、始まりから終わりまでに全長の表示が何倍になるか(渡すと、どの段でも同じ長さずつ伸びます。省くと、同じ倍率ずつ伸びます)、peak は、大きさと能力値が最大になる時点(k は集まり具合、len は全長の表示の伸び具合。省くと、満ちたときです。そのあとは全長だけが伸びます)、boon は、最大の能力値の倍率
   */
  constructor(game, o) {
    this.game = game;
    Object.assign(this, o);
    /** 始まりの大きさの倍率です。 */
    this.from = game.gMul;
    /** 集めた数です。 */
    this.got = 0;
    /** 始まりの、自分の龍の大きさです。 */
    this.g0 = game.d.g;
    /** 喰った星のうち、まだ数えていない分(欠片の数)と、次に数えるまでの秒数です。 */
    this.dust = 0;
    this.dustT = 0;
    /** @type {object[]} 散らばっている欠片です。 */
    this.list = [];
  }
  /** 進み具合です。@returns {number} 0〜1 */
  get k() {
    return clamp(this.got / this.need, 0, 1);
  }
  /** 大きさと能力値が最大になるまでの進み具合です。@returns {number} 0〜1 */
  get climb() {
    return Math.min(1, this.k / (this.peak?.k ?? 1));
  }
  /** いまの段です。@returns {number} 0〜steps */
  get level() {
    return Math.floor(this.climb * this.steps + 1e-6);
  }
  /** 全長の表示の伸び具合です。大きさが最大になったあとも、満ちるまで少しずつ伸びます。@returns {number} 0〜1 */
  get reach() {
    const p = this.peak;
    if (!p) return this.grown;
    return this.k < p.k ? this.grown * p.len : lerp(p.len, 1, (this.k - p.k) / (1 - p.k));
  }
  /** 段ごとに大きく進む、育ちの度合いです。@returns {number} 0〜1 */
  get grown() {
    const n = this.level;
    return Math.min(1, (n + CREEP * (this.climb * this.steps - n)) / this.steps);
  }
  /**
   * 欠片を散らします。
   * @param {number} x 出る場所X @param {number} z 出る場所Z @param {number} r 中心から離す距離 @param {number} n 数
   * @param {{x:number,z:number,r:number}} area 落ちてよい範囲 @param {number} [wide] 自分の龍のいる側に散らす幅(ラジアン)。省くと全方位です
   */
  scatter(x, z, r, n, area, wide = 6.283) {
    const { d, rng } = this.game,
      to = Math.atan2(d.z - z, d.x - x);
    for (let i = 0; i < n; i++) {
      const a = to + ((i + 0.5) / n - 0.5) * wide + rng.range(-0.1, 0.1),
        q = r + rng.range(4, 22) * d.g,
        ax = x + Math.cos(a) * q - area.x,
        az = z + Math.sin(a) * q - area.z,
        k = Math.min(1, area.r / (Math.hypot(ax, az) || 1)),
        x0 = x + Math.cos(a) * r,
        z0 = z + Math.sin(a) * r;
      this.list.push({ x: x0, z: z0, x0, z0, tx: area.x + ax * k, tz: area.z + az * k, y: 0, t: 0, fly: rng.range(0.55, 0.9), size: rng.range(0.9, 1.4), spin: rng.range(0, 6) });
    }
    if (this.list.length > SHARD.most) this.list.splice(0, this.list.length - SHARD.most);
  }
  /** 周りの星を1つ喰ったときに呼ばれます。決まった数だけたまると、欠片1つとして、少しずつ数えます。 */
  graze() {
    this.dust = Math.min(STAR.most, this.dust + Math.pow(this.g0 / this.game.d.g, STAR.thin) / STAR.each);
  }
  /** 欠片を動かし、体に触れたものを集めます。@param {number} dt 秒 */
  step(dt) {
    const g = this.game,
      d = g.d,
      fat = Math.max(1, d.size * Math.sqrt(d.bulk)),
      pull = SHARD.pull * d.g * fat * Math.sqrt(d.st.magnet / 2.4 || 1),
      grab = SHARD.grab * d.g * fat;
    this.dustT -= dt;
    if (this.dust >= 1 && this.dustT <= 0) {
      this.dust--;
      this.dustT = 1 / STAR.rate;
      this.add(1);
    }
    let n = 0;
    this.list = this.list.filter((q) => {
      q.t += dt;
      const k = q.t / q.fly;
      if (k < 1) {
        q.x = q.x0 + (q.tx - q.x0) * k;
        q.z = q.z0 + (q.tz - q.z0) * k;
        q.y = 4 * (k - k * k) * 13 * q.size * d.g;
        return true;
      }
      q.y *= Math.exp(-dt * 9);
      const at = this._near(q),
        x = at.x - q.x,
        z = at.z - q.z,
        w = Math.hypot(x, z);
      if (w < grab) {
        n++;
        return false;
      }
      if (w < pull) {
        const v = Math.min(1, ((34 + 60 * (1 - w / pull)) * d.g * dt) / w);
        q.x += x * v;
        q.z += z * v;
      }
      return q.t < SHARD.life;
    });
    if (n) this.add(n);
  }
  /** 欠片にいちばん近い、自分の体の場所です。頭に近いときは、頭を選びます。@param {{x:number,z:number}} q 欠片 @returns {{x:number,z:number}} */
  _near(q) {
    const { d, bodyPts: P, bodyN: n } = this.game;
    let x = d.x,
      z = d.z,
      w = Math.hypot(x - q.x, z - q.z) * 0.7;
    for (let i = 4; i < n; i += 4) {
      const r = Math.hypot(P[i * 2] - q.x, P[i * 2 + 1] - q.z);
      if (r >= w) continue;
      w = r;
      x = P[i * 2];
      z = P[i * 2 + 1];
    }
    return { x, z };
  }
  /** 輪の内側にある欠片を、まとめて集めます。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @param {boolean} mine 自分の体で閉じた輪なら真 */
  loop(inside, mine) {
    const left = this.list.filter((q) => q.t < q.fly || !inside(q.x, q.z)),
      n = this.list.length - left.length;
    this.list = left;
    if (n) this.add(mine ? Math.round(n * SHARD.bonus) : n);
  }
  /** 欠片の分だけ育ちます。@param {number} n 欠片の数 */
  add(n) {
    const g = this.game,
      was = this.level;
    this.got += n;
    this.apply();
    g.gain(n);
    g.d.stamina = Math.min(1, g.d.stamina + 0.02 * n);
    g.emit('shard', { n, x: g.d.x, z: g.d.z, k: this.k });
    if (this.level > was) g.emit('swell', { n: this.level, of: this.steps, x: g.d.x, z: g.d.z, k: this.k });
  }
  /** いまの育ちを、自分の龍の大きさ・見た目の太さ・全長の表示に反映します。 */
  apply() {
    const g = this.game,
      u = this.grown;
    g.gMul = this.from * Math.pow(this.grow, u);
    g.d.bulkTo = this.bulk[0] * Math.pow(this.bulk[1] / this.bulk[0], u);
    g.saga = lerp(this.saga[0], this.saga[1], this.span ? Math.log(lerp(1, this.span, this.reach)) / Math.log(this.span) : u);
    if (this.boon) g.st = g.d.st = g._stats();
  }
  /** 育った分だけ、能力値を上げます。@param {object} st 能力値。書き換えます */
  raise(st) {
    for (const k in this.boon) st[k] *= Math.pow(this.boon[k], this.grown);
  }
}
