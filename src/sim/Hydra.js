import { Rival } from './Rival.js';
import { STAGES } from './stages.js';
import { MINNOW } from './Melee.js';
import { FORMS, lookOf } from './upgrades.js';
import { Head } from './HydraHead.js';
import { ACTS } from './TrueArts.js';
import { clamp, inPoly } from './math.js';

/**
 * 裏ボスの夢幻大蛇です。喰われた12体の龍が、1つの体の、12の頭になって目を開きます。
 * 名前と、挑むための条件は、題名の画面に、はじめから出します。
 */
export const HYDRA = { ...STAGES[6].dragon, name: '夢幻大蛇', sub: '喰われた 十二の龍の夢', truth: true, arts: [], art: null, hp: 1 };
/** 頭ごとの、固有の技の鍵です(DRAGON_ARTS)。倒すと、自分の技として継ぎます。 */
export const GIFTS = {
  gold: 'hoe',
  jade: 'kaze',
  white: 'kori',
  crimson: 'ago',
  void: 'kage',
  d_hyakuto: 'okuribi',
  d_uminari: 'oshio',
  d_hoshikuzu: 'seiza',
  d_tekki: 'ikazuchi',
  d_guren: 'koen',
  d_tokoyami: 'shoku',
  d_void: 'mu',
};
/** 挑むときの鱗の数です。旅の終わりに何枚残っていても、この数から始めます。 */
export const LIVES = 5;
/**
 * 頭の並び方です(大きさ1あたり)。自分の龍の奥(画面の上側)に、2列の扇形で並びます。手前の列と奥の列は、半分ずつずらします。row は列の遠さ、step は隣との角度です。
 * follow は、体が自分の龍を追いはじめる距離、slow と fast は、その速さです。stay は、頭のそばで戦っている間、体が動かなくなる距離です。
 */
const NEST = { row: [84, 128], step: [0.37, 0.29], follow: 26, far: 92, slow: 13, fast: 27, stay: 46, edge: 0.7 };
/** 攻め方です。most は同時に攻める頭の数の上限、calm は始まってから攻めない秒数、gap は次の攻めまでの秒数(頭が12のときと、最後の1つのとき)、patience は、手の空いた頭を待つ秒数です。 */
const RAID = { most: 3, calm: 4.2, gap: [3.6, 2.15], patience: 4, cover: 7.5, near: 42 };
/**
 * 攻め方の順番です。はじめに1つずつ見せてから、組み合わせます。
 * slam は1つの頭の叩きつけ、cast は1つの頭の大技、pincer は左右からの挟み撃ち、fence は2つの首で道を塞いでからの大技、cage は3つの首で囲む檻です。
 */
const PLANS = ['slam', 'cast', 'slam', 'pincer', 'cast', 'fence', 'slam', 'cage', 'cast', 'pincer', 'fence', 'cast', 'cage'];
/** 攻め方ごとの、使う頭の数です。 */
const NEED = { slam: 1, cast: 1, pincer: 3, fence: 3, cage: 3 };
/** 小龍です。most は場にいる数の上限、every は次が現れるまでの秒数、pts は喰ったときの得点、heal は、喰ったときに戻る体の長さの割合です。 */
const BROOD = { most: 6, every: 5, first: 9, pts: 1, score: 400, heal: 0.2 };
/** 小龍などの攻撃で縮むときの割合と、下限です。mend は、1秒ごとに戻る割合、guard は、縮んだあとに当たらない秒数です。 */
const SHRUNK = { by: 0.82, least: 0.5, mend: 0.004, guard: 1.3 };
/** 12の頭をすべて倒したときに届く長さです(単位は兆光年)。1無量大数光年で、いちばん大きな数の位です。 */
export const SPAN = 1e56;
/** 伸びる桁のうち、喰った物で伸びる割合です。残りは、首に負わせた傷で伸びます。rate は、喰った物の分が増える速さです。 */
const FEED = { part: 0.08, rate: 0.16 };
/** 頭を1つ倒したときの得点です。 */
const PRIZE = 9000;

