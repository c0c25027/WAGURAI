/**
 * 世界の中の「地区」の定義です。1つの世界は、テーマの違う5つの地区に分かれます。
 * 地区ごとに、そこにしかない物(types)と、地面の色(tint)・模様(pat)が決まっています。
 * types の書き方は、世界の types と同じです。[形, 大きさの段階, 数, 置き方] の順に書きます。
 * pat は、0 なし・1 花びら・2 波紋・3 格子・4 六角・5 しま・6 渦・7 ひび、amp は模様の光の強さです。
 */
const W = (name, tint, pat, amp, types) => ({ name, tint, pat, amp, types: types.map(([m, t, n, place]) => ({ m, t, n, place })) });

/** 世界の番号ごとの、5つの地区です。 */
export const WARDS = [
  [
    W('祭りの辻', [1.5, 0.75, 0.4], 3, 0.05, [['dashi', 3, 9, 'street'], ['taiko', 1, 40, 'scatter'], ['kingyo', 1, 70, 'street']]),
    W('花見の里', [1.5, 0.8, 1.15], 1, 0.4, [['sakura', 2, 60, 'scatter'], ['teahouse', 2, 18, 'row'], ['parasol', 1, 40, 'scatter']]),
    W('湯けむり町', [0.7, 1.05, 1.35], 2, 0.1, [['onsen', 3, 12, 'row'], ['rotenburo', 2, 26, 'scatter'], ['oke', 1, 40, 'scatter']]),
    W('稲荷の森', [0.55, 1.15, 0.6], 6, 0.05, [['daibutsu', 5, 1.4, 'land'], ['senbon', 2, 34, 'scatter'], ['fox', 1, 46, 'scatter'], ['jizo', 1, 60, 'scatter']]),
    W('実りの田', [1.45, 1.2, 0.45], 5, 0.09, [['suisha', 3, 9, 'scatter'], ['inamura', 1, 90, 'scatter'], ['kakashi', 1, 46, 'scatter']]),
  ],
  [
    W('電光の街', [1.3, 0.55, 1.6], 3, 0.3, [['hologram', 4, 5, 'block'], ['neonsign', 2, 60, 'block'], ['vending', 1, 90, 'scatter']]),
    W('遊園地', [1.5, 0.95, 0.75], 1, 0.35, [['coaster', 4, 4, 'block'], ['carousel', 3, 9, 'block'], ['tent', 2, 26, 'block'], ['balloon', 1, 90, 'scatter']]),
    W('港のコンテナ街', [0.6, 1.0, 1.25], 5, 0.08, [['gantry', 4, 6, 'block'], ['tank', 2, 34, 'block'], ['container', 1, 150, 'block']]),
    W('緑の公園', [0.5, 1.5, 0.75], 2, 0.08, [['glasshouse', 3, 10, 'block'], ['fountain', 2, 20, 'scatter'], ['topiary', 1, 110, 'scatter']]),
    W('空港', [1.0, 1.15, 1.4], 5, 0.2, [['ctower', 4, 4, 'block'], ['plane', 3, 24, 'block'], ['runlight', 1, 110, 'street']]),
  ],
  [
    W('さんごの海', [1.5, 0.95, 1.1], 7, 0.16, [['turtle', 2, 34, 'sea'], ['coral', 1, 170, 'sea'], ['clam', 1, 60, 'sea']]),
    W('氷の海', [1.0, 1.3, 1.6], 7, 0.24, [['iceberg', 3, 26, 'sea'], ['icefloe', 1, 130, 'sea'], ['penguin', 1, 80, 'sea']]),
    W('沈んだ都', [0.6, 1.25, 1.05], 3, 0.13, [['seastatue', 3, 9, 'sea'], ['ruin', 2, 60, 'sea'], ['pearl', 1, 70, 'sea']]),
    W('海賊の入り江', [1.3, 0.95, 0.6], 5, 0.05, [['pirate', 3, 16, 'sea'], ['fort', 3, 8, 'isle'], ['chest', 1, 90, 'isle']]),
    W('大魚の道', [0.65, 0.75, 1.6], 6, 0.2, [['squid', 3, 14, 'sea'], ['whirl', 2, 30, 'sea'], ['jelly', 1, 130, 'sea']]),
  ],
  [
    W('月の野', [1.25, 1.2, 1.1], 7, 0.1, [['moonbase', 3, 22, 'any'], ['rover', 1, 90, 'any'], ['obelisk', 2, 34, 'any']]),
    W('宇宙の港', [0.6, 1.05, 1.6], 4, 0.2, [['spaceport', 4, 10, 'any'], ['freighter', 3, 26, 'any'], ['beacon', 1, 170, 'any']]),
    W('昇降機の塔', [1.35, 1.0, 0.6], 3, 0.16, [['elevator', 5, 3, 'land'], ['podcar', 1, 150, 'any'], ['relay', 2, 40, 'any']]),
    W('採掘の帯', [1.4, 0.7, 0.5], 7, 0.18, [['orestation', 3, 24, 'any'], ['orerock', 1, 260, 'any'], ['drill', 2, 40, 'any']]),
    W('空の庭園', [0.6, 1.5, 0.9], 1, 0.24, [['habitat', 4, 10, 'any'], ['greendome', 2, 60, 'any'], ['solarflower', 1, 130, 'any']]),
  ],
  [
    W('炎の巣', [1.8, 0.6, 0.35], 6, 0.3, [['firebird', 4, 9, 'any'], ['flare', 1, 230, 'any'], ['emberegg', 2, 60, 'any']]),
    W('氷の星々', [0.6, 1.15, 1.8], 7, 0.26, [['iceplanet', 3, 30, 'any'], ['icering', 2, 60, 'any'], ['snowstar', 1, 240, 'any']]),
    W('日の宮', [1.7, 1.25, 0.5], 4, 0.26, [['suntemple', 4, 9, 'any'], ['chariot', 2, 50, 'any'], ['sunflower', 1, 220, 'any']]),
    W('方舟の船団', [0.85, 0.95, 1.5], 5, 0.16, [['ark', 4, 9, 'any'], ['escort', 1, 240, 'any'], ['lensship', 2, 50, 'any']]),
    W('小さな庭の星', [0.7, 1.6, 0.8], 1, 0.3, [['gardenplanet', 3, 34, 'any'], ['mushplanet', 2, 60, 'any'], ['moonrabbit', 1, 160, 'any']]),
  ],
  [
    W('星座の獣', [0.8, 0.95, 1.7], 3, 0.1, [['starlion', 4, 12, 'any'], ['starswan', 3, 34, 'any'], ['starfish', 2, 80, 'any']]),
    W('天の川の渡し', [1.0, 1.35, 1.6], 2, 0.2, [['starbridge', 4, 10, 'any'], ['starboat', 2, 90, 'any'], ['wishslip', 1, 260, 'any']]),
    W('水晶の洞', [0.65, 1.6, 1.4], 7, 0.3, [['geode', 3, 40, 'any'], ['prism', 1, 330, 'any'], ['crystaltree', 2, 70, 'any']]),
    W('花火の野', [1.8, 0.8, 0.6], 1, 0.4, [['firework', 3, 46, 'any'], ['sparkler', 1, 330, 'any'], ['shellball', 2, 70, 'any']]),
    W('蓮の雲', [1.7, 0.75, 1.3], 2, 0.24, [['lotus', 3, 44, 'any'], ['lotusbud', 1, 300, 'any'], ['lotusleaf', 2, 80, 'any']]),
  ],
  [
    W('星の墓場', [1.15, 0.75, 0.6], 7, 0.26, [['deadstar', 4, 14, 'any'], ['whitedwarf', 2, 100, 'any'], ['cinder', 1, 360, 'any']]),
    W('始まりの火', [1.8, 0.8, 0.4], 6, 0.26, [['genesis', 3, 50, 'any'], ['firstlight', 2, 100, 'any'], ['quark', 1, 330, 'any']]),
    W('泡の宇宙', [0.6, 1.1, 1.8], 2, 0.3, [['bubble', 3, 60, 'any'], ['foam', 1, 360, 'any'], ['twinbubble', 2, 100, 'any']]),
    W('光の糸', [1.1, 0.8, 1.7], 4, 0.22, [['webnode', 3, 50, 'any'], ['webknot', 2, 100, 'any'], ['photon', 1, 360, 'any']]),
    W('事象の地平', [0.6, 1.3, 1.15], 5, 0.18, [['horizon', 3, 50, 'any'], ['wormhole', 2, 90, 'any'], ['lensarc', 1, 330, 'any']]),
  ],
];
/** 地区を置く数です。地区は、うずを描く順に並ぶため、同じ地区が離れて2〜3か所に現れます。 */
export const WARD_MAX = 14;

