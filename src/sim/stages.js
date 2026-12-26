import { WARDS, WardMap } from './wards.js';

/**
 * 旅の6つの世界と、龍戦で使う果ての定義です。描画とシミュレーションの両方が、このデータを読みます。
 * tier は大きさの段階(1〜5)で、囲んだときに必要な力(hp)と、得られる量(mass)が決まります。
 */
export const TIER = [
  null,
  { hp: 1, mass: 1, size: 0.9 },
  { hp: 1, mass: 3.4, size: 2.0 },
  { hp: 2.2, mass: 10, size: 3.4 },
  { hp: 4.6, mass: 30, size: 5.6 },
  { hp: 9, mass: 90, size: 8.5 },
];

export const LY = 9.46e15;

/**
 * 世界の一覧です。arena は世界の半径で、後の世界ほど広くなります。n は半径 base のときの物の数で、広さに合わせて増やします。
 * len は全長の表示範囲(メートル)、need は、龍戦の舞台で満ちるのに要る量です(旅の世界は、喰った割合で満ちます)。
 * mid は世界の途中で現れる番人(中ボス)、dragon は世界が満ちたときに現れる界の龍(ボス)です。
 * dragon の len は体の長さ、chase は息切れまでの秒数、tired は息切れの長さ、rest は技の間、coil は、囲み返したあと、次に囲み返すまでの秒数、art は自動で出る固有の技(DragonArts.js)です。
 * @type {Array<object>}
 */