/** 夢幻大蛇に従う小龍です。技はなく、頭を囲むだけで倒せます。噛まれたり、囲まれたりすると、体が縮みます。 */
class Minion extends Rival {
  /** 技も輪も、味方には効きません。 */
  coiled() {}
  /** 輪の数の決まりはありません。@returns {number} */
  get blows() {
    return 0;
  }
  /** 自分の体で閉じた輪に入れば、必ず倒れます。@param {number} _dmg 傷の量 @param {boolean} [main] 自分の体で閉じた輪なら真 */
  hit(_dmg, main = true) {
    this.dead ||= main;
  }
  /** 舞台の端は、黒い虚無です。端の龍を避ける動きは要りません。 */
  _ward() {}
  /** @returns {number} いつも0 */
  _flee() {
    return 0;
  }
  /** 息切れはしません。 */
  _breath() {}
  /** 技はありません。@returns {null} */
  _arts() {
    return null;
  }
  /** 泳ぐ向きを決めます。舞台の縁では、中へ戻ります。@param {number} to 龍への向き @param {number} dist 龍までの距離 @returns {number} 向き */
  _lead(to, dist) {
    const p = this.serpent,
      H = this.game.boss.hub;
    return Math.hypot(p.x, p.z) > H.r * 0.93 ? Math.atan2(-p.z, -p.x) : super._lead(to, dist);
  }
}

/**
 * 夢幻大蛇です。12の頭は1つの体から生えていて、味方どうしで協力して攻めます。頭どうし、頭と小龍の攻撃は、互いに効きません。
 * このクラスは、体の動き・攻める順番・小龍・決着を受け持ちます。頭1つずつの動きと傷は、Head が受け持ちます。
 * 首は、根元(地面を貫く所)に輪をかけると傷つき、細くなります。弱った首を、体で丸ごと囲むと倒れます。12の頭をすべて倒すと、決着します。
 */
