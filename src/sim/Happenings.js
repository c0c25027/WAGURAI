/** はじめの出来事までと、次の出来事までの間です(秒)。 */
const FIRST = 8;
const GAP = [9, 15];
/** 行列の、体の数・間隔・残る時間です。 */
const PARADE = { n: 9, gap: 3.5, life: 24 };
/** 行列のうち、これだけの割合を一度に囲むと、褒美がもらえます。 */
const WHOLE = 0.6;
/** ごちそうの輪の、残る時間と、輪の中の物から得る量の倍率です。 */
const TREAT = { life: 17, gain: 3 };
/** この満ち具合を超えたら、番人や龍の登場と重ならないように、新しい出来事を起こしません。 */
const LATE = 0.94;
/** 世界ごとの、行列の名前です。 */
const NAMES = ['狐の嫁入り', '夜行の灯', '海を渡る灯', '迷子の星', '火の粉の列', '星の渡り', '夢の行列'];

/**
 * 喰い進めている間に、ときどき起きる小さな出来事です。同時に起きるのは1つだけです。
 * - 行列(parade): 触れても傷つかない灯の列が、近くを横切ります。半分より多くを一度に囲むと、割れた鱗が1枚戻ります。割れていなければ、力を1つ選べます。
 * - ごちそう(treat): 光の輪が現れ、少しずつ縮みます。消える前に囲むと、輪の中の物から3倍を得ます。遠いほど大きく、得です。
 * どちらも「囲む」だけで決まり、新しい操作や、覚える規則はありません。
 */
