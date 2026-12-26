import { Null } from './DragonTraits.js';

/**
 * 倒れる一撃から生き残る力の値です。
 * hold は、時が止まって覚醒してから世界が消えるまでの秒数、awake は、そのあとも覚醒が続く秒数、guard は、そのあと当たらない秒数です。
 * r は消える範囲の半径で、画面に映る世界をすべて覆います。fill は、消した物のうち、喰った量に数える上限(世界が満ちる量に対する割合)です。
 * 一度に消える物が多いため、すべてを数えると、世界がすぐに満ち、体も一気に育ってしまいます。bite は、番人と龍に与える傷(体力に対する割合)、daze は、主がひるむ秒数です。
 */
export const STAND = { hold: 1.3, awake: 6, guard: 3, r: 84, fill: 0.08, bite: 0.35, daze: 2.4 };
/** 消える範囲を表す多角形の、点の数です。 */
const SIDES = 64;
/** 主に必ず残す体力です。ここから先は、輪で囲んで仕留めます。 */
const LEFT = 0.05;

/**
 * 鱗がないときに受けた、倒れる一撃から生き残る力です。パッシブスキル「無限」だけが持ちます。
 * 時が止まって覚醒し、時が動く瞬間に、画面いっぱいの敵を、世界ごと消します。
 * 1つの旅で1度だけです。旅から龍戦へ続いても、回数は戻りません。
 */
export class LastStand {
  /** もう使ったかどうかです。 */
  used = false;
  /** 時が動き出したあとに、覚醒が続く残りの秒数です。 */
  t = 0;
  /** 直前に消した物のうち、喰った量に数えた分です。 */
  gained = 0;
  /** 世界ごと消している最中かどうかです。この間に消えた物は、喰った量にそのまま数えません。 */
  wiping = false;
  /** 時が動く瞬間の、精算の最中かどうかです。この間は、止まっている間に閉じた輪でも、主にとどめを刺せません。 */
  sparing = false;
  /** @param {import('./Game.js').Game} game ゲーム */
  constructor(game) {
    this.game = game;
  }
  /** 倒れる一撃を受けたときに呼ばれます。まだ使っていなければ、時を止めて覚醒します。@param {string} by 原因 @returns {boolean} 生き残ったら真 */
  take(by) {
    const G = this.game,
      { x, z } = G.d;
    if (this.used || !G.trait.defies) return false;
    this.used = true;
    G.halt = { t: 0, dur: STAND.hold, loops: [], stand: true };
    G.rouse(true);
    G.d.inv = Math.max(G.d.inv, STAND.hold);
    G.bump = null;
    G.emit('defy', { by, x, z });
    G.emit('halt', { x, z, dur: STAND.hold });
    return true;
  }
  /** 時が動く瞬間に、まわりの物・敵・技を、世界ごと消します。覚醒は、しばらく続きます。 */
  burst() {
    const G = this.game,
      { x, z, g } = G.d,
      r = STAND.r * g,
      poly = [];
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * 6.2832;
      poly.push(x + Math.cos(a) * r, z + Math.sin(a) * r);
    }
    this.wiping = true;
    const was = G.eatenMass;
    G.devour(poly, 1, Infinity, 'stand');
    this.wiping = false;
    // 消えた物の分だけ、満ちるのに要る量に届かなくならないようにします
    const left = G.objs.reduce((s, o) => s + (o.st || o.wild ? 0 : o.mass), 0);
    G.goal = Math.min(G.goal, was + left * 0.7);
    G._fill(this.gained);
    G.arts.clear();
    for (const B of G.lords) if (!B.dead && Math.hypot(B.x - x, B.z - z) < r) this._smite(B);
    G.zones = [];
    G.rings = [];
    G.beams = [];
    G.sweep((a, b) => Math.hypot(a - x, b - z) < r);
    G.arts.add(new Null(G, true, 1, { x, z, r }));
    G.d.inv = Math.max(G.d.inv, STAND.guard);
    this.t = STAND.awake;
  }
  /** 消した物の量から、喰った量に数える分を決めます。@param {number} mass 消した量 @returns {number} */
  share(mass) {
    return (this.gained = Math.min(mass, this.game.goal * STAND.fill));
  }
  /** 主に傷を与えます。番人も、どの龍も、深い傷を負ってひるみますが、倒れません。@param {import('./Boss.js').Boss} B 主 */
  _smite(B) {
    if (B.nodes || B.feed) B.wound(B.max * STAND.bite);
    else B.hit(Math.max(0, Math.min(B.max * STAND.bite, B.hp - LEFT)));
    B.stagger = Math.max(B.stagger, STAND.daze);
  }
  /** 覚醒の残り時間を進めます。@param {number} dt 秒 */
  step(dt) {
    if (this.t <= 0) return;
    this.t -= dt;
    if (this.t <= 0) this.game.rouse(false);
  }
  /** 世界が変わるときなどに、覚醒を終えます。使ったかどうかは、そのまま残ります。 */
  end() {
    this.t = 0;
  }
}
