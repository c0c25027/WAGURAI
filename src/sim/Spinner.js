import { DRAGON_ARTS } from './DragonArts.js';
import { angDiff, damp } from './math.js';

/** 頭が、体で輪を描いて1周したかを見張り、1周したら、空裂きを出すクラスです。 */
export class Spinner {
  /** @param {import('./Game.js').Game} game ゲーム @param {import('./Rival.js').Rival} [by] 見張る敵の龍。省くと、自分の龍を見張ります */
  constructor(game, by) {
    this.game = game;
    this.by = by;
    this.own = !by;
    /** 次に出せるまでの秒数です。 */
    this.wait = 1;
    this.reset();
  }
  /** 回った角度を、数えなおします。 */
  reset() {
    this.turn = 0;
    this.dir = null;
    this.tick = 0;
    /** 回っている間に通った場所です。 */
    this.path = [];
  }
  /**
   * 1ステップ進めます。左右に蛇行しても打ち消し合うため、同じ向きに回りつづけたときだけ、1周になります。
   * @param {{x:number,z:number,dir:number}} p 頭 @param {number} dt 秒
   */
  step(p, dt) {
    this.wait -= dt;
    // 大きくゆっくり回ったときは、輪を描いたとは見なしません
    this.turn = damp(this.turn, 0, 0.12, dt) + (this.dir === null ? 0 : angDiff(this.dir, p.dir));
    this.dir = p.dir;
    if (Math.abs(this.turn) < 0.35) this.path.length = 0;
    if ((this.tick -= dt) <= 0) {
      this.tick = 0.08;
      this.path.push(p.x, p.z);
    }
    if (Math.abs(this.turn) < 6.2 || this.wait > 0) return;
    this._open();
  }
  /** 描いた輪の中心に、裂け目を開きます。 */
  _open() {
    const { game: G, path: P, own } = this,
      n = P.length / 2;
    let x = 0,
      z = 0,
      r = 0;
    for (let i = 0; i < n; i++) {
      x += P[i * 2] / n;
      z += P[i * 2 + 1] / n;
    }
    for (let i = 0; i < n; i++) r += Math.hypot(P[i * 2] - x, P[i * 2 + 1] - z) / n;
    if (own) G.arts.tear('saki', x, z, r);
    else G.arts.foe('saki', this.by, { x, z, r });
    this.reset();
    this.wait = own ? DRAGON_ARTS.saki.every : DRAGON_ARTS.saki.foe / G.hard.pace;
  }
}
