import { Caster, LEAP } from './Caster.js';
import { Feed } from './Feed.js';
import { RIVAL_N } from './Rival.js';
import { ACTS } from './TrueArts.js';
import { LAST, LY, STAGES } from './stages.js';
import { angDiff, clamp, damp, lerp } from './math.js';

/**
 * 虚空ノ龍の、第2の姿です。世界を囲んでいた体をほどき、さらに大きくなって、平面で戦います。
 * apex は、欠片と星を集めて育つ自分の龍と、傷で縮む相手が、大きさを逆転させていく主の印です。
 * 始まりの体は、広い舞台を大きく横切る長さと、自分の龍を見下ろす太さにします。
 */
export const VOID_APEX = { ...STAGES[6].dragon, apex: true, hp: 300, len: 225, girth: 3.2, speed: 16.5, chase: 7.5, tired: 3.4, coil: 6, arts: [] };

/**
 * 戦いの舞台です。r は、黒い虚無に囲まれた地面の半径、g は、始まりの自分の龍の大きさ、at は、始まりに向かい合う所(半径に対する、中心からの割合)です。
 * 広い舞台を埋めるほど、はじめから互いに大きくします。
 */
export const FIELD = { r: 1300, g: 8, at: 0.24 };
/** 全長の表示(メートル)の、始まり(約30億光年)、すべての能力が最大になる所(900億光年)、育ちの上限(920億光年)です。最後の10億光年は、倒した瞬間に伸びます。 */
const SPAN = { from: STAGES[LAST].len[1] * Math.pow(STAGES[6].len[1] / STAGES[LAST].len[1], 0.75), peak: 9e10 * LY, top: 9.2e10 * LY };
/**
 * 自分の龍の育ちです。need は満ちるまでの欠片の数、grow は最大の大きさの倍率、bulk は見た目の太さ(ふつうの龍戦に対する倍率)の始まりと終わり、saga は戦いの進み具合です。
 * span は、全長の表示が何倍に伸びるか、peak は、すべての能力が最大になる時点、boon は、最大の能力値の倍率です。大きさと合わせて、すべての能力が上がっていきます。
 */
const GROW = {
  need: 430,
  steps: 10,
  grow: 2.1,
  bulk: [1.9, 2.6],
  saga: [1.5, (2 * Math.log(SPAN.top / STAGES[LAST].len[1])) / Math.log(STAGES[6].len[1] / STAGES[LAST].len[1])],
  span: SPAN.top / SPAN.from,
  peak: { k: 0.92, len: (SPAN.peak - SPAN.from) / (SPAN.top - SPAN.from) },
  boon: { power: 1.7, speed: 1.2, turn: 1.2, stamina: 1.6, staminaRegen: 1.5, artPow: 1.4, artPace: 0.7, roar: 1.3, magnet: 1.3 },
};
/** 相手の尾が地の底から抜けて、全身が見える、自分の龍の全長(メートル)です。800億光年です。 */
const SIGHT = 8e10 * LY;
/**
 * 相手の縮み方です。len は、縮みきったときの体の長さ(自分の龍の長さに対する割合)、same は、そのときの太さ(自分の龍に対する割合)です。
 * floor は、追いつめたときに残る体力の割合、blows は、体の輪だけで追いつめるのに最低限要る回数、whole は、尾が地の底にある間に、見えている全身を囲んだときの、減らせる体力の倍率です。
 */
const WANE = { len: 0.3, same: 0.62, floor: 0.02, blows: 15, whole: 1.6 };
/** 相手の技の範囲です(自分の龍の大きさに対する倍率)。fade は、自分の龍が育つほど狭くなる度合い、tame は、自分の龍が満ちたあとの倍率です。 */
const SCOPE = { fade: 0.5, tame: 0.28 };
/** 使う技の並びです(ACTS の id)。旅で喰ってきた、界の龍の順です。 */
const ORDER = ['d_hyakuto', 'd_uminari', 'd_hoshikuzu', 'd_tekki', 'd_guren', 'd_tokoyami'].map((id) => ACTS.find((q) => q.id === id));
/** 6体の技を使いきったあとの技です。 */
const LAST_ACT = ACTS.find((q) => q.id === 'd_void');
/** 技と技の間の秒数と、技が出てから欠片が散るまでの秒数です。 */
const EVERY = 5.4,
  SPILL = [1.3, 2.7];