export const STAGES = [
  {
    id: 'town',
    kanji: '宵町',
    yomi: 'よいまち',
    sub: '一の界　灯りの町',
    arena: 140,
    full: 0.6,
    base: 128,
    len: [40, 1200],
    bgm: 'town',
    ground: 0,
    types: [
      { m: 'lantern', t: 1, n: 368, place: 'street' },
      { m: 'pine', t: 1, n: 262, place: 'scatter' },
      { m: 'maple', t: 1, n: 262, place: 'scatter' },
      { m: 'cart', t: 1, n: 122, place: 'street' },
      { m: 'stall', t: 1, n: 158, place: 'street' },
      { m: 'house', t: 2, n: 430, place: 'row' },
      { m: 'machiya', t: 3, n: 86, place: 'row' },
      { m: 'torii', t: 2, n: 23, place: 'gate' },
      { m: 'pagoda', t: 5, n: 4, place: 'land' },
      { m: 'castle', t: 5, n: 1, place: 'land' },
      { m: 'bamboo', t: 1, n: 150, place: 'scatter' },
      { m: 'well', t: 1, n: 60, place: 'scatter' },
      { m: 'shrine', t: 3, n: 16, place: 'row' },
      { m: 'yagura', t: 4, n: 7, place: 'land' },
    ],
    foes: { chaser: 1, swarm: 1 },
    mid: { id: 'neko', name: '大招き猫', sub: '福を守る からくり', hp: 2.6, r: 3.8, speed: 4, gentle: true, pat: ['fan', 'summon', 'stomp'] },
    dragon: { id: 'hyakuto', art: 'okuribi', name: '百燈ノ龍', sub: '百の鬼火を ともす龍', hp: 3.4, len: 54, girth: 0.92, speed: 15.5, chase: 6.5, tired: 4.2, rest: 3.4, coil: 7, arts: ['procession', 'fan', 'lantern'] },
  },
  {
    id: 'city',
    kanji: '摩天都',
    yomi: 'まてんと',
    sub: '二の界　眠らぬ都',
    arena: 170,
    full: 0.58,
    base: 132,
    len: [1200, 4e4],
    bgm: 'city',
    ground: 1,
    types: [
      { m: 'car', t: 1, n: 614, place: 'street' },
      { m: 'tree', t: 1, n: 331, place: 'scatter' },
      { m: 'shop', t: 1, n: 378, place: 'block' },
      { m: 'lowrise', t: 2, n: 369, place: 'block' },
      { m: 'midrise', t: 3, n: 166, place: 'block' },
      { m: 'skyscraper', t: 4, n: 37, place: 'core' },
      { m: 'train', t: 2, n: 46, place: 'rail' },
      { m: 'wheel', t: 4, n: 3, place: 'land' },
      { m: 'tower', t: 5, n: 2, place: 'land' },
      { m: 'bus', t: 1, n: 120, place: 'street' },
      { m: 'billboard', t: 2, n: 60, place: 'block' },
      { m: 'crane', t: 3, n: 14, place: 'block' },
      { m: 'stadium', t: 5, n: 1.2, place: 'land' },
    ],
    foes: { chaser: 1, shooter: 1, swarm: 0.7 },
    mid: { id: 'tetto', name: '鉄塔巨神', sub: '電波の番人', hp: 3.8, r: 3.8, speed: 5, pat: ['beam', 'mortar', 'fan', 'summon'] },
    dragon: { id: 'tekki', art: 'ikazuchi', name: '鉄軌ノ龍', sub: '夜を裂いて走る 雷の龍', hp: 4.4, len: 64, girth: 0.95, speed: 16.5, chase: 7, tired: 3.8, rest: 3, coil: 5.5, arts: ['express', 'fan'] },
  },
  {
    id: 'isles',
    kanji: '群島',
    yomi: 'ぐんとう',
    sub: '三の界　海と火の山',
    arena: 200,
    full: 0.53,
    base: 134,
    len: [4e4, 3e6],
    bgm: 'isles',
    ground: 2,
    types: [
      { m: 'boat', t: 1, n: 581, place: 'sea' },
      { m: 'cloud', t: 1, n: 276, place: 'any' },
      { m: 'village', t: 1, n: 674, place: 'isle' },
      { m: 'forest', t: 1, n: 490, place: 'isle' },
      { m: 'hill', t: 2, n: 222, place: 'isle' },
      { m: 'port', t: 2, n: 101, place: 'isle' },
      { m: 'mountain', t: 3, n: 97, place: 'isle' },
      { m: 'volcano', t: 4, n: 14, place: 'islec' },
      { m: 'fuji', t: 5, n: 2, place: 'islec' },
      { m: 'palm', t: 1, n: 200, place: 'isle' },
      { m: 'sailship', t: 2, n: 60, place: 'sea' },
      { m: 'lighthouse', t: 3, n: 16, place: 'isle' },
    ],
    foes: { shooter: 1, charger: 1, swarm: 0.7 },
    mid: { id: 'reiki', name: '霊亀', sub: '山を背負う島', hp: 4.2, r: 4.5, speed: 4.5, pat: ['mortar', 'ring', 'charge', 'fan'] },
    dragon: { id: 'uminari', art: 'oshio', name: '海鳴ノ龍', sub: '潮を率いて 島を巻く龍', hp: 5.8, len: 72, girth: 1, speed: 16.5, chase: 7.5, tired: 3.6, rest: 3, coil: 4.5, arts: ['tide', 'fan', 'rush'] },
  },
  {
    id: 'orbit',
    kanji: '天蓋',
    yomi: 'てんがい',
    sub: '四の界　青い星のほとり',
    arena: 230,
    full: 0.48,
    base: 136,
    len: [3e6, 3.8e8],
    bgm: 'orbit',
    ground: 3,
    types: [
      { m: 'debris', t: 1, n: 760, place: 'belt' },
      { m: 'satellite', t: 1, n: 522, place: 'any' },
      { m: 'rocket', t: 1, n: 184, place: 'any' },
      { m: 'asteroid', t: 2, n: 383, place: 'belt' },
      { m: 'station', t: 3, n: 80, place: 'any' },
      { m: 'colony', t: 4, n: 24, place: 'any' },
      { m: 'gate', t: 5, n: 3, place: 'land' },
      { m: 'panel', t: 1, n: 260, place: 'belt' },
      { m: 'shuttle', t: 2, n: 60, place: 'any' },
      { m: 'telescope', t: 3, n: 18, place: 'any' },
    ],
    foes: { shooter: 1, charger: 1, chaser: 0.7, mine: 0.5 },
    mid: { id: 'moon', name: '月', sub: 'ずっと見ていた眼', hp: 4.8, r: 4.7, speed: 6.5, pat: ['spiral', 'mortar', 'beam', 'ring'] },
    dragon: { id: 'hoshikuzu', art: 'seiza', name: '星屑ノ龍', sub: '砕けた星を 鱗にした龍', hp: 6.4, len: 78, girth: 1, speed: 17.5, chase: 8, tired: 3.4, rest: 2.8, coil: 3.4, arts: ['spines', 'rush'] },
  },
  {
    id: 'solar',
    kanji: '日輪',
    yomi: 'にちりん',
    sub: '五の界　惑いの星々',
    arena: 260,
    full: 0.4,
    base: 138,
    len: [3.8e8, 9e12],
    bgm: 'solar',
    ground: 4,
    types: [
      { m: 'rock', t: 1, n: 900, place: 'orbit' },
      { m: 'ice', t: 1, n: 399, place: 'any' },
      { m: 'comet', t: 2, n: 181, place: 'any' },
      { m: 'moonlet', t: 2, n: 122, place: 'orbit' },
      { m: 'planet', t: 3, n: 58, place: 'orbit' },
      { m: 'giant', t: 4, n: 22, place: 'orbit' },
      { m: 'ringed', t: 5, n: 5, place: 'orbit' },
      { m: 'probe', t: 1, n: 160, place: 'any' },
      { m: 'crystal', t: 2, n: 80, place: 'orbit' },
      { m: 'lavaball', t: 3, n: 20, place: 'orbit' },
      { m: 'splitmoon', t: 2, n: 60, place: 'orbit' },
      { m: 'bitten', t: 2, n: 60, place: 'orbit' },
      { m: 'hexplanet', t: 3, n: 36, place: 'orbit' },
    ],
    foes: { charger: 1, mine: 1, swarm: 1 },
    mid: { id: 'sun', name: '太陽', sub: '万物の母', hp: 5.2, r: 5.2, speed: 0, pat: ['spiral', 'flare', 'ring', 'fan'] },
    dragon: { id: 'guren', art: 'koen', name: '紅蓮ノ龍', sub: '陽の火を 吐きつづける龍', hp: 7.1, len: 82, girth: 1.08, speed: 17.5, chase: 8, tired: 3.4, rest: 2.8, coil: 3.4, arts: ['flame', 'ember', 'fan'] },
  },
  {
    id: 'galaxy',
    kanji: '銀漢',
    yomi: 'ぎんかん',
    sub: '六の界　千億の灯',
    arena: 300,
    full: 0.37,
    base: 140,
    len: [9e12, 1e5 * LY],
    bgm: 'galaxy',
    ground: 5,
    types: [
      { m: 'star', t: 1, n: 620, place: 'arm' },
      { m: 'bluestar', t: 1, n: 260, place: 'arm' },
      { m: 'needle', t: 1, n: 330, place: 'arm' },
      { m: 'glowbubble', t: 1, n: 240, place: 'any' },
      { m: 'peanut', t: 1, n: 220, place: 'any' },
      { m: 'cluster', t: 2, n: 120, place: 'arm' },
      { m: 'flarestar', t: 2, n: 80, place: 'arm' },
      { m: 'beads', t: 2, n: 65, place: 'any' },
      { m: 'rogue', t: 2, n: 75, place: 'any' },
      { m: 'jellygal', t: 2, n: 58, place: 'any' },
      { m: 'redgiant', t: 3, n: 26, place: 'arm' },
      { m: 'nebula', t: 3, n: 14, place: 'arm' },
      { m: 'hourglass', t: 3, n: 16, place: 'any' },
      { m: 'butterfly', t: 3, n: 16, place: 'arm' },
      { m: 'helix', t: 3, n: 14, place: 'any' },
      { m: 'shattered', t: 3, n: 17, place: 'any' },
      { m: 'protostar', t: 3, n: 16, place: 'arm' },
      { m: 'shells', t: 3, n: 14, place: 'any' },
      { m: 'eye', t: 3, n: 13, place: 'any' },
      { m: 'pillars', t: 4, n: 8, place: 'any' },
      { m: 'dyson', t: 4, n: 7, place: 'any' },
      { m: 'pulsar', t: 4, n: 9, place: 'any' },
      { m: 'hole', t: 5, n: 5, place: 'land' },
      { m: 'binary', t: 2, n: 65, place: 'arm' },
      { m: 'remnant', t: 3, n: 12, place: 'any' },
      { m: 'jet', t: 4, n: 5, place: 'any' },
    ],
    foes: { shooter: 1, mine: 1, chaser: 1, charger: 0.6 },
    mid: { id: 'abyss', name: '大黒孔', sub: '光の墓場', hp: 5.6, r: 4.9, speed: 3.5, pat: ['pull', 'spiral', 'ring', 'summon'] },
    dragon: { id: 'tokoyami', art: 'shoku', name: '常闇ノ龍', sub: '光を吸って 太る龍', hp: 10.5, len: 88, girth: 1.12, speed: 18, chase: 8.5, tired: 3.2, rest: 2.6, coil: 3.4, arts: ['pull', 'fan', 'rush'] },
  },
  {
    id: 'cosmos',
    kanji: '果て',
    yomi: 'はて',
    sub: '七の界　宇宙の果て',
    arena: 330,
    base: 142,
    len: [1e5 * LY, 9.3e10 * LY],
    need: 12000,
    bgm: 'cosmos',
    ground: 6,
    types: [
      { m: 'dwarfgal', t: 1, n: 1150, place: 'web' },
      { m: 'spiralgal', t: 2, n: 234, place: 'web' },
      { m: 'ellipgal', t: 2, n: 112, place: 'web' },
      { m: 'cartwheel', t: 2, n: 100, place: 'web' },
      { m: 'tadpole', t: 2, n: 100, place: 'web' },
      { m: 'antennae', t: 2, n: 90, place: 'web' },
      { m: 'sombrero', t: 2, n: 90, place: 'web' },
      { m: 'quasar', t: 3, n: 44, place: 'web' },
      { m: 'polarring', t: 3, n: 18, place: 'web' },
      { m: 'lens', t: 3, n: 18, place: 'web' },
      { m: 'supercluster', t: 4, n: 26, place: 'web' },
      { m: 'attractor', t: 5, n: 4, place: 'land' },
      { m: 'ringgal', t: 2, n: 90, place: 'web' },
      { m: 'barredgal', t: 2, n: 110, place: 'web' },
      { m: 'knot', t: 3, n: 30, place: 'web' },
    ],
    foes: { chaser: 1, shooter: 1, charger: 1, mine: 0.6, swarm: 0.6 },
    mid: { id: 'mirror', name: '万象鏡', sub: 'すべてを映す 最後の門', hp: 6, r: 4.7, speed: 4, pat: ['beam', 'spiral', 'mortar', 'fan'] },
    dragon: { id: 'void', art: 'mu', name: '虚空ノ龍', sub: 'お前が喰わなかった すべて', hp: 7.5, len: 95, girth: 1.15, speed: 19.5, chase: 9, tired: 3.2, rest: 2.3, coil: 3.4, arts: ['lattice', 'fan', 'rush', 'lantern'], spins: true },
  },
];

