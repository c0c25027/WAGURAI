/** 残しておくコマの数と、1コマの間(秒)です。合わせて約3秒です。 */
const N = 27,
  STEP = 1 / 8;
/** 1コマの大きさ(画素)と、横に並べる数です。 */
const W = 320,
  H = 180,
  COLS = 6;
/** 倒れたあとも撮りつづけるコマの数です。 */
const AFTER = 3;

/**
 * 倒れる直前の約3秒を、小さな動画として残し、結果の画面で繰り返し見せます。
 * 遊んでいる間に、描いた画面を縮めて1枚の画像に並べておくだけなので、もう一度計算することはありません。
 */
export class Replay {
  constructor() {
    this.sheet = document.createElement('canvas');
    this.sheet.width = W * COLS;
    this.sheet.height = H * Math.ceil(N / COLS);
    this.c = this.sheet.getContext('2d', { alpha: false });
    this.reset();
  }
  /** 新しい旅の始めに、撮った分を消します。 */
  reset() {
    /** 撮ったコマの合計です。 */
    this.n = 0;
    this.wait = 0;
    /** 倒れたときのコマの番号です。倒れていなければ null です。 */
    this.hit = null;
    this.t = 0;
  }
  /** 見せられるだけのコマがあるかどうかです。@returns {boolean} */
  get ready() {
    return this.hit !== null && this.n > 6;
  }
  /** 画面の縦横比が違っても、中央を 16:9 で切り取ります。@param {HTMLCanvasElement} src 画面 @returns {number[]} 切り取る範囲 */
  _crop(src) {
    const w = Math.min(src.width, (src.height * W) / H),
      h = (w * H) / W;
    return [(src.width - w) / 2, (src.height - h) / 2, w, h];
  }
  /**
   * 描いた直後の画面を、決めた間ごとに1コマ残します。
   * @param {HTMLCanvasElement} src 画面 @param {number} dt 実時間の秒
   */
  shoot(src, dt) {
    if ((this.wait -= dt) > 0 || (this.hit !== null && this.n > this.hit + AFTER)) return;
    this.wait = Math.max(0, this.wait + STEP);
    const k = this.n++ % N;
    this.c.drawImage(src, ...this._crop(src), (k % COLS) * W, Math.floor(k / COLS) * H, W, H);
  }
  /** 倒れたコマを覚えます。 */
  mark() {
    this.hit = this.n;
    this.wait = 0;
  }
  /** 1コマ進めて描きます。倒れる前の1秒は、ゆっくり見せます。@param {HTMLCanvasElement} to 描く先 @param {number} dt 実時間の秒 */
  draw(to, dt) {
    const from = Math.max(0, this.n - N),
      len = this.n - from,
      hit = this.hit - from,
      slow = 8;
    // 倒れる前の8コマからは、半分の速さです。最後のコマで、少し止まります
    this.t += dt / STEP;
    const lead = Math.max(0, hit - slow),
      full = lead + (len - lead) * 2 + 9;
    if (this.t >= full) this.t = 0;
    const p = this.t < lead ? this.t : lead + (this.t - lead) / 2,
      i = Math.min(len - 1, Math.floor(p)),
      k = (from + i) % N,
      c = (to.ctx ||= to.getContext('2d'));
    c.drawImage(this.sheet, (k % COLS) * W, Math.floor(k / COLS) * H, W, H, 0, 0, to.width, to.height);
    const s = to.width / W;
    // 残り時間の目盛りです
    c.fillStyle = '#ffffff55';
    c.fillRect(0, to.height - 4 * s, to.width, 4 * s);
    c.fillStyle = '#f0c36a';
    c.fillRect(0, to.height - 4 * s, (to.width * (i + 1)) / len, 4 * s);
  }
}