export class Happenings {
  /** @param {import('./Game.js').Game} game ゲーム本体 */
  constructor(game) {
    this.game = game;
    /** 起きている出来事です。ないときは null です。 */
    this.now = null;
    this.wait = FIRST;
    this.n = 0;
    /** 今回の旅で、うまく囲めた数です。 */
    this.won = 0;
  }
  /** 世界が変わるときに、出来事を片づけます。 */
  clear() {
    this.now = null;
    this.wait = FIRST;
  }
  /** 行き先として示す場所です。@returns {{x:number,z:number}|null} */
  get at() {
    const E = this.now;
    if (!E) return null;
    if (E.kind === 'treat') return E;
    const m = E.list[E.list.length >> 1];
    return m ? { x: m.x, z: m.z } : null;
  }
  /** いま新しい出来事を起こしてよいかどうかです。@returns {boolean} */
  get _calm() {
    const g = this.game;
    return g.phase === 'feast' && !g.melee && !g.boss && g.tutorial >= 3 && g.gauge < LATE;
  }
  /** 1ステップ進めます。@param {number} dt 秒 */
  step(dt) {
    const E = this.now;
    if (!E) {
      if (this._calm && (this.wait -= dt) <= 0) this._begin();
      return;
    }
    E.t += dt;
    if (E.kind === 'parade') E.list = E.list.filter((e) => e.hp > 0 && this.game.foes.list.includes(e));
    // 番人や龍が現れたら、戦いの邪魔にならないように、終わらせます
    if (E.t >= E.life || this.game.boss || this.game.phase !== 'feast' || (E.kind === 'parade' && !E.list.length)) this._end(false);
  }
  /** 出来事を始めます。行列とごちそうを、交互に起こします。 */
  _begin() {
    const g = this.game,
      kind = this.n++ % 2 ? 'treat' : 'parade';
    this.now = kind === 'treat' ? this._treat() : this._parade();
    if (!this.now) {
      this.wait = 4;
      return;
    }
    this.emit('begin', { name: this.now.name });
  }
  /** できごとを、表示と音に伝えます。@param {string} step 段階 @param {object} [more] 添える値 */
  emit(step, more = {}) {
    const at = this.at || this.game.d;
    this.game.emit('happen', { step, kind: this.now.kind, x: at.x, z: at.z, r: this.now.r || 0, ...more });
  }
  /** 灯の列を、龍の行く手を横切るように並べます。@returns {object} 出来事 */
  _parade() {
    const g = this.game,
      d = g.d,
      k = d.g,
      side = g.rng.next() < 0.5 ? 1 : -1,
      A = g.stage.arena * 0.86;
    // 行く手の少し先を通る向きに、横から入ります
    let cx = d.x + Math.cos(d.dir) * 26 * k,
      cz = d.z + Math.sin(d.dir) * 26 * k;
    const q = Math.hypot(cx, cz);
    if (q > A * 0.7) {
      cx *= (A * 0.7) / q;
      cz *= (A * 0.7) / q;
    }
    const a = d.dir + (side * Math.PI) / 2 + g.rng.range(-0.35, 0.35),
      x0 = cx - Math.cos(a) * 40 * k,
      z0 = cz - Math.sin(a) * 40 * k,
      list = [];
    for (let i = 0; i < PARADE.n; i++) {
      const e = g.foes.add('lamp', x0 - Math.cos(a) * i * PARADE.gap * k, z0 - Math.sin(a) * i * PARADE.gap * k);
      e.a = a;
      e.head = list[i - 1] || null;
      e.vx = Math.cos(a) * 8 * k;
      e.vz = Math.sin(a) * 8 * k;
      e.life = PARADE.life;
      list.push(e);
    }
    return { kind: 'parade', name: NAMES[g.stageIndex] || NAMES[0], t: 0, life: PARADE.life, list, all: PARADE.n };
  }
  /** 物が多く残っている所に、光の輪を置きます。遠い所ほど、大きな輪にします。@returns {object|null} 出来事。よい場所がないときは null */
  _treat() {
    const g = this.game,
      d = g.d,
      k = d.g,
      A = g.stage.arena;
    let best = null;
    for (let i = 0; i < 60; i++) {
      const o = g.objs[g.rng.int(g.objs.length)],
        q = Math.hypot(o.x - d.x, o.z - d.z) / k;
      if (o.st || q < 24 || q > 62) continue;
      const r = (6.5 + q * 0.07) * k;
      if (Math.hypot(o.x, o.z) > A - r * 1.4) continue;
      let s = 0;
      g.grid.disc(o.x, o.z, r, (p) => (s += p.tier < 3 ? p.mass : p.mass * 0.2));
      if (!best || s > best.s) best = { x: o.x, z: o.z, r, s };
    }
    if (!best || best.s <= 0) return null;
    return { kind: 'treat', name: '今だけ、3倍', t: 0, life: TREAT.life, x: best.x, z: best.z, r: best.r };
  }
  /** ごちそうの輪の、いまの半径です。囲む範囲は変えず、見た目だけが縮みます。@returns {number} */
  get shown() {
    const E = this.now;
    return E.r * (1 - 0.45 * (E.t / E.life));
  }
  /**
   * 自分の体で閉じた輪が、出来事を囲んだかを調べます。
   * @param {(x:number,z:number)=>boolean} inside 輪の内側かを返す関数 @param {number} lamps この輪で喰った灯の数 @param {number} mass この輪で得た量 @returns {number} 余分に得る量
   */
  loop(inside, lamps, mass) {
    const E = this.now;
    if (!E) return 0;
    if (E.kind === 'treat') {
      if (!inside(E.x, E.z)) return 0;
      this._end(true, {});
      return mass * (TREAT.gain - 1);
    }
    if (lamps < E.all * WHOLE) return 0;
    const g = this.game,
      healed = g.scales < g.scaleTop && g._mend();
    if (!healed) g.pending++;
    g.score += 1500;
    this._end(true, { healed, lamps });
    return 0;
  }
  /** 出来事を終えます。@param {boolean} won うまく囲めたか @param {object} [more] 添える値 */
  _end(won, more = {}) {
    const g = this.game,
      E = this.now;
    if (won) this.won++;
    this.emit(won ? 'won' : 'gone', more);
    // 残った灯は、行き先を失って、すぐに消えます
    if (E.kind === 'parade') for (const e of E.list) e.life = Math.min(e.life, 0.01);
    this.now = null;
    this.wait = g.rng.range(...GAP);
  }
}