/** 旅の、最後の世界の番号です。虚空ノ龍の第1・第2の姿とも、この世界で戦います。 */
export const LAST = 5;
// 地区にしかない物を、それぞれの世界に加えます。ward は地区の番号です
STAGES.forEach((q, i) => WARDS[i].forEach((w, ward) => q.types.push(...w.types.map((t) => ({ ...t, ward })))));

/**
 * 無限龍戦の世界です。宇宙を喰い終えた龍だけが着く「果て」を、旅のどの世界よりも広くしたものです。
 * 物は、旅のどの世界よりも多く置きます。ほかの龍も星を吸いこんで育つためです。喰われても、しばらくすると戻ります。世界が入れ替わらず、ふくらんだ体がもとに戻らないため、ふくらみ(swell)を小さくします。
 */
export const MELEE = { ...STAGES[6], id: 'melee', sub: '喰い終えた宇宙の、その先', arena: 640, base: 225, swell: 0.3, foes: { swarm: 1, chaser: 0.9, charger: 0.4, shooter: 0.4 } };

/**
 * 夢幻大蛇と戦う場所です。広さは無限龍戦と同じで、外は、触れても傷つかない、黒い虚無です。
 * 技の予告が埋もれないように、物をまばらに置きます(sparse は、ふつうの世界と比べた数の割合)。
 */
