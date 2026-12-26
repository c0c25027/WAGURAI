import { LAST, STAGES } from './stages.js';

/** 物を置く範囲から、端までの幅です。端の近くには、何も置きません。 */
export const RIM = 40;
/** 界の龍と戦う間、次の世界の龍が回る所の遠さです。ふだんの端の、およそ2倍です。 */
export const FAR = 2;
/** 界の龍が、追われていないときに泳ぐ範囲の、ふだんの端からの広がりです。 */
export const PEN = 18;
/** 端が広がりきるまでの秒数です。囲んでいた龍がほどけ、次の龍の体に入れ替わる時間です。 */
const TURN = 2.4;
/** 虚空ノ龍の第1の姿と戦う間の、端の半径です。無限龍戦の端の、およそ2倍です。 */
export const VAST = 1320;
/** 虚空ノ龍が囲みはじめたとき、端が VAST まで広がる速さ(1秒あたりの距離)です。 */
const CLASP = 420;
/** 端がなくなったときの半径です。どこまでも進めます。 */
const NONE = 1e5;

/**
 * 世界の端です。端は、いつも龍の体が囲んで塞いでいます。
 * ふだんは、その世界の界の龍です。界の龍と戦う間は、その体がほどけ、端は、ずっと遠くを回る次の世界の龍の体まで広がります。
 * 虚空ノ龍の第1の姿と戦う間は、その巨大な体が、はるかに広い舞台を囲みます(clasp)。第2の姿に変わると、体は外壁からほどけ、端はなくなります(dissolve)。
 * どの体も越えられません。計算だけを受け持ち、描画は RimView が行います。
 */
export class Rim {
  /** @param {object} stage 世界の定義 @param {number} index 世界の番号 @param {object[]|null} [who] 決まった龍が、最後まで囲みつづけるときの一覧。ないときは、その世界の界の龍です @param {(def:object)=>object} [dress] 龍に色を着せる関数(Wardrobe) */
  constructor(stage, index, who = null, dress = (def) => def) {
    this.home = stage.arena;
    /** いまの端の半径です。龍の頭は、ここより外へ出られません。 */
    this.r = stage.arena + RIM;
    /** ふだん端を塞いでいる龍の一覧です。 */
    this.coil = (who || [stage.dragon]).map(dress);
    /** 界の龍と戦う間に、外を回っている龍の一覧です。最後の世界では、それまでに喰った龍たちです。 */
    this.outer = (who ? [] : STAGES[index + 1] ? [STAGES[index + 1].dragon] : STAGES.slice(0, index).map((s) => s.dragon)).map(dress);
    /** 旅の最後の世界かどうかです。最後の世界は、ほかの世界より太い龍が囲みます。 */
    this.last = index === LAST && !who;
    /** 囲む龍の太さの倍率です。自分の龍が大きくなるほど、少し細くなります(Game が決めます)。端の線は変わりません。 */
    this.slim = 1;
    /** 囲んでいた龍の、ほどけ具合です(0 囲んでいる、1 ほどけきった)。 */
    this.open = 0;
    this.opening = false;
    /** 界の龍が倒れ、端の龍が外へ飛び去ったかどうかです。 */
    this.gone = false;
    /** 虚空ノ龍の体が、広い舞台まで広がっている途中かどうかです。 */
    this.spreading = false;
    /** 界の龍と戦う間の、広がりきった端の半径です。 */
    this.max = this.r * (this.outer.length ? FAR : 1);
    /** 描画が、地面を用意しておく半径です。最後の世界は、虚空ノ龍と戦う広い舞台の分まで用意します。 */
    this.span = index === LAST && !who ? VAST : this.max;
    /** 端の龍を描く半径です。端がなくなったあとも、体が沈む場所を覚えておきます。 */
    this.at = this.r;
    /** 戦いの舞台の半径です。端が遠くへ広がっても変わりません。地図の縮尺と、界の龍が泳ぐ範囲に使います。 */
    this.pen = this.r + (this.outer.length ? PEN : 0);
  }
  /** 囲んでいるのが、虚空ノ龍の巨大な体かどうかです。@returns {boolean} */
  get giant() {
    return !!(this.coil[0].node || this.coil[0].vast);
  }
  /** いま端を塞いでいる龍の名前です。@returns {string} */
  get clearWall(){return this.opening && !this.last && this.outer.length===1}
  get name() {
    if(this.clearWall)return "外壁";
    const who = this.opening ? this.outer : this.coil;
    return who.length > 1 ? '龍たち' : who[0].name;
  }
  /** 囲んでいた龍を、ほどきはじめます。 */
  unwind() {
    this.opening = this.outer.length > 0;
  }
  /** 虚空ノ龍の体が、広い舞台を囲みます。@param {object} def 虚空ノ龍の定義 */
  clasp(def) {
    this.coil = [def];
    this.outer = [];
    this.open = 0;
    this.opening = false;
    this.spreading = true;
    this.pen = VAST;
  }
  /** 端がなくなります。囲んでいた体は、外壁からほどけます。 */
  dissolve() {
    this.gone = true;
    this.spreading = false;
    this.at = this.r;
    this.r = this.pen = NONE;
  }
  /** 1ステップ進めます。@param {number} dt 秒 */
  step(dt) {
    if (this.gone) return;
    if (this.spreading) {
      this.r = Math.min(VAST, this.r + CLASP * dt);
      this.spreading = this.r < VAST;
    }
    this.at = this.r;
    if (!this.opening || this.open >= 1) return;
    this.open = Math.min(1, this.open + dt / TURN);
    this.r = this.at = this.home + RIM + (this.max - this.home - RIM) * this.open;
  }
  /** その場所から端までの距離です。@param {number} x 横 @param {number} z 奥 @returns {number} */
  left(x, z) {
    return this.r - Math.hypot(x, z);
  }
  /** その場所から、戦いの舞台の外側の線までの距離です。外に出ていると、負になります。@param {number} x 横 @param {number} z 奥 @returns {number} */
  inPen(x, z) {
    return this.pen - Math.hypot(x, z);
  }
}