/** 尾が地の底へもぐりはじめる場所(体に沿った割合)と、追いつめられてから、尾が抜けて全身が出るまでの秒数です。 */
const BURY = { from: 0.8, edge: 0.04, out: 2.4 };
/** 見えている体をすべて囲んでも、尾が地の底にあって決着しないことを、知らせる間隔です(秒)。 */
const ROOTED = 9;
/** 追いつめられたあと、丸まる前に戻る所です(舞台の半径に対する、中心からの割合)。 */
const HOME_IN = 0.68;
/** 始まってから、技を出さず、触れても傷つけない秒数です。 */
export const CALM = 2.6;
/** 決着のあとに残る世界の半径です(大きさ1あたり)。最後のムービーで、この範囲を喰い終えます。 */
export const LEFT = 10;

/**
 * 平面で戦う、虚空ノ龍の第2の姿です。技と傷のたびに欠片を散らし、自分の龍は、それと周りの星を集めて育ちます。
 * 傷を負うほど、また自分の龍が育つほど、短く、細くなります。追いつめるか、自分の龍が800億光年を超えると、尾まで地の底から抜けて、全身が出ます。
 * 自分の龍が、育ちの上限の920億光年に届くと、残りの体力によらず無力になり(tame)、全身を囲むと一撃で決着します。
 */