/** 世界の中の地区の配置を持ち、場所から地区を調べるクラスです。 */
export class WardMap {
  /** @param {number} ground 世界の番号 @param {number} arena 世界の半径 @param {number} rot 並びの向き */
  constructor(ground, arena, rot) {
    this.wards = WARDS[ground] || [];
    const n = this.wards.length ? (arena > 230 ? WARD_MAX : 11) : 0;
    /** 地区の中心です。[x, z, 地区の番号] を並べます。 */
    this.seeds = Array.from({ length: n }, (_, i) => {
      const d = arena * Math.sqrt((i + 0.35) / n),
        a = rot + i * 2.39996;
      return [Math.cos(a) * d, Math.sin(a) * d, i % 5];
    });
  }
  /** その場所の地区の番号を返します。@param {number} x 横 @param {number} z 奥 @returns {number} 番号。地区のない世界では -1 */
  at(x, z) {
    let b = -1,
      q = 1e9;
    for (const s of this.seeds) {
      const d = (s[0] - x) ** 2 + (s[1] - z) ** 2;
      if (d < q) {
        q = d;
        b = s[2];
      }
    }
    return b;
  }
  /** その場所の地区の名前を返します。@param {number} x 横 @param {number} z 奥 @returns {string} */
  name(x, z) {
    return this.wards[this.at(x, z)]?.name || '';
  }
}
