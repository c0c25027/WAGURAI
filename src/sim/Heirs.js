import { CAST } from './DragonArts.js';
import { Michishio } from './DragonTraits.js';
import { Ago, Kage, Kaze, Kori } from './TrueArts.js';

/**
 * 夢幻大蛇の頭から継ぐ、はじめの5体の龍の技の出し方です。自分の技としてだけ使い、囲んだ輪の中心から出ます。
 * 引数は CAST(DragonArts.js)と同じです。src は、輪の中心(x・z)と半径(r)を持ちます。
 * DragonArts.js から読みこむと、互いに読みこみ合ってしまうため、ここで CAST に足します。
 */
Object.assign(CAST, {
  /** 吼: 輪から外へ、速い咆哮の波を広げます。 */
  hoe: (F, own, lv, src) => F.add(new Michishio(F.game, own, lv, { x: src.x, z: src.z, r0: src.r * 0.6, reach: 20 + lv * 5, fast: 52, force: 0.9 })),
  /** 渡: 中心で交わる3本の線を、続けて切り裂きます。 */
  kaze(F, own, lv, src) {
    const g = F.game.d.might;
    for (let i = 0; i < 3; i++) F.add(new Kaze(F.game, own, lv, { x: src.x, z: src.z, a: src.dir + i * 1.0472, len: (28 + lv * 5) * g, half: 2.4 * g, warn: 0.3 + i * 0.1, n: i }));
    return true;
  },
  /** 凍: 輪のふちのすぐ外に、氷の柱を並べて突き出します。 */
  kori(F, own, lv, src) {
    const g = F.game.d.might,
      n = 5 + lv,
      R = Math.max(src.r, 5 * g) + 4 * g;
    for (let i = 0; i < n; i++) {
      const a = src.dir + (i / n) * 6.2832;
      F.add(new Kori(F.game, own, lv, { x: src.x + Math.cos(a) * R, z: src.z + Math.sin(a) * R, r: 4 * g, warn: 0.25 + i * 0.05, n: i, force: 1.6 }));
    }
    return true;
  },
  /** 顎: 輪よりひとまわり大きな顎を閉じます。 */
  ago(F, own, lv, src) {
    const g = F.game.d.might;
    return F.add(new Ago(F.game, own, lv, { x: src.x, z: src.z, a: src.dir, r: Math.min(22 * g, Math.max(9 * g, src.r * 1.25)) * (0.9 + lv * 0.1), warn: 0.45 }));
  },
  /** 縫: 輪のまわりを、広く影で呑みます。 */
  kage: (F, own, lv, src) => F.add(new Kage(F.game, own, lv, { x: src.x, z: src.z, r: (22 + lv * 4) * F.game.d.might, warn: 0.7 })),
});
