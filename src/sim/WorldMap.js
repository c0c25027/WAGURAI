/** 地図の1辺のマスの数です。 */
export const CELLS = 24;
/** 同じ行き先を、最低でも示しつづける秒数です。矢印がふらつくのを防ぎます。 */
const HOLD = 3;

/**
 * いまの世界の、どこにまだ物が残っているかを数えるクラスです。
 * 地図の表示と、「次に行く場所」の矢印が使います。計算だけを受け持ち、画面には触れません。
 */
export class WorldMap {
  /** 何も数えていない状態で始めます。 */
  constructor() {
    this.objs = null;
    /** いま残っている量です。 */
    this.now = new Float32Array(CELLS * CELLS);
    /** 世界の始まりにあった量です。 */
    this.full = new Float32Array(CELLS * CELLS);
    this.max = 1;
    this.target = null;
    this.held = 0;
  }
  /** 位置が入るマスを求めます。@param {number} v 位置 @param {number} A 世界の半径 @returns {number} 0〜CELLS-1 */
  _cell(v, A) {
    return Math.max(0, Math.min(CELLS - 1, Math.floor(((v + A) / (2 * A)) * CELLS)));
  }
  /** マスの真ん中の位置です。@param {number} i マス @param {number} A 世界の半径 @returns {number} */
  at(i, A) {
    return ((i + 0.5) / CELLS) * 2 * A - A;
  }
  /**
   * 残っている物を数え直し、行き先を決めます。
   * @param {import('./Game.js').Game} g ゲーム @param {number} dt 前に数えてからの秒
   */
  update(g, dt) {
    const A = g.stage.arena,
      n = this.now;
    if (this.objs !== g.objs) {
      this.objs = g.objs;
      this.full.fill(0);
      this.target = null;
    }
    n.fill(0);
    for (const o of g.objs) if (!o.st && !o.wild) n[this._cell(o.z, A) * CELLS + this._cell(o.x, A)] += o.mass;
    this.max = 1;
    for (let i = 0; i < n.length; i++) {
      this.full[i] = Math.max(this.full[i], n[i]);
      this.max = Math.max(this.max, this.full[i]);
    }
    this.held -= dt;
    this._aim(g);
  }
  /** マスとそのまわりに残っている量です。@param {number} i 横 @param {number} j 縦 @returns {number} */
  around(i, j) {
    let s = 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(CELLS - 1, j + 1); b++)
      for (let a = Math.max(0, i - 1); a <= Math.min(CELLS - 1, i + 1); a++) s += this.now[b * CELLS + a];
    return s;
  }
  /** 次に行く場所を決めます。番人か龍がいればその場所(龍戦では、近くにいるときだけ)、いなければ、近くて多く残っている場所です。@param {import('./Game.js').Game} g ゲーム */
  _aim(g) {
    const B = g.nearLord(g.melee ? 150 * g.d.g : 1e9),
      A = g.stage.arena;
    if (B && !B.dead) {
      const a = B.aim(g.d);
      this.target = { kind: B.def.head ? 'neck' : B.def.arts ? 'dragon' : 'mid', x: a.x, z: a.z, name: g.melee && (B.def.lord ? 'ボス' : '龍') };
      return;
    }
    if (g.phase !== 'feast' && g.phase !== 'intro') {
      this.target = null;
      return;
    }
    // 出来事が起きている間は、その場所を示します
    const E = g.happen.at;
    if (E) {
      this.target = { kind: 'event', x: E.x, z: E.z, name: g.happen.now.name };
      return;
    }
    const T = this.target;
    if (T?.kind === 'food' && (this.held > 0 || Math.hypot(T.x - g.d.x, T.z - g.d.z) > 14 * g.d.g) && this.around(T.i, T.j) > T.s * 0.45) return;
    let best = null;
    for (let j = 0; j < CELLS; j++)
      for (let i = 0; i < CELLS; i++) {
        if (!this.now[j * CELLS + i]) continue;
        const x = this.at(i, A),
          z = this.at(j, A),
          s = this.around(i, j),
          w = s / (1 + Math.hypot(x - g.d.x, z - g.d.z) / (45 * g.d.g));
        if (!best || w > best.w) best = { kind: 'food', x, z, i, j, s, w };
      }
    this.target = best;
    this.held = HOLD;
  }
}
