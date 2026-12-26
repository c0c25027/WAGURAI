/**
 * 難しさの3段階です。旅の始めに選びます。得る魂の数は、どれも同じです。
 * scales は始めの鱗に足す枚数、brace は、虚空ノ龍と戦う前に満たす鱗の枚数、foes は敵の数、shot は弾・波・光線の速さ、hp は番人と界の龍の体力、
 * pace は番人と界の龍が技を出す速さ、warn は着弾の予告の長さ、sp は小さな敵の速さの倍率です。
 */
export const DIFFS = {
  easy: { name: 'やさしい', text: '鱗4枚で始まります。敵が少なく、弾も主の技もゆっくりです', scales: 2, brace: 5, foes: 0.65, shot: 0.8, hp: 0.75, pace: 0.75, warn: 1.25, sp: 0.88 },
  normal: { name: 'ふつう', text: '鱗3枚で始まります。初めての旅は、ここからがおすすめです', scales: 1, brace: 5, foes: 1, shot: 1, hp: 1, pace: 1, warn: 1, sp: 1 },
  hard: { name: 'むずかしい', text: '鱗2枚で始まります。敵が多くて速く、弾も速く、主は固く、休みなく技を出します', scales: 0, brace: 4, foes: 1.9, shot: 1.3, hp: 1.75, pace: 1.5, warn: 0.8, sp: 1.16 },
};
/** 何も選んでいないときの難しさです。 */
export const DIFF_AT = 'normal';
/** 知らない名前なら、ふつうにします。@param {string} [id] 難しさ @returns {string} */
export const diffOf = (id) => (DIFFS[id] ? id : DIFF_AT);
