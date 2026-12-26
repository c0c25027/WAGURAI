import { SerpentPath } from './Dragon.js';

/**
 * 空を横切る龍の動きです。距離は、画面の真ん中が原点で、大きさが1のときの値です。
 * speed は1秒に進む距離、past は、始まりに頭がもう通り過ぎている横の距離、high は、地面から体の下の面までの高さ、
 * lean は、画面の真ん中から体の中心までの奥行きです(体の太さの何倍か)。画面の上の縁だけをおおうように、奥へ離します。
 * long は体の長さ、come は空から降りてくる秒数、stay は降りはじめてから体が流れつづける秒数、away は空へ昇って消えるまでの秒数、
 * rise と off は、隠れているときの高さと、画面の上へ離れる距離です。
 * past と long は、消えるまでに進む距離より十分に長くし、横に長い画面でも、頭と尾が映らないようにします。
 */
export const SIGHT = { speed: 100, past: 330, lean: 0.92, high: 7, long: 1700, come: 1.1, stay: 6, away: 1.4, rise: 30, off: 45 };

/**
 * 世界を喰い進めたときに、はるか上空を横切る界の龍です。当たりはなく、この世界の主の大きさを先に見せるための演出です。
 * 体は、世界を囲んでいる龍と同じ太さです。画面に収まらないほど大きいため、頭も尾も見えません。
 * 場所は画面の真ん中を基準にするので、自分の龍がどこへ泳いでも、画面の上のほうを流れつづけます。
 */
export class Sight {
  /** @param {object} def 龍の定義 @param {number} tilt 進む向きの傾き(ラジアン) @param {1|-1} side 進む向き。1 は画面の右へ、-1 は左へ */
  constructor(def, tilt, side) {
    const S = SIGHT;
    this.def = def;
    /** 現れてからの秒数と、空へ昇りはじめてからの秒数(昇る前は0)です。 */
    this.t = 0;
    this.gone = 0;
    /** 進む向きの中心です。 */
    this.aim = (side > 0 ? 0 : Math.PI) + tilt * side;
    this.path = new SerpentPath(Math.cos(this.aim) * S.past, Math.sin(this.aim) * S.past, this.aim, S.long);
  }
  /** 空に隠れている度合いです。@returns {number} 0(降りきった)〜1(見えない) */
  get out() {
    const come = Math.max(0, 1 - this.t / SIGHT.come),
      away = Math.min(1, this.gone / SIGHT.away);
    return Math.max(come * come, away * away);
  }
  /** 地面から、体の下の面までの高さです。@returns {number} */
  get lift() {
    return SIGHT.high + SIGHT.rise * this.out;
  }
  /** 画面の上へ離れている距離です。@returns {number} */
  get off() {
    return SIGHT.off * this.out;
  }
  /**
   * 頭を進めます。時間がきたら、体が流れたまま、画面の上の空へ昇って消えます。
   * @param {number} dt 秒 @param {boolean} hurry すぐに昇りはじめるか(番人が現れたとき) @returns {boolean} 消えたか
   */
  step(dt, hurry) {
    const S = SIGHT;
    this.t += dt;
    if (hurry || this.gone || this.t > S.stay) this.gone += dt;
    this.path.dir = this.aim + Math.cos(this.t * 2.1) * 0.14;
    this.path.advance(S.speed * dt, 1);
    return this.gone >= S.away;
  }
}