export const ABYSS = { ...STAGES[6], types: STAGES[6].types.filter((t) => t.ward === undefined), sparse: 0.3, id: 'abyss', kanji: '虚空', yomi: 'こくう', sub: '喰われた龍たちの 夢の底', arena: 640, base: 225, swell: 0.3, look: 7, foes: {} };
/** 夢幻大蛇と戦う場所の、世界の番号です。 */
export const DEEP = LAST + 1;

/** 川の中心線のX座標です。町の地面のシェーダーと同じ式を使います。@param {number} z @returns {number} */
export const riverX = (z) => 46 + Math.sin(z * 0.035) * 16 + Math.sin(z * 0.011 + 1) * 10;
/** 島の数の上限です。海の地面のシェーダーと同じ値を使います。 */
export const ISLES = 56;
/** 惑いの星々の軌道の間隔です。地面のシェーダーと同じ値を使います。 */
export const ORBIT = 19;
/** 街区の1辺の長さです。 */
export const BLOCK = [22, 26];

/**
 * 世界の中の物の置き場所を決めます。
 * @param {object} stage 世界の定義 @param {import('./math.js').Rng} rng 乱数
 * @returns {{objs:Array<object>, isles:Array<number[]>, wards:WardMap}} 物の一覧、島の一覧[x,z,r]、地区の配置
 */
