import { FORMS, lookOf } from './upgrades.js';

/**
 * 敵として出る界の龍が、どの色を着るかを決めるクラスです。色は、龍を選ぶ画面と、まったく同じものを使います。
 * 旅はいつもの色、龍戦は1つ目のアナザーカラー、夢幻大蛇の頭は2つ目のアナザーカラーです。
 * 自分が、その龍のその色で遊んでいるときだけ、隣の色に着替えます。自分と同じ姿の龍とは、戦いません。
 */
export class Wardrobe {
  /** @param {object} form 自分が選んでいる龍 @param {number} hue 自分の色の番号 */
  constructor(form, hue) {
    this.form = form;
    this.hue = hue;
    /** 色を着せた定義です。旅と龍戦で分けて覚えます。 */
    this.made = [new Map(), new Map()];
  }
  /** 着る色の番号です。@param {object} form 着る龍(FORMS の1つ) @param {number} base ふつうに着る色の番号 @returns {number} 0: いつもの色、1: アナザーカラー、2: 2つ目のアナザーカラー */
  pick(form, base) {
    if (this.form !== form || this.hue !== base) return base;
    return base === 1 ? 0 : 1;
  }
  /**
   * 界の龍の定義に、色を着せます。同じ龍には、いつも同じものを返します。
   * @param {object} def 界の龍の定義(stages.js・Titan.js・Apex.js・Hydra.js) @param {boolean} [duel] 龍戦なら真 @returns {object} look を持つ定義。番人と、もう着ている定義は、そのまま返します
   */
  dress(def, duel = false) {
    if (!def.arts || def.look) return def;
    const made = this.made[+duel];
    if (!made.has(def)) {
      const form = FORMS.find((f) => f.id === `d_${def.id}`),
        look = lookOf(form, this.pick(form, duel ? 1 : def.truth ? 2 : 0));
      made.set(def, { ...def, look: def.apex ? awakeOf(look) : look });
    }
    return made.get(def);
  }
}

/**
 * 覚醒した色です。体の色はそのままで、ひれと光の色だけが変わります。
 * @param {object} look もとの色 @returns {object} calm に、覚醒する前のひれと光の色を残します。覚醒の色を持たない龍では、もとの色です
 */
export const awakeOf = (look) => (look.awake ? { ...look, ...look.awake, calm: { fin: look.fin, glow: look.glow } } : look);
