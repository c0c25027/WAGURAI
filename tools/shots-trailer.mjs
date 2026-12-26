/**
 * トレーラーのカット表です。at は撮り始め、dur は長さ(秒)です。すべて、同じ条件なら同じ映像になります。
 * dragon が真のカットは、界の龍との一騎討ちから始めます。当たれば終わる条件は、本編と同じです(08-fall は、実際に倒れる旅です)。
 */
const L = { long: 4, power: 4, echo: 3, pull: 3 },
  M = { long: 3, power: 3, echo: 2, pull: 2 },
  /** 界の龍との一騎討ちの、共通の条件です。 */
  D = { dragon: true, hp: 2, lv: M, skill: 0.9 };
export const SHOTS = [
  { name: '01-open', stage: 0, seed: 5, lv: { long: 2, power: 2 }, at: 5.3, dur: 3.7 },
  { name: '02-tail', stage: 0, seed: 5, lv: { long: 2, power: 2 }, at: 15.8, dur: 2.6 },
  { name: '03-dragon', stage: 0, seed: 6, ...D, at: 5.2, dur: 8.6 },
  { name: '04-city', stage: 1, seed: 5, ...D, at: 3.9, dur: 2.2 },
  { name: '05-isles', stage: 2, seed: 5, ...D, at: 3.7, dur: 2.2 },
  { name: '06-evo', stage: 3, seed: 5, lv: { long: 3, power: 3, echo: 2, pull: 3 }, evo: true, at: 11.9, dur: 2.9 },
  { name: '07-solar', stage: 4, seed: 5, ...D, at: 13.1, dur: 2.2 },
  { name: '08-fall', stage: 5, seed: 5, ...D, at: 19.8, dur: 2.7 },
  { name: '09-cosmos', stage: 6, seed: 5, lv: L, skill: 0.9, at: 21.2, dur: 2.2 },
  { name: '10-void', stage: 6, seed: 6, ...D, at: 3.7, dur: 2.7 },
  { name: '11-last', stage: 6, seed: 6, ...D, at: 8.2, dur: 5.9 },
];