export function buildLayout(stage, rng) {
  const A = stage.arena,
    objs = [],
    isles = [],
    grid = new Map(),
    wards = new WardMap(stage.ground, A, rng.range(0, 6.283));
  const cell = 6,
    key = (x, z) => (Math.floor(x / cell) + 2048) * 4096 + Math.floor(z / cell) + 2048;
  // inner があるときは、真ん中をくり抜いた帯の中だけに置きます
  const I = stage.inner || 0;
  if (stage.id === 'isles')
    for (let i = 0; i < 1500 && isles.length < ISLES; i++) {
      const r = isles.length < 9 ? rng.range(22, 30) : rng.range(9, 19),
        a = rng.range(0, 6.283),
        d = Math.sqrt(I * I + rng.next() * ((A - r * 0.6) ** 2 - I * I));
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (isles.every((q) => Math.hypot(q[0] - x, q[1] - z) > q[2] + r + 3) && Math.hypot(x, z) > r + 10) isles.push([x, z, r]);
    }
  const web = [];
  if (stage.ground === 6)
    for (let i = 0; i < 26 * (A / stage.base) ** 2; i++) {
      const a = rng.range(0, 6.283),
        d = Math.sqrt(rng.next()) * A;
      web.push([Math.cos(a) * d, Math.sin(a) * d]);
    }
  /** 近くの物と重ならないかを調べます。 */
  const free = (x, z, r) => {
    const q = Math.ceil((r + 9) / cell);
    for (let i = -q; i <= q; i++)
      for (let j = -q; j <= q; j++) {
        const l = grid.get(key(x + i * cell, z + j * cell));
        if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.86) return false;
      }
    return true;
  };
  const disc = (m = 4) => {
    const a = rng.range(0, 6.283),
      d = Math.sqrt(I * I + rng.next() * ((A - m) ** 2 - I * I));
    return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0, 6.283)];
  };
  const B = BLOCK[stage.ground] || 24,
    isRoad = (v) => {
      const f = ((v % B) + B) % B;
      return Math.min(f, B - f) < (stage.id === 'city' ? 3.4 : 2.6);
    };
  const wet = (x, z, m = 5.5) => stage.id === 'town' && Math.abs(x - riverX(z)) < m;
  const plaza = (x, z) => Math.hypot(x, z) < 13;
  const place = {
    any: () => disc(),
    land: () => {
      const a = rng.range(0, 6.283),
        d = rng.range(A * 0.38, A * 0.86);
      return [Math.cos(a) * d, Math.sin(a) * d, rng.pick([0, 1.57, 3.14, 4.71])];
    },
    scatter: () => {
      const p = disc();
      return isRoad(p[0]) || isRoad(p[1]) || wet(p[0], p[1], 7) || plaza(p[0], p[1]) ? null : p;
    },
    street: () => {
      const p = disc();
      const side = rng.next() < 0.5,
        o = rng.pick([-1, 1]) * (stage.id === 'city' ? 1.4 : 2.5);
      if (side) {
        p[0] = Math.round(p[0] / B) * B + o;
        p[2] = 1.5708;
      } else {
        p[1] = Math.round(p[1] / B) * B + o;
        p[2] = 0;
      }
      return wet(p[0], p[1]) ? null : p;
    },
    block: () => {
      const p = disc();
      if (isRoad(p[0]) || isRoad(p[1]) || wet(p[0], p[1], 8) || plaza(p[0], p[1])) return null;
      const fx = Math.abs(((((p[0] / B) % 1) + 1.5) % 1) - 0.5),
        fz = Math.abs(((((p[1] / B) % 1) + 1.5) % 1) - 0.5);
      p[2] = fx < fz ? 1.5708 : 0;
      return p;
    },
    row: () => {
      const p = disc(),
        v = rng.next() < 0.5,
        o = rng.pick([-1, 1]) * rng.range(5, 5.6);
      if (v) {
        p[0] = Math.round(p[0] / B) * B + o;
        p[2] = o > 0 ? 1.5708 : -1.5708;
        if (isRoad(p[1])) return null;
      } else {
        p[1] = Math.round(p[1] / B) * B + o;
        p[2] = o > 0 ? 3.1416 : 0;
        if (isRoad(p[0])) return null;
      }
      return wet(p[0], p[1], 8) || plaza(p[0], p[1]) ? null : p;
    },
    core: () => {
      const p = place.block();
      return p && Math.hypot(p[0], p[1]) < A * (0.35 + rng.next() * 0.55) ? p : null;
    },
    gate: () => {
      const z = Math.round(rng.range(-A, A) / B) * B,
        x = rng.range(-A * 0.8, A * 0.8);
      return wet(x, z, 8) ? null : [x, z, 1.5708];
    },
    rail: () => {
      const p = disc();
      p[1] = Math.round(p[1] / (B * 2)) * B * 2 + B * 0.5;
      p[2] = 0;
      return p;
    },
    sea: () => {
      const p = disc();
      return isles.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < q[2] + 2) ? null : p;
    },
    isle: () => {
      const q = rng.pick(isles),
        a = rng.range(0, 6.283),
        d = Math.sqrt(rng.next()) * q[2] * 0.86;
      return [q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d, rng.range(0, 6.283)];
    },
    islec: () => {
      const q = rng.pick(isles.slice(0, 30));
      return [q[0] + rng.range(-3, 3), q[1] + rng.range(-3, 3), rng.range(0, 6.283)];
    },
    belt: () => {
      const a = rng.range(0, 6.283),
        d = A * rng.pick([0.36, 0.62, 0.9]) + (rng.next() + rng.next() - 1) * 13;
      return [Math.cos(a) * d, Math.sin(a) * d * 0.94, rng.range(0, 6.283)];
    },
    orbit: () => {
      const k = 1 + Math.floor(Math.sqrt(rng.next()) * Math.floor((A - 20) / ORBIT)),
        a = rng.range(0, 6.283),
        d = 14 + k * ORBIT + (k === 3 ? rng.range(-7, 7) : rng.range(-3.4, 3.4));
      return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0, 6.283)];
    },
    arm: () => {
      if (rng.next() < 0.2) return disc();
      const d = 10 + Math.pow(rng.next(), 0.75) * (A - 14),
        a = rng.int(4) * 1.5708 + d * 0.026 + (rng.next() + rng.next() - 1) * 0.42;
      return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0, 6.283)];
    },
    web: () => {
      if (rng.next() < 0.14) return disc();
      const a = rng.pick(web);
      let b = null,
        bd = 1e9;
      for (let i = 0; i < 6; i++) {
        const c = rng.pick(web),
          dd = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (c !== a && dd < bd) {
          bd = dd;
          b = c;
        }
      }
      const t = rng.next(),
        w = 5;
      return [a[0] + (b[0] - a[0]) * t + rng.range(-w, w), a[1] + (b[1] - a[1]) * t + rng.range(-w, w), rng.range(0, 6.283)];
    },
  };
  const many = ((A * A - I * I) / stage.base ** 2) * (stage.sparse || 1);
  const order = stage.types.map((t, i) => [t, i]).sort((a, b) => b[0].t - a[0].t);
  for (const [t, ti] of order) {
    const T = TIER[t.t];
    const n = Math.round(t.n * many);
    let made = 0,
      miss = 0;
    // patience があるときは、置ける所が残っていない物を、続けて外れた時点であきらめます(作る時間を短くするためです)
    for (let tries = 0; made < n && miss++ < (stage.patience || 1e9) && tries < n * (t.ward === undefined ? 26 : 90); tries++) {
      const p = place[t.place]();
      if (!p) continue;
      // 地区の物は、その地区の中だけに置きます
      if (t.ward !== undefined && wards.at(p[0], p[1]) !== t.ward) continue;
      const d = Math.hypot(p[0], p[1]);
      if (d > A - T.size * 0.5 || d < I) continue;
      if (t.t >= 3 && d < 15 + T.size) continue;
      if (stage.id === 'solar' && d < 16) continue;
      const sc = rng.range(0.82, 1.22),
        r = T.size * sc * (t.m === 'lantern' || t.m === 'car' ? 0.7 : 1);
      if (!free(p[0], p[1], r)) continue;
      const o = { x: p[0], z: p[1], rot: p[2], sc, r, ti, tier: t.t, hp: T.hp, max: T.hp, mass: T.mass * sc, st: 0 };
      objs.push(o);
      const k = key(o.x, o.z);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(o);
      made++;
      miss = 0;
    }
  }
  return { objs, isles, wards };
}

/** 虚空ノ龍と戦う広い舞台の、物の置き方です。inner は、ふだんの世界の外側から始めるための内側の半径、arena は外側の半径、sparse は数の割合です。 */
const WILDS = { inner: 380, arena: 1280, sparse: 0.1, patience: 300 };

/**
 * 最後の世界の外側に、まばらに広がる物の置き場所を決めます。ふだんは端の外にあって見えず、虚空ノ龍と戦う広い舞台で現れます。
 * 世界の満ち具合には数えません。
 * @param {import('./math.js').Rng} rng 乱数 @returns {object[]} 物の一覧
 */
export function buildWilds(rng) {
  const q = STAGES[LAST],
    types = q.types.map((t) => (t.ward === undefined && t.t < 5 ? { ...t, place: 'any' } : { ...t, n: 0 }));
  return buildLayout({ ...q, ...WILDS, types }, rng).objs;
}