export class Hydra {
  /** @param {import('./Game.js').Game} game ゲーム本体 @param {object} def 定義 */
  constructor(game, def) {
    this.game = game;
    this.def = def;
    this.t = 0;
    this.dead = false;
    this.serpent = null;
    this.stagger = 0;
    this.pullF = 0;
    this.dir = Math.PI / 2;
    this.vx = this.vz = 0;
    /** 舞台の中心と半径です。外は、触れても傷つかない、黒い虚無です。 */
    this.hub = { x: 0, z: 0, r: game.stage.arena };
    /** 体の中心です。頭は、この奥に並びます。 */
    this.core = { x: game.d.x, z: game.d.z };
    /** @type {Head[]} 倒れて沈んでいく途中の頭も含みます。 */
    this.heads = ACTS.map((act, i) => new Head(this, act, this._defOf(act, def), i));
    this.max = this.heads.reduce((s, h) => s + h.max, 0);
    /** @type {Minion[]} */
    this.brood = [];
    this.broodT = BROOD.first;
    /** 次に攻めるまでの秒数と、攻め方の番号、手の空いた頭を待っている秒数です。 */
    this.wait = RAID.calm;
    this.at = 0;
    this.held = 0;
    /** 大技を出す頭の、次の順番です。 */
    this.turn = 0;
    /** 弱った頭を、次にかばえるようになるまでの秒数です。 */
    this.coverT = 0;
    game.d.grown = 1;
    /** 戦いを始めたときの、自分の龍の長さです。 */
    this.born = game.realLength;
    game.span = 1;
    this._aim();
    for (const h of this.heads) h.settle();
  }
  /** 頭1つの定義です。色は、その龍の2つ目のアナザーカラーです。@param {object} act 技 @param {object} def 夢幻大蛇の定義 @returns {object} */
  _defOf(act, def) {
    const form = FORMS.find((f) => f.id === act.id);
    return { ...def, name: `${form.name}の頭`, head: true, lord: true, wide: 3, hp: Head.hp, look: lookOf(form, this.game.wardrobe.pick(form, 2)) };
  }
  /** まだ倒れていない頭です。@returns {Head[]} */
  get alive() {
    return this.heads.filter((h) => !h.dead);
  }
  /** 相手にする龍の一覧です。頭と、小龍です。@returns {object[]} */
  get pack() {
    return [...this.alive, ...this.brood];
  }
  /** 残りの体力です。@returns {number} */
  get hp() {
    return this.heads.reduce((s, h) => s + Math.max(0, h.hp), 0);
  }
  /** 囲むべき相手です。@returns {object} */
  aim() {
    return this.game.nearLord(1e9) || this;
  }
  /** その攻撃で、鱗が割れるかどうかです。頭の攻撃は鱗を割り、小龍の攻撃は、体を縮めるだけです。@param {object|null} src いま動いている龍。場に残った頭の技では null です @returns {boolean} */
  lethal(src) {
    return !(src instanceof Minion);
  }
  /** 小龍の攻撃で、自分の龍の体を縮めます。 */
  scar() {
    const { d } = this.game;
    d.grown = Math.max(SHRUNK.least, d.grown * SHRUNK.by);
    d.inv = Math.max(d.inv, SHRUNK.guard);
    this.game.emit('shrunk', { x: d.x, z: d.z, k: d.grown });
  }
  /** 1ステップ動かします。@param {number} dt 秒 */
  update(dt) {
    const g = this.game;
    this.t += dt;
    this._follow(dt);
    this._seat();
    for (const h of this.heads) {
      g.actor = h;
      h.update(dt);
    }
    g.actor = null;
    this.heads = this.heads.filter((h) => !h.gone);
    this._raid(dt);
    this._brood(dt);
    this.fend(dt);
    this._hold();
    g.d.grown = Math.min(1, g.d.grown + SHRUNK.mend * dt);
    this._aim();
    this._stretch();
    if (!this.alive.length) this.dead = true;
  }
  /**
   * 自分の龍の長さを伸ばします。1兆光年から始まり、首に傷を負わせるほど桁が上がり、最後の頭を倒した瞬間に、1無量大数光年に届きます。喰った物の分も、少し伸びます。
   * 変わるのは数だけです。体の見た目の大きさは、囲む輪の大きさが変わって狙いが狂わないように、そのままにします。
   */
  _stretch() {
    const g = this.game,
      hurt = 1 - this.hp / this.max,
      ate = 1 - Math.pow(Math.max(1, g.realLength / this.born), -FEED.rate);
    g.span = this.alive.length ? Math.max(g.span, Math.pow(SPAN, (1 - FEED.part) * hurt + FEED.part * ate)) : SPAN;
  }
  /** 時が止まっている間の1ステップです。首は固いままです。@param {number} dt 秒 */
  halted(dt) {
    this.fend(dt);
    this._hold();
  }
  /** 首に頭が入りこまないように、押し出します。@param {number} dt 秒 */
  fend(dt) {
    for (const h of this.heads) h.fend(dt);
  }
  /** 自分の龍を、黒い虚無の手前に留めます。縁に沿って滑り、傷つきません。 */
  _hold() {
    const g = this.game,
      R = this.hub.r - g.headR * g.d.g;
    for (const p of [g.d.path, ...this.brood.map((b) => b.serpent)]) {
      const q = Math.hypot(p.x, p.z);
      if (q <= R) continue;
      p.x *= R / q;
      p.z *= R / q;
    }
  }
  /** 体の中心を、自分の龍へ近づけます。頭のそばで戦っている間は、逃げずに留まります。@param {number} dt 秒 */
  _follow(dt) {
    const g = this.game,
      s = g.d.g,
      c = this.core,
      x = g.d.x - c.x,
      z = g.d.z - c.z,
      q = Math.hypot(x, z);
    if (q > NEST.follow * s && (q > NEST.far * s * 1.3 || !this.alive.some((h) => h.reach(g.d) < NEST.stay * s))) {
      const v = Math.min(q, (q > NEST.far * s ? NEST.fast : NEST.slow) * s * dt);
      c.x += (x / q) * v;
      c.z += (z / q) * v;
    }
    const k = Math.min(1, (this.hub.r * NEST.edge) / (Math.hypot(c.x, c.z) || 1));
    c.x *= k;
    c.z *= k;
  }
  /** 残っている頭の、待つ場所を決めます。数が減ると、真ん中へ寄ります。 */
  _seat() {
    const all = this.alive,
      n = all.length,
      s = this.game.d.g,
      // 首が太いほど、間をあけます
      w = s * Math.max(1, all.reduce((m, h) => Math.max(m, h.big), 0) / (12 * s)),
      back = n > 6 ? Math.ceil(n / 2) + (n % 2 ? 0 : 1) : 0,
      size = [n - back, back],
      k = [0, 0];
    all.forEach((h, i) => {
      const row = back && i % 2 && k[1] < back ? 1 : k[0] < size[0] ? 0 : 1,
        a = -Math.PI / 2 + (k[row]++ - (size[row] - 1) / 2) * NEST.step[row];
      h.row = row;
      h.seat.x = this.core.x + Math.cos(a) * NEST.row[row] * w;
      h.seat.z = this.core.z + Math.sin(a) * NEST.row[row] * w;
    });
  }
  /** 攻める頭と攻め方を決めます。同時に攻めるのは3つまでで、大技は、同時に1つだけです。@param {number} dt 秒 */
  _raid(dt) {
    const g = this.game,
      all = this.alive,
      busy = all.filter((h) => h.busy).length,
      strong = all.filter((h) => !h.ripe),
      // 弱った頭は、もう攻めません。すべての頭が弱ったときだけ、最後まで抗います
      free = (strong.length ? strong : all).filter((h) => h.ready);
    this.wait -= dt;
    this.coverT -= dt;
    if (this._cover(free, busy)) return;
    if (this.wait > 0 || !free.length) return;
    const plan = PLANS[this.at % PLANS.length],
      need = Math.min(NEED[plan], strong.length || all.length);
    if (busy + need > RAID.most || free.length < need || (plan !== 'slam' && plan !== 'pincer' && this._crowded)) {
      // 組み合わせの攻めを待つ間が長いときは、叩きつけをはさみ、次の攻め方へ移ります
      if ((this.held += dt) < RAID.patience || busy >= RAID.most) return;
      this.at++;
      return this._go('slam', free);
    }
    this.at++;
    this._go(plan, free);
    g.emit('raid', { plan });
  }
  /** 大技が、まだ場に残っているかどうかです。@returns {boolean} */
  get _crowded() {
    return this.alive.some((h) => h.queue.length) || this.game.arts.list.some((a) => !a.own && a.kind !== 'okuribi' && a.kind !== 'kori');
  }
  /** 攻め方を1つ始めます。@param {string} plan 攻め方 @param {Head[]} free 手の空いた頭 */
  _go(plan, free) {
    this.held = 0;
    // 頭が減るほど、間を置かずに攻めます
    this.wait = (RAID.gap[1] + ((RAID.gap[0] - RAID.gap[1]) * (this.alive.length - 1)) / 11) / this.game.hard.pace;
    this[`_${plan}`](free);
  }
  /** 弱った頭のそばに自分の龍が来たら、別の頭がかばって叩きつけます。@param {Head[]} free 手の空いた頭 @param {number} busy 攻めている頭の数 @returns {boolean} かばったかどうか */
  _cover(free, busy) {
    const { d } = this.game;
    if (this.coverT > 0 || busy >= RAID.most || !free.length || !this.alive.some((h) => h.ripe && h.reach(d) < RAID.near * d.g)) return false;
    this.coverT = RAID.cover / this.game.hard.pace;
    this._slam(free);
    return true;
  }
  /** 叩きつける1つを、近い方から選びます。@param {Head[]} free 手の空いた頭 */
  _slam(free) {
    this._near(free)[0].slam();
  }
  /** 自分の龍に近い順に並べます。@param {Head[]} l 頭の一覧 @returns {Head[]} */
  _near(l) {
    const d = this.game.d;
    return [...l].sort((a, b) => a.reach(d) - b.reach(d));
  }
  /** 大技を、12体の順に出します。@param {Head[]} free 手の空いた頭 */
  _cast(free) {
    const order = (h) => (h.i - this.turn + 12) % 12,
      h = free.reduce((b, q) => (order(q) < order(b) ? q : b));
    this.turn = (h.i + 1) % 12;
    h.cast();
  }
  /** 挟み撃ち: 左右の2つの頭が続けて叩きつけ、少し遅れて、真ん中の頭が行く手を塞ぎます。@param {Head[]} free 手の空いた頭 */
  _pincer(free) {
    const l = this._near(free)
      .slice(0, 3)
      .sort((a, b) => a.root.x - b.root.x);
    l.forEach((h, i) => {
      const mid = l.length === 3 && i === 1;
      h.slam({ side: mid ? 0 : i ? 1 : -1, delay: mid ? 1.5 : i ? 0.5 : 0 });
    });
  }
  /** 柵: 2つの首が左右に寝て道を塞ぎ、残りの頭が、その間へ大技を放ちます。@param {Head[]} free 手の空いた頭 */
  _fence(free) {
    const l = this._near(free),
      two = l.slice(0, Math.min(2, l.length - 1)).sort((a, b) => a.root.x - b.root.x);
    two.forEach((h, i) => h.lay(i ? 1 : -1));
    this._cast(l.filter((h) => !two.includes(h)));
  }
  /** 檻: 3つの首が、自分の龍のまわりに三角に立ち、内側を喰います。首の下は、くぐって抜けられます。@param {Head[]} free 手の空いた頭 */
  _cage(free) {
    const l = this._near(free).slice(0, 3);
    if (l.length < 3) return this._slam(free);
    const { d, rng, arts } = this.game,
      p = arts.ahead(0.5),
      a = rng.range(0, 6.283),
      R = Math.max(36 * d.g, 2.9 * l[0].big),
      at = l.map((_, i) => this._keep(p.x + Math.cos(a + i * 2.0944) * R, p.z + Math.sin(a + i * 2.0944) * R)),
      poly = at.flatMap((q) => [q.x, q.z]);
    l.forEach((h, i) => h.arch(at[i], at[(i + 1) % 3], i ? null : poly));
  }
  /** 舞台の外へ出る場所を、中へ寄せます。@param {number} x 横 @param {number} z 奥 @returns {{x:number,z:number}} */
  _keep(x, z) {
    const k = Math.min(1, (this.hub.r - 16 * this.game.d.g) / (Math.hypot(x, z) || 1));
    return { x: x * k, z: z * k };
  }
  /** 小龍を動かし、減ったら足します。喰った小龍の分だけ、縮んだ体が戻ります。@param {number} dt 秒 */
  _brood(dt) {
    const g = this.game,
      d = g.d;
    for (const b of this.brood) {
      g.actor = b;
      b.update(dt);
      if (!b.dead) continue;
      d.grown = Math.min(1, d.grown + BROOD.heal);
      g.score += BROOD.score;
      g.kills++;
      g.emit('felled', { def: b.def, B: b, x: b.x, z: b.z, small: true, pts: BROOD.pts });
    }
    g.actor = null;
    this.brood = this.brood.filter((b) => !b.dead);
    if ((this.broodT -= dt) > 0 || this.brood.length >= BROOD.most) return;
    this.broodT = BROOD.every;
    const a = g.rng.range(0, 6.283),
      p = this._keep(d.x + Math.cos(a) * 85 * d.g, d.z + Math.sin(a) * 85 * d.g);
    this.brood.push(new Minion(g, { ...MINNOW, look: g.rng.pick(MINNOW.looks), chase: 1e9, shrink: { len: 1, girth: 1 } }, p.x, p.z));
  }
  /** 頭が倒れたときに、Head から呼ばれます。技を継ぎ、残った頭を立て直します。@param {Head} h 倒れた頭 */
  felled(h) {
    const g = this.game,
      k = GIFTS[h.act.id],
      left = this.alive.length;
    g.score += PRIZE;
    g.slain++;
    g.emit('behead', { x: h.x, z: h.z, B: h, act: h.act, left, i: 12 - left });
    if (!left) return;
    g.emit('learn', { id: k, lv: g.arts.inherit(k), x: h.x, z: h.z });
    // 倒した直後は、立て直せるように、少し間をあけます
    this.wait = Math.max(this.wait, 2.25);
    this.coverT = Math.max(this.coverT, 2.25);
    if ((left === 8 || left === 4) && g.scales < LIVES) g._mend();
  }
  /** 自分の龍の近くの頭を、狙う相手の場所にします。 */
  _aim() {
    const h = this.game.d && this._near(this.alive)[0];
    if (!h) return;
    this.x = h.x;
    this.z = h.z;
    this.r = h.r;
  }
  /** 頭が落ちて傷つく範囲の、予告の円に対する割合です。@returns {number} */
  get bite() {
    return Head.bite;
  }
  /** もうすぐ頭が落ちる場所です。@returns {object[]} */
  get strikes() {
    return this.alive.flatMap((h) => h.strikes);
  }
  /** すぐに決着させます(確認用の版で使います)。 */
  finish() {
    for (const h of this.alive) h.fall();
    this.dead = true;
  }
  /** 閉じかけている檻です。@returns {{poly:number[],near:number}|null} */
  get threat() {
    return this.alive.find((h) => h.threat)?.threat || null;
  }
  /** その場所が、檻の中かどうかです。@param {number} x 横 @param {number} z 奥 @returns {boolean} */
  caged(x, z) {
    return !!this.threat && inPoly(x, z, this.threat.poly);
  }
  /** 倒した割合です。@returns {number} 0〜1 */
  get along() {
    return clamp(1 - this.hp / this.max, 0, 1);
  }
}
