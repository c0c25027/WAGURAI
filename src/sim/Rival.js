import {steerLoop} from './Encircle.js';
import { angDiff, clamp } from './math.js';
import { CAP, SerpentPath } from './Dragon.js';
import { Boss } from './Boss.js';
import { DRAGON_ARTS, Ikazuchi, Koen } from './DragonArts.js';
import { Spinner } from './Spinner.js';

/** 体力が尽きる直前の、体の長さと太さの割合です。傷を負うほど縮み、囲みやすくなります。定義の shrink で変えられます。 */
export const SHRINK = { len: 0.6, girth: 0.72 };
/**
 * 体の輪1つで減らせる体力の上限を決める、囲む回数です。どれだけ力を育てても、輪だけで倒すには、この回数がかかります(技や端への激突でも、別に減ります)。
 * 世界が1つ進むごとに、step 回分ずつ増えます。龍戦に割り込む界の龍は duel 回です。
 */
export const BLOWS = { base: 4, step: 1.3, duel: 5 };
/** 技・炎・残環で減らせる体力の割合です。rate は1秒あたり、pool はまとめて減らせる上限です。燃え跡などが続けて当たっても、囲まずに弱りきらないようにします。 */
export const SOAK = { rate: 0.007, pool: 0.05 };
/**
 * 旅の界の龍の、始まりの体の長さと太さの倍率です。始まりは大きく、傷を負うほど縮み、最後は SHRINK と同じ大きさになります。
 * soft は、はじめて会う宵町の龍の倍率です。
 */
export const BULK = { len: 1.6, girth: 1.7, soft: { len: 1.4, girth: 1.45 } };
/**
 * 旅の界の龍を、始まりの大きさにします。龍戦の龍と、節を持つ虚空ノ龍は変えません。
 * @param {import('./Game.js').Game} game ゲーム @param {object} def 龍の定義 @returns {object} 大きさを変えた定義
 */
export function bulky(game, def) {
  if (game.melee || def.node || def.shrink) return def;
  const k = game.stageIndex ? BULK : BULK.soft;
  return { ...def, len: def.len * k.len, girth: (def.girth || 1) * k.girth, shrink: { len: SHRINK.len / k.len, girth: SHRINK.girth / k.girth } };
}

/**
 * 端の近くでの動きです(大きさ1のときの距離)。turn より端に近いと、内側へ戻ろうとします。
 * near より端に近い龍は、加速して迫られると逃げます。sight は、迫られたと感じる距離、fast は、逃げる速さの倍率、run は、一度逃げはじめてから逃げつづける秒数です。
 * 旅の界の龍では、端までの距離を、戦いの舞台の外側の線(Rim の pen)から測ります。chase は、舞台の外へ逃げた龍が、加速して迫られたと感じる距離、aim は、まっすぐ迫られているとみなす向きのずれです。calm は、加速しない龍(虚空ノ龍)に迫られたと感じる距離です。
 */
const EDGE = { turn: 20, near: 85, sight: 44, fast: 1.9, run: 1.3, chase: 60, aim: 0.45, calm: 18 };
/**
 * 端の龍へ、自分からぶつからないための値です。look は、何秒先の行く手まで端を気にするか、gap は、それに足す距離(大きさ1のとき)、turn は、内側へ曲がる速さ(1秒あたりのラジアン)です。
 * push は、加速して迫られてから、端を避けるゆとりが戻るまでの秒数です。この間だけは、端へ追いやられます。
 */
const WARD = { look: 0.5, gap: 10, turn: 5, push: 0.3 };

/** 体に沿って取り出す点の数です。 */
export const RIVAL_N = 70;

/**
 * 界の龍(各世界の最後に現れる、敵の龍)です。
 * 龍のまわりを泳ぎ、世界ごとに違う技(arts)を順に使います。追いつづけると息切れし、囲む好機が生まれます。
 * 使う技のうち1つは、その龍だけの「主の技」(SIGNS)です。倒しても手に入らず、選んで使うこともできません。
 * そのほかに、世界ごとに1つ、自動で出る技(art)を持ちます。倒すと、その技が手に入ります。
 * 傷を負うほど体が短く、細くなり、囲みやすくなります。
 * どの龍も、頭が自分の体に届くと輪を閉じ、こちらを囲み返します。coil は、次に囲み返すまでの秒数です(序盤の龍ほど長くします)。
 */
