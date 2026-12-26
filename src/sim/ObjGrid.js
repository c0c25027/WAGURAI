/** 索引の1マスの大きさです。 */
const CELL = 14;

/**
 * 世界の物を、場所で引ける索引です。世界が広く、物が多くても、近くの物だけを調べられます。
 * 物は動かないため、世界を読み込むときに1度だけ作ります。喰われたか(st)は、引く側で確かめます。
 */
export class ObjGrid {
  /** @param {Array<object>} objs 物の一覧 @param {number} A 世界の半径 */
  constructor(objs, A) {
    this.A = A;
    this.n = Math.ceil((2 * A) / CELL) + 1;
    /** いちばん大きな物の半径です。物の大きさも含めて調べるときの、余白に使います。 */
    this.pad = 0;
    this.cells = Array.from({ length: this.n * this.n }, () => []);
    for (const o of objs) {
      this.cells[this._at(o.z) * this.n + this._at(o.x)].push(o);
      this.pad = Math.max(this.pad, o.r);
    }
  }
  /** 位置が入るマスです。@param {number} v 位置 @returns {number} */
  _at(v) {
    return Math.max(0, Math.min(this.n - 1, Math.floor((v + this.A) / CELL)));
  }
  /** 四角い範囲にかかるマスの物を、まだ喰われていないものだけ渡します。@param {number} x0 左 @param {number} z0 上 @param {number} x1 右 @param {number} z1 下 @param {(o:object)=>void} fn 受け取る関数 */
  box(x0, z0, x1, z1, fn) {
    const a = this._at(x0),
      b = this._at(x1);
    for (let j = this._at(z0), e = this._at(z1); j <= e; j++)
      for (let i = a; i <= b; i++) for (const o of this.cells[j * this.n + i]) if (!o.st) fn(o);
  }
  /** 円の中に真ん中がある物を渡します。@param {number} x 中心X @param {number} z 中心Z @param {number} r 半径 @param {(o:object)=>void} fn 受け取る関数 */
  disc(x, z, r, fn) {
    this.box(x - r, z - r, x + r, z + r, (o) => (o.x - x) ** 2 + (o.z - z) ** 2 < r * r && fn(o));
  }
}
