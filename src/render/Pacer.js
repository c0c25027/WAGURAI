const LEVELS = ['high', 'mid', 'low'];

/**
 * 60fps を保つために、画質と解像度を決めるクラスです。
 * 重いときは、必要な分を見積もって一度に下げます。上げるときは少しずつ試し、失敗した高さは覚えて、しばらく試しません。
 */
export class Pacer {
  /** @param {{q?:string,dyn?:number}} [from] 前回落ち着いた画質と解像度 */
  constructor(from = {}) {
    this.level = Math.max(0, LEVELS.indexOf(from.q));
    this.dyn = from.dyn >= 0.5 && from.dyn <= 1 ? from.dyn : 1;
    this.t = 0;
    this.sum = 0;
    this.ft = [];
    this.cap = 1;
    this.capUntil = 0;
    this.fails = 0;
    this.downAt = -99;
    this.ms = 0;
    this.slow = 0;
  }
  /** 今の画質の名前です。@returns {string} */
  get q() {
    return LEVELS[this.level];
  }
  /**
   * 1コマの時間を加えます。区切りごとに、画質を変えるかを決めます。
   * @param {number} raw 前のコマからの秒数 @param {boolean} act 画質を変えてよいか @returns {boolean} 区切りに達したら真
   */
  feed(raw, act) {
    this.t += raw;
    this.sum += raw;
    this.ft.push(raw * 1000);
    if (this.ft.length < 75 && !(this.sum > 0.7 && this.ft.length >= 12)) return false;
    const a = this.ft.sort((x, y) => x - y);
    this.ms = a[Math.floor(a.length * 0.6)];
    this.slow = a[Math.floor(a.length * 0.97)];
    this.ft = [];
    this.sum = 0;
    if (act) this._judge();
    return true;
  }
  /** 測った時間から、解像度と画質を上げ下げします。 */
  _judge() {
    if (this.ms > 18.2) {
      this.cap = this.dyn - 0.03;
      this.capUntil = this.t + 40 * 2 ** Math.min(4, this.fails++);
      this.downAt = this.t;
      if (this.dyn <= 0.6 && this.level < 2) {
        this.level++;
        this.dyn = 0.9;
        this.cap = 1;
      } else this.dyn = Math.max(0.5, Math.min(this.dyn - 0.05, this.dyn * Math.sqrt(15.5 / this.ms)));
    } else if (this.ms < 16.95 && this.dyn < 1 && this.t - this.downAt > 5) {
      const n = Math.min(1, this.dyn + 0.05);
      if (n <= this.cap || this.t > this.capUntil) this.dyn = n;
    }
  }
}