export class Rival extends Boss {
  /** @param {import('./Game.js').Game} game ゲーム本体 @param {object} def 定義(stages.js の dragon) @param {number} x 位置X @param {number} z 位置Z */
  constructor(game, def, x, z) {
    def = bulky(game, def);
    super(game, { r: 3.2 * (def.girth || 1), ...def }, x, z);
    const to = Math.atan2(game.d.z - z, game.d.x - x);
    /** 傷を負う前の、体の長さと太さです。 */
    this.full = { len: def.len * game.d.g, girth: def.girth || 1, r: this.r };
    this.girth = this.full.girth;
    /** 体の大きさを決める、体力の割合です。急に縮まないように、ゆっくり追いつきます。 */
    this.vigor = 1;
    /** いま、技や残環で減らせる体力です。少しずつ戻ります。 */
    this.soak = this.max * SOAK.pool;
    this.serpent = new SerpentPath(x, z, to + 0.7, this.full.len);
    this.pts = new Float32Array(2 * RIVAL_N);
    this.serpent.sample(RIVAL_N, this.pts);
    this.dir = this.serpent.dir;
    this.wait = 0;
    /** 輪を描いて回るたびに、空間を切り離す力です。虚空ノ龍だけが持ちます。 */
    this.spinner = def.spins ? new Spinner(game, this) : null;
    this.chase = 0;
    this.tired = 0;
    this.art = null;
    this.artT = 0;
    this.rest = 2.4;
    this.ai = 0;
    /** 技を向ける相手です。ふつうの旅では、いつも自分の龍です。 */
    this.tgt = game.d;
    /** いま泳いでいる速さです。ほかの龍が、行く手を読むために使います。 */
    this.speed = 0;
    /** 順に使う技の一覧です。 */
    this.moves = def.arts;
    /** 固有の技が、次に出るまでの秒数です。 */
    this.passive = 3.2;
    /** 自動で出す技の一覧と、その番号です。強化版の龍は、2つ以上を順に出します。 */
    this.kit = [def.art, ...(def.also || [])].filter(Boolean);
    this.kitAt = 0;
    /** 囲まれかけているときの多角形です。画面の警告に使います。 */
    this.threat = null;
    /** 端の龍にぶつかって傷を負ってから、次に傷を負うまでの秒数です。 */
    this.crashT = 0;
    /** 逃げつづける残りの秒数です。 */
    this.fear = 0;
    /** 加速して迫られ、端を避けられない残りの秒数です。 */
    this.push = 0;
  }
  /** 体の輪だけで倒すときに、最低限要る輪の数です。龍戦のふつうの龍は、0(上限なし)です。@returns {number} */
  get blows() {
    const g = this.game;
    return g.melee ? (this.def.lord ? BLOWS.duel : 0) : BLOWS.base + BLOWS.step * g.stageIndex;
  }
  /** 体の輪1つで減らせる体力の上限です。@returns {number} */
  get most() {
    return this.blows ? this.max / this.blows : Infinity;
  }
  /** 技や残環で傷を負います。決まった速さより早くは、減りません。@param {number} dmg 減る量 */
  wound(dmg) {
    if (!this.blows) return super.wound(dmg);
    const d = Math.min(dmg, this.soak);
    this.soak -= d;
    if (d > 0) super.wound(d);
  }
  /** 残りの体力に合わせて、体を縮めます。@param {number} dt 秒 */
  _wither(dt) {
    this.vigor += (clamp(this.hp / this.max, 0, 1) - this.vigor) * (1 - Math.exp(-dt * 2.2));
    const at = (low) => low + (1 - low) * this.vigor,
      S = this.def.shrink || SHRINK;
    this.serpent.length = this.full.len * at(S.len);
    this.girth = this.full.girth * at(S.girth);
    this.r = this.full.r * at(S.girth);
  }
  /** 囲まれたときに呼ばれます。@param {number} dmg 減る量 @param {boolean} [main] 自分の体で閉じた輪なら真 */
  hit(dmg, main = true) {
    const g = this.game;
    if (main) this.hp -= dmg;
    else this.wound(dmg);
    this.hits++;
    this.stagger = 0.9;
    this.art = null;
    this.rest = 1.6;
    if (this.hp <= 0) {
      this.dead = true;
      return;
    }
    const n = 8 + g.stageIndex,
      sc = Math.pow(g.d.g, 0.8);
    for (let i = 0; i < n; i++) g.shoot(this.x, this.z, (i / n) * 6.283, 12 * sc);
  }
  /** 体の3割を超えて捕らえられたときだけ、傷つきます。@param {Function} inside 内側かを調べる関数 @returns {number} */
  _partly(inside) {
    const u = this.bodyIn(inside);
    return u > 0.3 ? u : 0;
  }
  /** 体のうち、輪の内側にある割合を返します。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @returns {number} 0〜1 */
  bodyIn(inside) {
    const P = this.front;
    let c = 0;
    for (let i = 0; i < RIVAL_N; i += 2) if (inside(P[i * 2], P[i * 2 + 1])) c++;
    return c / (RIVAL_N / 2);
  }
  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    this.t += dt;
    this.pullF = 0;
    this.cold = Math.max(0, (this.cold || 0) - dt);
    this.stagger = Math.max(0, this.stagger - dt);
    this.wait -= dt;
    this.soak = Math.min(this.max * SOAK.pool, this.soak + this.max * SOAK.rate * dt);
    this._wither(dt);
    this._breath(dt);
    const d = this.game.d,
      p = this.serpent,
      prey = (this.tgt = this._prey());
    this._passive(dt);
    const dx = prey.x - p.x,
      dz = prey.z - p.z,
      dist = Math.hypot(dx, dz),
      to = Math.atan2(dz, dx);
    let sp = (prey === d && this._flee(dt, to, dist)) || this._arts(dt, to, dist);
    if (sp === null) {
      p.dir += clamp(angDiff(p.dir, this._lead(to, dist)) * 5, -1, 1) * 2.5 * dt;
      sp = this.def.speed * (this.tired ? 0.16 : this.stagger > 0 ? 0.3 : this.wait > 0.8 ? 0.55 : this.rage ? 1.1 : 1) * this._haste(dist);
    }
    sp *= d.g * (this.cold > 0 ? 0.4 : 1) * this.game.st.heavy;
    this.speed = sp;
    this._ward(sp, dt);
    // 体がとても長いときは、点の間隔を広げて、道筋の配列に収めます
    p.advance(sp * dt, Math.max(0.6 * d.g, (p.length * 1.1) / CAP));
    const q = Math.hypot(p.x, p.z),
      A = this.game.rim.r - this.girth * d.g;
    this.crashT = Math.max(0, this.crashT - dt);
    if (q > A) {
      p.x *= A / q;
      p.z *= A / q;
      this.fear = 0;
      p.dir = Math.atan2(-p.z, -p.x) + clamp(angDiff(Math.atan2(-p.z, -p.x), p.dir), -0.9, 0.9);
      this.x = p.x;
      this.z = p.z;
      this.game.crash(this);
    }
    this.x = p.x;
    this.z = p.z;
    this.dir = p.dir;
    p.sample(RIVAL_N, this.pts);
    this._touch();
    this._coil();
    if (this.stagger > 0 || this.leap || this.ghost > 0) this.spinner?.reset();
    else this.spinner?.step(p, dt);
  }
  /** 追う相手です。ふつうの旅では、いつも自分の龍です。龍戦の龍は、これを変えます。@returns {{x:number,z:number}} */
  _prey() {
    return this.game.d;
  }
  /** 相手のまわりを回るときに使う、体の長さです。龍戦の長い龍では、これを抑えます。@returns {number} */
  get lap() {
    return this.full.len;
  }
  /** 輪を閉じるときに調べる、頭の側の体の点です。龍戦の長い龍では、前のほうだけを細かく取ります。@returns {Float32Array} */
  get front() {
    return this.pts;
  }
  /** 泳ぐ速さの倍率です。龍戦の龍は、これを変えます。@param {number} _dist 相手までの距離 @returns {number} */
  _haste(_dist) {
    return 1;
  }
  /** 追いかけ合いが続くと、息切れして止まります(囲む好機です)。@param {number} dt 秒 */
  _breath(dt) {
    const g = this.game,
      def = this.def;
    if (this.tired) {
      this.tired = Math.max(0, this.tired - dt);
      if (!this.tired) this.chase = 0;
      return;
    }
    this.chase = this.stagger > 0 ? 0 : this.chase + dt;
    if (this.chase > def.chase && !this.art) {
      this.tired = def.tired;
      // 龍戦では、囲みに行けるほど近い龍の息切れだけを知らせます
      if (Math.hypot(this.x - g.d.x, this.z - g.d.z) < (g.melee ? 45 : 90) * g.d.g) g.emit('tired', { x: this.x, z: this.z, name: def.name });
    }
  }
  /** 固有の技を、決まった間隔で自動で出します。息切れとひるみの間は止まります。@param {number} dt 秒 */
  _passive(dt) {
    const g = this.game;
    if (!this.kit.length || this.tired || this.stagger > 0 || Math.hypot(this.tgt.x - this.x, this.tgt.z - this.z) > 75 * g.d.g * g.lag) return;
    this.passive -= dt;
    if (this.passive > 0) return;
    const k = this.kit[this.kitAt++ % this.kit.length];
    this.passive = (DRAGON_ARTS[k].foe * (this.rage ? 0.8 : 1)) / g.hard.pace / (1 + 0.35 * (this.kit.length - 1));
    g.arts.foe(k, this);
  }
  /** 泳ぐ向きを決めます。龍のまわりを回り、壁の近くでは内側へ戻ります。@param {number} to 龍への向き @param {number} dist 龍までの距離 @returns {number} 向き */
  _lead(to, dist) {
    const p = this.serpent,
      // 体が縮んでも、まわる輪の大きさは変えません(頭にまっすぐ寄ってこないようにします)
      R = ((this.lap * 0.72) / 6.283) * (this.def.coil < 5 ? 1 : 1.3),
      cross = Math.sin(to - p.dir) > 0 ? 1 : -1,
      left = this.game.rim.inPen(p.x, p.z) / this.game.d.g,
      shy = left < EDGE.near ? this._shy() : 0;
    // 端の近くでは、自分の龍の体を避けます。体で行く手をふさぐと、端へ追いやれます
    if (shy) return p.dir + shy;
    if (left < EDGE.turn && Math.cos(Math.atan2(p.z, p.x) - p.dir) > -0.3) return Math.atan2(-p.z, -p.x) + cross * 0.5;
    const course=steerLoop(this,to,dist);
    if(course!==null)return course;
    if (this.wait > 0) return to + Math.PI * 0.8;
    if (dist > R * 1.15) return to - cross * clamp(R / dist, 0, 1) * 0.95;
    return to - cross * (1.35 + ((R * 0.8 - dist) / R) * 0.4);
  }
  /**
   * 行く手に端の龍がいるときは、内側へ曲がって避けます。技で突き進む間も、逃げている間も同じです。
   * 加速して迫られている間だけは、避けるゆとりがなく、端へ追いやられます。
   * @param {number} v 泳ぐ速さ(1秒あたりの距離) @param {number} dt 秒
   */
  _ward(v, dt) {
    if (this.push > 0) return;
    const p = this.serpent,
      s = this.game.d.g,
      out = Math.atan2(p.z, p.x),
      a = angDiff(out, p.dir);
    if (Math.abs(a) > 1.8 || this.game.rim.left(p.x, p.z) > v * WARD.look + (this.girth + WARD.gap) * s) return;
    p.dir += (a < 0 ? -1 : 1) * WARD.turn * dt;
  }
  /**
   * 端の近くで、加速して迫られると逃げます。迫られている間は端のほうへ、間が空くと、端に沿って内側へ逃げます。
   * 加速して追いつづければ、端の龍にぶつけられます。近くにいるだけでは、端まで逃げません。
   * @param {number} dt 秒 @param {number} to 自分の龍への向き @param {number} dist 自分の龍までの距離 @returns {number} 逃げる速さ。逃げないときは0
   */
  _flee(dt, to, dist) {
    const g = this.game,
      d = g.d,
      p = this.serpent;
    const left = g.rim.inPen(p.x, p.z);
    this.fear = Math.max(0, this.fear - dt);
    this.push = Math.max(0, this.push - dt);
    if (this.tired || this.stagger > 0) this.fear = this.push = 0;
    else if (d.rush && dist < (d.still ? EDGE.calm : this.fear && left < 0 ? EDGE.chase : EDGE.sight) * d.g && left < EDGE.near * d.g && Math.abs(angDiff(d.dir, to + Math.PI)) < EDGE.aim) {
      if (!this.fear) g.emit('flee', { x: this.x, z: this.z, B: this });
      this.fear = EDGE.run;
      this.push = WARD.push;
    }
    if (!this.fear) return 0;
    this.art = null;
    this.rest = Math.max(this.rest, 0.8);
    // 追われる向きへ逃げます。迫られている間は外向き、間が空くと内向きを足します
    const k = (this.push > 0 ? 0.3 : -1) / (Math.hypot(p.x, p.z) || 1),
      a = Math.atan2(-Math.sin(to) + p.z * k, -Math.cos(to) + p.x * k);
    p.dir += clamp(angDiff(p.dir, a) * 6, -1, 1) * 3.6 * dt;
    return this.def.speed * EDGE.fast;
  }
  /** 行く手にある、自分の龍の体を避ける向きです。@returns {number} 曲がる向きと大きさ。体が近くにないときは0 */
  _shy() {
    const g = this.game,
      p = this.serpent,
      R = 15 * g.d.g,
      B = g.bodyPts;
    let near = R,
      side = 0;
    for (let i = 4; i < g.bodyN; i += 2) {
      const x = B[i * 2] - p.x,
        z = B[i * 2 + 1] - p.z,
        q = Math.hypot(x, z),
        a = angDiff(p.dir, Math.atan2(z, x));
      if (q > near || Math.abs(a) > 1.3) continue;
      near = q;
      side = a > 0 ? -1.3 : 1.3;
    }
    return side;
  }
  /**
   * 技を進めます。
   * @param {number} dt 秒 @param {number} to 龍への向き @param {number} dist 龍までの距離 @returns {number|null} 技が泳ぐ速さを決めるときは、その値
   */
  _arts(dt, to, dist) {
    const g = this.game;
    if (this.tired || this.stagger > 0) return null;
    if (!this.art) {
      this.rest -= dt;
      if (this.rest <= 0 && dist < 72 * g.d.g * g.lag) {
        this.art = this.moves[this.ai++ % this.moves.length];
        this.artT = 0;
        this.warned = false;
        this.fire = 0;
        this.n = 0;
        this.spin = to;
        g.emit('bossPat', { pat: this.art, x: this.x, z: this.z });
      }
      return null;
    }
    this.artT += dt;
    this.fire -= dt;
    const r = this[`_${this.art}`](to, Math.pow(g.d.g, 0.8), dt);
    if (r.done) {
      this.art = null;
      this.rest = (this.def.rest * (this.rage ? 0.75 : 1)) / g.hard.pace;
    }
    return r.speed ?? null;
  }
  /** 技: 泳いだ跡に、灯(時間がたつと弾ける)を落とします。@returns {{done:boolean}} */
  _lantern() {
    const g = this.game;
    if (this.fire <= 0) {
      this.fire = 0.42;
      const i = 6 + this.n * 7;
      g.zone(this.pts[i * 2], this.pts[i * 2 + 1], 4.6 * g.foeG, 1.5);
      this.n++;
    }
    return { done: this.n >= (this.rage ? 8 : 6) };
  }
  /** 技(紅蓮の熾火): 燃える体から、泳いだ跡に火柱を続けて上げます。@returns {{done:boolean}} */
  _ember() {
    const g = this.game;
    if (this.fire <= 0) {
      this.fire = 0.36;
      const i = 4 + this.n * 7;
      g.arts.add(new Koen(g, false, 1, { x: this.pts[i * 2], z: this.pts[i * 2 + 1], r: 4.6 * g.foeG, warn: 1.1, n: this.n }));
      this.n++;
    }
    return { done: this.n >= (this.rage ? 9 : 7) };
  }
  /** 技: 構えてから、まっすぐ突き進みます。@param {number} to 龍への向き @param {number} sc 速さの倍率 @param {number} dt 秒 @returns {{done:boolean,speed:number}} */
  _rush(to, sc, dt) {
    const p = this.serpent;
    if (this.artT < 1) {
      if (!this.n) {
        this.n = 1;
        this.game.emit('warn', { x: this.x, z: this.z, big: 1 });
      }
      p.dir += clamp(angDiff(p.dir, to) * 6, -1, 1) * 3.4 * dt;
      return { done: false, speed: 5 };
    }
    return { done: this.artT > (this.rage ? 2 : 1.8), speed: 44 };
  }
  /** 主の技(百燈): 灯の列が、切れ目を残してまわりを囲み、最後に真ん中で弾けます。@returns {{done:boolean}} */
  _procession() {
    const g = this.game,
      s = g.foeG,
      d = this.tgt;
    if (!this.n) {
      const n = 12,
        open = this.rage ? 3 : 5,
        // 切れ目は、龍の進む先に置きます
        a0 = d.dir + ((open + 1) / 2 / n) * 6.283;
      for (let i = 0; i < n - open; i++) {
        const a = a0 + (i / n) * 6.283;
        g.zone(d.x + Math.cos(a) * 16 * s, d.z + Math.sin(a) * 16 * s, 3.8 * s, 1.5 + i * 0.05);
      }
      g.zone(d.x, d.z, 9 * s, 2.7);
      this.n = 1;
    }
    return { done: this.artT > 1.4 };
  }
  /** 主の技(鉄軌): 狙い直しながら、続けて突き進みます。雷の龍は、通った跡に雷を落とします。@param {number} to 龍への向き @param {number} _sc 速さの倍率 @param {number} dt 秒 @returns {{done:boolean,speed:number}} */
  _express(to, _sc, dt) {
    const p = this.serpent,
      lap = 1.5,
      k = Math.floor(this.artT / lap),
      u = this.artT - k * lap;
    if (u >= 0.85) {
      if (this.fire <= 0 && this.kit[0] === 'ikazuchi') {
        this.fire = 0.15;
        const g = this.game;
        g.arts.add(new Ikazuchi(g, false, 1, { x: this.x, z: this.z, r: 3.6 * g.foeG, warn: 0.9, n: 1 }));
      }
      return { done: false, speed: 42 };
    }
    if (this.n <= k) {
      if (k >= (this.rage ? 3 : 2)) return { done: true, speed: 8 };
      this.n = k + 1;
      this.game.emit('warn', { x: this.x, z: this.z, big: 1 });
    }
    p.dir += clamp(angDiff(p.dir, to) * 6, -1, 1) * 3.6 * dt;
    return { done: false, speed: 6 };
  }
  /** 主の技(虚無): まわりの空間を盤の目に分け、互い違いに消します。@returns {{done:boolean}} */
  _lattice() {
    const g = this.game,
      s = 13 * g.foeG;
    if (this.fire <= 0 && this.n < (this.rage ? 3 : 2)) {
      if (!this.n) this.mid = g.arts.ahead(0.8, this.tgt);
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) if ((i + j + this.n) & 1 && i * i + j * j < 14) g.zone(this.mid.x + i * s, this.mid.z + j * s, 5.2 * g.foeG, 1.5);
      this.fire = 1.2;
      this.n++;
    }
    return { done: this.artT > (this.rage ? 3.2 : 2) };
  }
  /** 主の技(海鳴): 頭と体の半ばから、広い切れ目のある大波を出します。@param {number} _to 龍への向き @param {number} sc 速さの倍率 @returns {{done:boolean}} */
  _tide(_to, sc) {
    const g = this.game;
    if (this.fire <= 0) {
      this.fire = 1.8;
      const i = this.n % 2 ? RIVAL_N >> 1 : 0,
        x = this.pts[i * 2],
        z = this.pts[i * 2 + 1];
      g.ringWave(x, z, 19 * sc, 1.1);
      g.emit('stomp', { x, z });
      this.n++;
    }
    return { done: this.n >= (this.rage ? 3 : 2) && this.fire < 0.4 };
  }
  /** 主の技(星屑): 体の両側から、棘の弾を放ちます。@param {number} _to 龍への向き @param {number} sc 速さの倍率 @returns {{done:boolean}} */
  _spines(_to, sc) {
    const g = this.game,
      P = this.pts;
    if (!this.warned) {
      this.warned = true;
      g.emit('warn', { x: this.x, z: this.z });
    }
    if (this.artT > 0.6 && this.fire <= 0) {
      this.fire = 0.75;
      for (let i = 5 + (this.n % 2) * 4; i < RIVAL_N - 2; i += 9) {
        const a = Math.atan2(P[i * 2 - 1] - P[i * 2 + 3], P[i * 2 - 2] - P[i * 2 + 2]) + Math.PI / 2;
        g.shoot(P[i * 2], P[i * 2 + 1], a, 11 * sc);
        g.shoot(P[i * 2], P[i * 2 + 1], a + Math.PI, 11 * sc);
      }
      this.n++;
    }
    return { done: this.n >= (this.rage ? 3 : 2) };
  }
  /** 主の技(紅蓮): 頭から、ゆっくり回る光線を吐きます。@param {number} to 龍への向き @returns {{done:boolean,speed:number}} */
  _flame(to) {
    if (!this.n) {
      this.n = 1;
      const s = Math.sin(to - this.dir) > 0 ? 1 : -1;
      this.game.beam(this, to - 0.95 * s, s * 0.5, 1.2, 2.3);
      if (this.rage) this.game.beam(this, to - 0.95 * s + Math.PI, s * 0.5, 1.2, 2.3);
    }
    return { done: this.artT > 3.6, speed: this.def.speed * 0.45 };
  }
  /** 主の技(常闇): 頭へ引き寄せながら、渦の弾を放ちます。@param {number} _to 龍への向き @param {number} sc 速さの倍率 @returns {{done:boolean,speed:number}} */
  _pull(_to, sc) {
    this.pullF = clamp(this.artT, 0, 1) * (this.rage ? 14 : 11) * sc;
    if (this.fire <= 0) {
      this.fire = 0.24;
      this.spin += 0.5;
      for (let i = 0; i < 2; i++) this.game.shoot(this.x, this.z, this.spin + i * Math.PI, 11.5 * sc);
    }
    return { done: this.artT > 3.4, speed: this.def.speed * 0.4 };
  }
  /** 技: 狙った向きに、扇形の弾を放ちます。@param {number} to 龍への向き @param {number} sc 速さの倍率 @returns {{done:boolean}} */
  _fan(to, sc) {
    if (this.fire <= 0) {
      this.fire = 0.8;
      const m = this.rage ? 2 : 1;
      for (let i = -m; i <= m; i++) this.game.shoot(this.x, this.z, to + i * 0.2, 16 * sc);
      this.n++;
    }
    return { done: this.n >= 2 };
  }
  /** 地面の上に出ている、体の点の数です。触れると傷つくのは、ここまでです。@returns {number} */
  get seen() {
    return RIVAL_N;
  }
  /** 体に触れたかを調べます。加速している間は、すり抜けられます。 */
  _touch() {
    const g = this.game,
      d = g.d;
    if (d.dashing || this.t < 1.2) return;
    if (this.touches(d.x, d.z, (0.75 * this.girth + g.headR) * d.g * 1.05)) g.hurt('fang');
  }
  /** その場所が、体に触れるかを調べます。@param {number} x 位置X @param {number} z 位置Z @param {number} w 触れる距離 @returns {boolean} */
  touches(x, z, w) {
    // 長い体では点の間があくため、近くに点があるときだけ、道筋を細かく調べます
    const half = this.serpent.length / (RIVAL_N - 1) / 2,
      fine = half > w * 0.6,
      R = fine ? w + half : w;
    for (let i = 0; i < this.seen; i++) if ((x - this.pts[i * 2]) ** 2 + (z - this.pts[i * 2 + 1]) ** 2 < R * R) return !fine || !!this.serpent.nearest(x, z, w);
    return false;
  }
  /** 自分の体に頭が届いたら、輪を閉じて囲みます。届きそうなときは、threat に形を残します。 */
  _coil() {
    this.threat = null;
    if (this.wait > 0 || this.stagger > 0 || this.tired || this.art === 'rush') return;
    const g = this.game,
      d = g.d,
      p = this.serpent,
      P = this.front;
    let best = 1e9,
      at = -1;
    for (let i = 26; i < RIVAL_N; i++) {
      const q = Math.hypot(p.x - P[i * 2], p.z - P[i * 2 + 1]);
      if (q < best) {
        best = q;
        at = i;
      }
    }
    if (best > 15 * d.g) return;
    const poly = Array.from(P.subarray(0, (at + 1) * 2));
    if (best < Math.max(2.6, 1.1 * this.girth) * d.g) {
      this.wait = this.def.coil * (this.def.apex ? 1 : .85);
      g.enemyLoop(poly, this);
    } else this.threat = { poly, near: 1 - best / (15 * d.g) };
  }
}