export class VoidApex extends Caster {
  /** @param {import('./Game.js').Game} game ゲーム本体。自分の龍は、もう舞台に着いています @param {object} def 定義 @param {number} x 位置X @param {number} z 位置Z */
  constructor(game, def, x, z) {
    // 標準より遅い龍を選んだときは、追う速さも同じ割合で落とし、逃げきれるようにします
    super(game, { ...def, speed: def.speed * Math.min(1, game.form.mod?.speed || 1) }, x, z);
    const d = game.d;
    /** この姿になったときの、自分の龍の大きさです。体の大きさは、これを基準に決まったまま変わりません。 */
    this.g0 = d.g;
    /** 舞台の中心と半径です。外は、黒い虚無です。 */
    this.hub = { x: 0, z: 0, r: FIELD.r };
    this.feed = new Feed(game, GROW);
    d.bulk = d.bulkTo;
    /** 傷が体に出ている度合いです(0〜1)。なめらかに追いつきます。 */
    this.worn = 0;
    /** いまの技の番号です。ORDER の数と同じなら、最後の技です。 */
    this.at = -1;
    /** 追いつめられ、全身を囲めば決着するかどうかです。 */
    this.ripe = false;
    /** 追いつめられたあと、縁から離れて、丸まれる所まで戻ったかどうかです。 */
    this.home = false;
    /** 尾が、地の底から抜けた割合です(0 もぐっている、1 全身が出ている)。 */
    this.bare = 0;
    /** いま閉じた輪に、見えている全身が入っているかどうかです。 */
    this.grasp = false;
    /** 尾がまだ地の底にあることを、次に知らせるまでの秒数です。 */
    this.rootT = 0;
    /** 尾まで抜けた全身を、囲まれたかどうかです。 */
    this.wrapped = false;
    /** 自分の龍が920億光年に届き、無力になったかどうかです。技は小さくなり、自分の龍を傷つけません。 */
    this.tame = false;
    /** いまの技の範囲の倍率です。なめらかに変わります。 */
    this.scope = 1;
    this.ghost = CALM;
    this.wait = CALM;
    this.rest = 1e9;
  }
  /** 散らばっている欠片です。@returns {object[]} */
  get shards() {
    return this.feed.list;
  }
  /** 欠片の集まり具合です。@returns {number} 0〜1 */
  get ready() {
    return this.feed.k;
  }
  /** 負わせた傷の割合です。追いつめると1になります。@returns {number} 0〜1 */
  get along() {
    return clamp((1 - this.hp / this.max) / (1 - WANE.floor), 0, 1);
  }
  /** 体の輪だけで追いつめるときに、最低限要る輪の数です。@returns {number} */
  get blows() {
    return WANE.blows;
  }
  /** いまの技です。@returns {object|null} */
  get act() {
    return this.at < 0 ? null : ORDER[this.at] || LAST_ACT;
  }
  /** @returns {boolean} 後半の3体の技を使っている間は真 */
  get rage() {
    return this.at >= 3;
  }
  /** 相手のまわりを回る輪の大きさは、自分の龍の育ちに合わせて広げます。@returns {number} */
  get lap() {
    return this.full.len * Math.pow(this.game.d.g / this.g0, 0.8);
  }
  /** 体が地面にもぐりはじめる場所です(体に沿った割合)。尾を見せず、どこまでも続く巨体に見せます。追いつめられると、尾が抜けて、全身が出ます。@returns {number} */
  get root() {
    return lerp(BURY.from, 1, this.bare);
  }
  /** 描く太さの、尾の側への伸びです。もぐっている間は、尾の先まで太いままに見せます。@returns {number} */
  get reach() {
    return lerp(1.6, 1, this.bare);
  }
  /** 触れると傷つく、体の点の数です。地面の上に出ている所だけです。加速で体をすり抜けられない虚空ノ龍を選んだときは、さらに、頭に近い3割だけが傷つけます。@returns {number} */
  get seen() {
    return Math.floor(super.seen * Math.min(1, this.root + BURY.edge) * (this.game.d.still ? 0.3 : 1));
  }
  /** 技と、移る先を収める舞台です。@returns {{x:number,z:number,r:number}} */
  get ground() {
    return this.hub;
  }
  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    const g = this.game;
    this.scope = damp(this.scope, this.tame ? SCOPE.tame : Math.pow(this.g0 / g.d.g, SCOPE.fade), 2, dt);
    g.actor = this;
    super.update(dt);
    g.actor = null;
    this.feed.step(dt);
    this._hold();
    this._tame();
    this.rootT -= dt;
    if (!this.bared) return;
    if (!this.bare) g.emit('bared', { x: this.x, z: this.z });
    this.bare = Math.min(1, this.bare + dt / BURY.out);
  }
  /** 時が止まっている間も、欠片は集められます。@param {number} dt 秒 */
  halted(dt) {
    this.feed.step(dt);
    this._hold();
    this._tame();
  }
  /** 尾を抜いて、全身を見せる時かどうかです。@returns {boolean} */
  get bared() {
    return this.ripe || this.game.realLength >= SIGHT;
  }
  /** 自分の龍が920億光年に届いた瞬間に、無力にします。残りの体力によらず、全身を囲めば決着します。 */
  _tame() {
    if (this.tame || this.ready < 1 || this.dead) return;
    const g = this.game;
    this.tame = this.ripe = true;
    this.hp = this.max * WANE.floor;
    this.leap = null;
    this.queue = [];
    this.trail = 0;
    this.awakeT = 0;
    this.castT = 3;
    g.arts.clear();
    g.rings = [];
    g.bullets = [];
    g.emit('ripe', { x: this.x, z: this.z, whole: true, full: true });
  }
  /** 自分の龍を、黒い虚無の手前に留めます。触れても傷つかず、縁に沿って滑ります。決着のあとの hub は、最後に喰う範囲なので、留めません。 */
  _hold() {
    if (this.dead) return;
    const p = this.game.d.path,
      q = Math.hypot(p.x, p.z),
      R = this.hub.r - this.game.headR * this.game.d.g;
    if (q <= R) return;
    p.x *= R / q;
    p.z *= R / q;
  }
  /** 傷を負うほど、体が短く、細くなります。縮みきった大きさは、いまの自分の龍に合わせるため、必ず囲めます。@param {number} dt 秒 */
  _wither(dt) {
    super._wither(dt);
    const d = this.game.d,
      g = d.g;
    this.worn = damp(this.worn, 1 - (1 - this.along) * (1 - this.ready), 2.5, dt);
    // 長さも太さも、同じ割合ずつ縮むように見せます
    const to = (from, end) => from * Math.pow(Math.min(1, end / from), this.worn);
    this.serpent.length = to(this.full.len, WANE.len * d.full) + this.trail;
    this.girth = to(this.full.girth * this.g0, WANE.same * d.bulk * d.size * g) / g;
    this.r = 3.2 * this.girth * g;
  }
  /** 体が決まった大きさなので、自分の龍が育つほど、動きもゆっくりに見えます。追いつめられると、さらに遅くなります。@returns {number} */
  _haste() {
    return super._haste() * Math.pow(this.g0 / this.game.d.g, 0.45) * (this.ripe ? 0.62 : 1);
  }
  /** 泳ぐ向きを決めます。舞台の縁に近いと、縁に沿って中へ戻ります。追いつめられると、その場で小さく輪を描き、体を丸めて守ります。@param {number} to 龍への向き @param {number} dist 龍までの距離 @returns {number} 向き */
  _lead(to, dist) {
    const p = this.serpent,
      q = Math.hypot(p.x, p.z),
      R = this.hub.r,
      lim = R * 0.84;
    // 縁の近くで追いつめられたときは、先に中へ戻りきります。縁を避ける動きと丸まる動きをくり返して、囲めなくなるのを防ぎます
    if (this.ripe && !this.home) {
      this.home = q < R * HOME_IN;
      return Math.atan2(-p.z, -p.x);
    }
    if (q >= lim) {
      // 縁に沿う向きのうち、いまの向きに近い方へ曲がりながら、内側へ寄ります
      const out = Math.atan2(p.z, p.x),
        side = angDiff(out, p.dir) > 0 ? 1 : -1;
      return out + side * lerp(1.7, 2.6, clamp((q - lim) / (R * 0.12), 0, 1));
    }
    if (!this.ripe) return super._lead(to, dist);
    // 1歩ごとの曲がりの速さが、体のほとんどで1周する輪の大きさになる向きです
    const turn = (this.speed * 6.2832 * 0.8) / Math.max(1, p.length);
    return p.dir + (this.side ||= Math.sin(to - p.dir) > 0 ? -1 : 1) * Math.min(0.19, turn / 12.5);
  }
  /** 端の龍はもういないため、端を避ける動きも、端へ逃げる動きもしません。 */
  _ward() {}
  /** @returns {number} いつも0 */
  _flee() {
    return 0;
  }
  /** 追いつめられたあとは、囲み返しません。 */
  _coil() {
    if (this.ripe) this.threat = null;
    else super._coil();
  }
  /**
   * 閉じた輪に捕らえられたかを調べます。欠片は、囲むとまとめて集まります。
   * 尾まで地の底から抜けた相手の全身が、自分の体で閉じた輪に入ると、残りの体力によらず、決着します。
   * 尾がまだ地の底にある間は、見えている体をすべて囲むと、深い傷になります。
   * @param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @param {string} src 原因 @returns {number} 効き目
   */
  caught(inside, src) {
    const mine = src === 'loop' || src === 'tail';
    this.feed.loop(inside, mine);
    if (this.t < CALM) return 0;
    this.grasp = mine && this._whole(inside);
    if (this.grasp && this.bare >= 1) {
      this.wrapped = true;
      return 1;
    }
    if (this.grasp && !this.bare && this.rootT <= 0) {
      this.rootT = ROOTED;
      this.game.emit('rooted', { x: this.x, z: this.z });
    }
    return super.caught(inside, src);
  }
  /** 地面の上に出ている全身が、輪の内側にあるかを調べます。地の底の尾は、見えないので数えません。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @returns {boolean} */
  _whole(inside) {
    const n = Math.floor(RIVAL_N * this.root);
    for (let i = 0; i < n; i++) if (!inside(this.pts[i * 2], this.pts[i * 2 + 1])) return false;
    return true;
  }
  /** 囲まれると、体が縮み、欠片がまとめて散ります。全身を囲まれたときだけ、倒れます。@param {number} dmg 傷の量 @param {boolean} [main] 自分の体で閉じた輪なら真 */
  hit(dmg, main = true) {
    if (this.wrapped) {
      this.hp = 0;
      this.dead = true;
      this._leave();
      return;
    }
    if (!main) return this.wound(dmg);
    this._lose(Math.min(this.most*(1+.4*(this.share||0)), dmg * this._force) * (this.grasp ? WANE.whole : 1));
    this.hits++;
    this.stagger = 1;
    this._spill(10);
  }
  /** 自分の龍が太くなった分だけ、傷が深くなる倍率です。@returns {number} */
  get _force() {
    return this.game.d.bulk / GROW.bulk[0];
  }
  /** 技で傷を負います。決まった速さより早くは、減りません。@param {number} dmg 傷の量 */
  wound(dmg) {
    if (this.t < CALM) return;
    const q = Math.min(Math.max(0, dmg) * this._force, this.soak);
    this.soak -= q;
    this._lose(q);
  }
  /** 体力を減らします。倒れる手前で止まり、そこで追いつめられます。@param {number} q 減る量 */
  _lose(q) {
    if (this.ripe || this.dead) return;
    const was = Math.floor(this.along * 8);
    this.hp = Math.max(this.max * WANE.floor, this.hp - q);
    if (Math.floor(this.along * 8) > was) this.game.emit('slim', { x: this.x, z: this.z, k: 1 - this.along });
    if (this.along < 1) return;
    this.ripe = true;
    this.trail = 0;
    this.awakeT = 0;
    this.game.emit('ripe', { x: this.x, z: this.z, whole: true });
  }
  /** 決着した場所を、最後に喰い終える世界の中心にします。 */
  _leave() {
    let x = 0,
      z = 0;
    for (let i = 0; i < RIVAL_N; i++) {
      x += this.pts[i * 2] / RIVAL_N;
      z += this.pts[i * 2 + 1] / RIVAL_N;
    }
    this.hub = { x, z, r: LEFT * this.game.d.g };
  }
  /** 体の、自分の龍に近い所から、欠片を散らします。@param {number} n 数 */
  _spill(n) {
    const d = this.game.d,
      P = this.pts;
    let best = 0,
      q = 1e9;
    for (let i = 0; i < RIVAL_N; i += 3) {
      const w = Math.hypot(P[i * 2] - d.x, P[i * 2 + 1] - d.z);
      if (w >= q) continue;
      q = w;
      best = i;
    }
    // 遠くにいるときは、自分の龍の近くまで飛んできます
    const k = clamp(1 - (14 * d.g) / (q || 1), 0, 1) * 0.8,
      x = lerp(P[best * 2], d.x, k),
      z = lerp(P[best * 2 + 1], d.z, k);
    this.feed.scatter(x, z, 3 * d.g, n, { x: this.hub.x, z: this.hub.z, r: this.hub.r * 0.94 }, 5);
  }
  /** 次の界の龍の技へ移ります。いま場に出ている技は、すべて消えます。@param {number} at 番号 */
  _next(at) {
    const g = this.game,
      q = ORDER[at] || LAST_ACT;
    this.at = at;
    this.queue = [];
    g.arts.clear();
    g.rings = [];
    this.n = 0;
    this.castT = 1.1;
    this.tint = q.rgb;
    this.def = { ...this.def, kit: [q.how] };
    // 喰った星は、技が変わるたびに、離れた所から戻ります
    g.restock();
    // 1つおきに、時を止め、別の場所へ移ってから始めます
    if (at % 2 && !this.ripe && this._poise()) this.castT = LEAP.warn + 9;
    g.emit('act', { i: at, act: q, of: ORDER.length });
  }
  /** 技を進めます。戦いが7分の1進むたびに、次の界の龍の技に変わります。@param {number} dt 秒 @returns {null} */
  _arts(dt) {
    this._drain(dt);
    if (this.t < CALM) return null;
    const at = Math.min(ORDER.length, Math.floor(this.along * (ORDER.length + 1)));
    if (at !== this.at && !this.leap && !this.tame) {
      this._next(at);
      // 長い戦いなので、技が2つ変わるたびに、鱗が1枚戻ります
      if (at && at % 2 === 0) this.game._mend();
    }
    if (this.tired || this.stagger > 0 || (this.castT -= dt) > 0) return null;
    this._cast(this.act);
    // 技の跡から、欠片が散ります
    for (const t of SPILL) this.later(t, () => this._spill(9));
    // 全身を囲む間は、体が技で隠れないように、間をあけます
    this.castT = (EVERY * (this.ripe ? 1.8 : 1)) / this.game.hard.pace;
    this.n++;
    return null;
  }
}
