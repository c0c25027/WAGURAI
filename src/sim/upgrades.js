import { STAGES } from './stages.js';

/** 強化1つの段階の上限は、はじめの版(3〜5段)の何倍かです。最後の世界まで、育てきることはありません。 */
const WIDE = 50;
/** 長躯の上限の段階と、そのときに伸びる長さの割合です。どこまでも長くなるのは虚空ノ龍だけなので、ほかの力と違い、早く極まります。 */
const LONG = { max: 6, add: 0.6 };
/** 1度の旅で持てる、強化の種類の数です。 */
export const KINDS = 18;

/**
 * 強化の定義です。どれも「輪を描く」という1つの動作を変えるものに絞っています。
 * base は伸びが大きい段階の数、max は上限、text は段階ごとの説明を返す関数です。
 * base を超えたあとも、伸びはゆるやかになりながら、上限まで続きます(grow)。
 */
export const UPGRADES = Object.fromEntries(
  Object.entries({
    long: { k: '長', name: '長躯', base: 5, max: LONG.max, w: 1.3, text: (l) => `体が伸びる。世界が変わると縮み、喰うと、また伸びる${l >= LONG.max ? '(これで極まる)' : ''}`, tag: '輪' },
    fast: { k: '迅', name: '龍速', base: 4, w: 1, text: () => '速く泳ぎ、鋭く曲がる', tag: '動' },
    power: { k: '噛', name: '大顎', base: 5, w: 1.1, text: () => '輪の力が増す。大きな物も一度で喰える', tag: '力' },
    pull: { k: '引', name: '引環', base: 4, w: 1, text: () => '輪の外まで引きずりこむ', tag: '輪' },
    echo: { k: '残', name: '残環', base: 4, w: 1, text: (l) => `輪が残り、ひと回り大きく${l > 2 ? '二度' : 'もう一度'}閉じる`, tag: '輪' },
    bolt: { k: '雷', name: '雷環', base: 5, w: 1, text: (l) => `輪を閉じると、外の${boltN(l)}体に雷が落ちる`, tag: '術' },
    fire: { k: '炎', name: '炎尾', base: 4, w: 1, text: () => '尾が炎を引く。触れた物は燃え、敵は弱る', tag: '術' },
    frost: { k: '凍', name: '氷環', base: 3, w: 0.8, text: () => '輪を閉じると、まわりの敵と弾が凍る', tag: '術' },
    reflect: { k: '返', name: '弾返', base: 3, w: 0.9, text: () => '囲んだ弾が、味方の火の玉になる', tag: '術' },
    orb: { k: '珠', name: '龍珠', base: 4, w: 1, text: (l) => `${orbN(l)}つの珠が頭をまわり、小さな物を喰い、敵を弱らせる`, tag: '術' },
    meteor: { k: '星', name: '星落', base: 4, w: 1, text: (l) => `輪を2つ閉じるたび、星が${meteorN(l)}つ落ちる`, tag: '術' },
    shadow: { k: '影', name: '影龍', base: 4, w: 0.9, text: () => '影の龍が現れ、ひとりでに輪を閉じる', tag: '術' },
    magnet: { k: '磁', name: '磁鱗', base: 4, w: 0.9, text: () => '小さな物が、頭に吸いこまれる', tag: '力' },
    eye: { k: '眼', name: '龍眼', base: 3, w: 0.8, text: () => '遠くからでも輪が閉じる。閉じる直前に時が遅くなる', tag: '輪' },
    gale: { k: '風', name: '疾風', base: 3, w: 0.8, text: () => '加速が長く続き、加速中に敵を弾く', tag: '動' },
    chain: { k: '連', name: '連環', base: 3, w: 0.9, text: () => '連なりが途切れにくく、伸びやすい', tag: '力' },
    calm: { k: '刹', name: '刹那', base: 3, w: 0.9, text: () => '頭の当たりが小さくなり、危ういときに時がもっと遅くなる', tag: '動' },
    greed: { k: '欲', name: '強欲', base: 3, w: 0.8, text: () => '喰うほど早く育つ', tag: '力' },
    horn: { k: '角', name: '龍角', base: 5, w: 0.9, text: () => '番人と界の龍に負わせる傷が増える', tag: '力' },
    roar: { k: '吼', name: '大技', base: 4, w: 0.8, text: () => 'スペースの技が大きくなり、次までの間が短くなる', tag: '術' },
    scale: { k: '鱗', name: '硬鱗', base: 3, w: 0.5, text: () => '鱗が1枚戻る。割れたあとに守られる時間も延びる', tag: '力' },
    tail: { k: '尾', name: '尾喰', base: 4, w: 0.9, text: () => '尾喰いの輪が強くなり、少し手前でも尾喰いになる', tag: '輪' },
    breath: { k: '息', name: '深息', base: 4, w: 0.8, text: () => '輪を閉じたときに戻る息が増える', tag: '動' },
    wave: { k: '波', name: '波紋', base: 4, w: 0.9, text: () => '輪を閉じると波が広がり、弾を消して敵を弱らせる', tag: '術' },
    thorn: { k: '棘', name: '棘鱗', base: 4, w: 0.8, text: () => '体に触れた敵が弱る', tag: '術' },
    ward: { k: '盾', name: '呑弾', base: 3, w: 0.8, text: () => '体で弾を受けるたびに、息が戻り、少し育つ', tag: '力' },
    crush: { k: '砕', name: '山崩', base: 5, w: 0.9, text: () => '大きな物に加わる力が増す', tag: '力' },
    hunt: { k: '狩', name: '狩人', base: 4, w: 0.8, text: () => '敵を囲んで喰うと、多く育つ', tag: '力' },
    feast: { k: '宴', name: '大宴', base: 4, w: 0.9, text: () => '一度に15より多く囲むと、得る量が増える', tag: '力' },
    art: { k: '技', name: '冴え', base: 4, w: 0.8, text: () => '龍の技が強くなり、間が短くなる', tag: '術' },
    lance: { k: '槍', name: '龍槍', base: 4, w: 0.9, text: (l) => `スペースの技と一緒に、敵を追う光が${lanceN(l)}本飛ぶ`, tag: '術' },
    wisp: { k: '蛍', name: '蛍火', base: 4, w: 0.9, text: (l) => `3秒ごとに、敵を追う光が${lanceN(l) - 1}つ生まれる`, tag: '術' },
    vortex: { k: '渦', name: '渦潮', base: 3, w: 0.9, text: () => '輪を閉じると、外の敵が輪の跡へ引き寄せられる', tag: '輪' },
    heavy: { k: '重', name: '重圧', base: 4, w: 0.8, text: () => '番人と界の龍の動きが鈍る', tag: '術' },
    edge: { k: '背', name: '背水', base: 4, w: 0.7, text: () => '鱗が1枚以下のとき、輪の力が増す', tag: '力' },
    reson: { k: '響', name: '共鳴', base: 4, w: 0.9, text: () => '連なるほど、輪の力が増す', tag: '力' },
  }).map(([id, u]) => [id, { max: u.base * WIDE, ...u }]),
);

/**
 * 段階を、効き目の大きさに変えます。base までは1段ずつ、そこから先は、ゆるやかに増えます。
 * @param {number} l 段階 @param {number} base ゆるやかになる段階 @param {number} [p] 伸び方(0〜1。小さいほど早く頭打ちに近づきます) @returns {number} 効き目
 */
export const grow = (l, base, p = 0.6) => (l <= base ? l : base * Math.pow(l / base, p));
/**
 * 強化を1度選んだあとの段階です。育っているほど、1度に上がる段が増えるため、後半の1枚も効き目を感じられます。
 * 1・2・3・4・6・9・13・19・28・42… と増え、上限には14度ほどで届きます。
 * @param {string} id 強化 @param {number} l 今の段階 @returns {number}
 */
export const nextLv = (id, l) => Math.min(UPGRADES[id].max, l + Math.max(1, Math.floor(l / 2)));
/** 雷の数です。@param {number} l 段階 @returns {number} */
const boltN = (l) => Math.min(40, Math.round(2 + grow(l, 5, 0.5) * 2));
/** 珠の数です。@param {number} l 段階 @returns {number} */
const orbN = (l) => Math.min(8, l <= 4 ? l : 4 + Math.floor((l - 4) / 4));
/** 流星の数です。@param {number} l 段階 @returns {number} */
const meteorN = (l) => Math.min(14, Math.round(1 + grow(l, 4, 0.5)));
/** 敵を追う光の数です。@param {number} l 段階 @returns {number} */
const lanceN = (l) => Math.min(16, Math.round(1 + grow(l, 4, 0.5)));

/** 神化の定義です。need の2つを need 段階まで上げると、選択肢に現れます。 */
export const EVOLVE = {
  blackhole: {
    k: '黒',
    name: '黒環',
    need: [
      ['pull', 3],
      ['long', 3],
    ],
    text: '輪の跡に黒い孔が残り、すべてを吸いつづける',
  },
  tenrai: {
    k: '霆',
    name: '天雷',
    need: [
      ['bolt', 3],
      ['chain', 2],
    ],
    text: '雷が落ちた物から、さらに雷が走る',
  },
  phoenix: {
    k: '鳳',
    name: '鳳凰尾',
    need: [
      ['fire', 3],
      ['gale', 2],
    ],
    text: '全身が燃え、触れた物すべてを喰う',
  },
  mugen: {
    k: '∞',
    name: '無限環',
    need: [
      ['echo', 3],
      ['eye', 2],
    ],
    text: '輪が四たび響き、そのたびに広がる',
  },
  kuyo: {
    k: '曜',
    name: '九曜',
    need: [
      ['orb', 3],
      ['magnet', 2],
    ],
    text: '九つの珠が、広い軌道で世界を削る',
  },
  tentsui: {
    k: '墜',
    name: '天墜',
    need: [
      ['meteor', 3],
      ['power', 3],
    ],
    text: '輪を閉じるたび、巨星が降りそそぐ',
  },
  soryu: {
    k: '双',
    name: '双龍',
    need: [
      ['shadow', 3],
      ['fast', 2],
    ],
    text: '影がもう一匹増え、休みなく輪を描く',
  },
  ryuou: {
    k: '王',
    name: '龍王',
    need: [
      ['roar', 3],
      ['lance', 3],
    ],
    text: 'スペースの技を出すと、まわりの弾がすべて味方の光になって敵へ飛ぶ',
  },
  gekirin: {
    k: '逆',
    name: '逆鱗',
    need: [
      ['scale', 2],
      ['edge', 2],
    ],
    text: '鱗が割れたとき、まわりの物をまるごと喰い、敵を弱らせる',
  },
  kamigui: {
    k: '神',
    name: '神喰',
    need: [
      ['horn', 3],
      ['tail', 3],
    ],
    text: '尾喰いの輪が、番人と界の龍に2倍の傷を負わせる',
  },
  sento: {
    k: '千',
    name: '千燈',
    need: [
      ['wisp', 3],
      ['hunt', 2],
    ],
    text: '敵を囲んで喰うたび、その数だけ敵を追う光が生まれる',
  },
  eikan: {
    k: '永',
    name: '永環',
    need: [
      ['reson', 3],
      ['feast', 2],
    ],
    text: '連なりが途切れても、半分が残る',
  },
};

/**
 * 強化の段階から、能力値を計算します。
 * 動きを変えるもの(速さ・曲がり・当たりなど)は、操作できる範囲に収まるように、強く頭打ちにします。
 * @param {Record<string,number>} lv 強化の段階 @param {object} [meta] 永続の強化(龍脈)の段階 @param {object} [form] 龍の姿 @param {number} [grown] 長躯で伸びる長さのうち、いま出ている割合(0〜1) @returns {object} 能力値
 */
export function computeStats(lv, meta = {}, form = {}, grown = 1) {
  const L = (k, p) => grow(lv[k] || 0, UPGRADES[k].base, p),
    M = (k) => META[k].v(meta[k] || 0),
    rank = k => (meta.dragonSteps || 0) * ({xp:.008,pow:.006,spd:.0025,turn:.0025,chain:.004}[k] || 0),
    f = form.mod || {};
  return {
    length: (1 + LONG.add * Math.pow(Math.min(1, (lv.long || 0) / LONG.max), 0.6) * grown + M('len')) * (f.length || 1),
    speed: (1 + L('fast', 0.3) * 0.08 + rank('spd')) * (f.speed || 1),
    turn: (1 + L('fast', 0.3) * 0.08 + rank('turn')) * (f.turn || 1),
    power: (1 + L('power') * 0.42 + rank('pow')) * (f.power || 1),
    pull: L('pull', 0.4) * 0.13 + M('pull') + (f.pull || 0),
    grab: 1 + L('eye', 0.15) * 0.45 + M('grab'),
    slow: Math.min(4, L('eye', 0.2)),
    echo: lv.mugen ? 4 : lv.echo > 2 ? 2 : lv.echo ? 1 : 0,
    echoPow: 0.45 + L('echo') * 0.14,
    echoScale: 1.16 + L('echo', 0.25) * 0.06 + M('turn'),
    bolt: lv.bolt ? boltN(lv.bolt) : 0,
    fire: L('fire', 0.45),
    frost: L('frost', 0.45),
    reflect: L('reflect') + (f.reflect || 0),
    orb: lv.orb ? orbN(lv.orb) + (lv.kuyo ? 5 : 0) : 0,
    orbPow: 1 + L('orb') * 0.3,
    kuyo: !!lv.kuyo,
    meteor: lv.meteor ? meteorN(lv.meteor) : 0,
    meteorPow: 1 + Math.max(0, L('meteor') - 4) * 0.12,
    shadow: L('shadow', 0.35) + (f.shadow || 0),
    magnet: 2.5 + L('magnet', 0.3) * 1.7 + M('mag'),
    stamina: (1 + L('gale') * 0.35 + M('dash')) * (f.stamina || 1),
    staminaRegen: (1 + L('gale') * 0.25 + M('regen')) * Math.sqrt(f.stamina || 1),
    gale: L('gale'),
    dashInv: Math.min(0.6, 0.22 + L('gale') * 0.06) + M('spd'),
    chainTime: (4.2 + L('chain', 0.4) * 1.4) * (1 + rank('chain')),
    chainGain: 1 + L('chain') * 0.5 + M('xp'),
    hit: Math.max(0.3, (1 / (1 + L('calm', 0.4) * 0.14) / (1 + M('calm'))) * (f.hit || 1)),
    calm: L('calm', 0.4),
    xp: 1 + L('greed') * 0.16 + rank('xp'),
    luck: M('luck'),
    gift: M('gift'),
    slay: (1 + L('horn') * 0.12) * (1 + M('slay')),
    roar: (1 + L('roar', 0.35) * 0.18) * (1 + M('roar')) * Math.sqrt(f.skill || 1),
    roarWait: 1 / (1 + L('roar', 0.4) * 0.14) / Math.sqrt(f.skill || 1) / (1 + M('chain')),
    guard: (1 + L('scale', 0.4) * 0.25) * (1 + M('guard')),
    tailAt: Math.max(0.62, 0.84 - L('tail', 0.35) * 0.02),
    tailPow: (2 + L('tail') * 0.3) * (1 + M('pow')),
    breath: 1 + L('breath') * 0.4,
    wave: L('wave', 0.4),
    thorn: L('thorn'),
    ward: L('ward'),
    crush: 1 + L('crush') * 0.25,
    hunt: 1 + L('hunt') * 0.3,
    feast: L('feast') * 0.1,
    artPow: 1 + L('art') * 0.14,
    artPace: 1 / ((1 + L('art', 0.4) * 0.08) * (1 + M('art'))),
    lance: lv.lance ? lanceN(lv.lance) : 0,
    lancePow: 0.6 + L('lance') * 0.12,
    wisp: lv.wisp ? lanceN(lv.wisp) - 1 : 0,
    wispPow: 0.5 + L('wisp') * 0.12,
    vortex: L('vortex', 0.4),
    heavy: 1 / (1 + L('heavy', 0.4) * 0.07),
    edge: L('edge') * 0.15,
    reson: L('reson') * 0.012,
    blackhole: !!lv.blackhole,
    tenrai: !!lv.tenrai,
    phoenix: !!lv.phoenix,
    tentsui: !!lv.tentsui,
    soryu: !!lv.soryu,
    ryuou: !!lv.ryuou,
    gekirin: !!lv.gekirin,
    kamigui: !!lv.kamigui,
    sento: !!lv.sento,
    eikan: !!lv.eikan,
  };
}

/**
 * その力が、手持ちの力と組んで神化に近づくものかを調べます。
 * @param {string} id 強化 @param {Record<string,number>} lv 現在の段階 @returns {boolean}
 */
const nears = (id, lv) =>
  Object.entries(EVOLVE).some(([k, e]) => !lv[k] && e.need.some(([n, v]) => n === id && (lv[n] || 0) < v) && e.need.some(([n]) => n !== id && lv[n]));

/**
 * 3つの選択肢を作ります。神化できるものがあれば、必ず1つ入れます。
 * 種類が多いため、持っている力と、神化に近づく力を、出やすくします。
 * @param {Record<string,number>} lv 現在の段階 @param {import('./math.js').Rng} rng 乱数 @param {number} n 個数 @param {Set<string>|null} [ban] 出さない力
 * @returns {Array<{id:string,evo:boolean}>} 選択肢
 */
export function rollChoices(lv, rng, n = 3, ban = null) {
  const out = [];
  for (const [id, e] of Object.entries(EVOLVE)) if (!lv[id] && !ban?.has(id) && out.length < 1 && e.need.every(([k, v]) => (lv[k] || 0) >= v)) out.push({ id, evo: true });
  const owned = Object.keys(lv).filter((k) => UPGRADES[k]);
  const pool = Object.entries(UPGRADES)
    .filter(([id, u]) => !ban?.has(id) && (lv[id] || 0) < u.max && (owned.length < KINDS || lv[id]))
    .map(([id, u]) => ({ id, w: u.w * (lv[id] ? 2.4 : 1) * (nears(id, lv) ? 3.5 : 1) }));
  while (out.length < n && pool.length) {
    let r = rng.next() * pool.reduce((s, p) => s + p.w, 0),
      i = 0;
    while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
    out.push({ id: pool[i].id, evo: false });
    pool.splice(i, 1);
  }
  return out;
}

/** 無限龍戦で、何かが手に入る長さの目標です(単位は兆光年)。競うのは大きさだけなので、撃破の数などは条件にしません。stir は裏ボスが目を覚ます1極光年で、自動プレイの測定では、「むずかしい」を3分半ほど生き残ると届きます。glow は虚空ノ龍のアナザーカラーの1垓光年、rare は界の龍の2色目のアナザーカラーの目標で、後の界の龍ほど長くなります(1垓〜10秭光年)。 */
export const MARKS = { stir: 1e36, glow: 1e8, rare: [1e8, 1e9, 1e10, 1e11, 1e12, 1e13] };
/**
 * 界の龍を自分で選んだときの、力(trait)・スペースの技(skill)・色・能力の癖(mod)・アナザーカラー(alt)・2色目のアナザーカラー(rare)です。
 * 敵として出る界の龍も、ここにある色を着ます。どの色を着るかは Wardrobe.js が決めます。
 * awake は、時を止めている間だけ変わる、覚醒したひれと光の色です(虚空ノ龍だけが持ちます)。
 * 色の条件は、ok(その龍での1回の結果を調べます。duel なら龍戦、ほかは旅)か、total(記録の合計。[鍵, 数])で書きます。
 */
const PLAYABLE = {
  hyakuto: {
    type: '灯火',
    skill: 'tourou',
    trait: 'mukaebi',
    body: 0xe6f2c8,
    fin: 0x86c92e,
    glow: [0.7, 1.2, 0.3],
    mod: { turn: 1.18, length: 0.9, speed: 0.97, power: 0.94, hit: 0.95, stamina: 0.9, skill: 1.38 },
    alt: { name: '紅灯', body: 0xfff0e6, fin: 0xff5a36, glow: [1.4, 0.5, 0.25], text: '敵を500体囲んで喰う', ok: (r) => r.kills >= 500 },
    rare: {
      name: '幽玄',
      grand: true,
      rare: true,
      body: 0x2c1240,
      fin: 0xff7ad9,
      glow: [1.5, 0.45, 1.2],
      text: '無限龍戦1回で、長さ1垓光年を超える',
      duel: true,
      ok: (r) => r.length >= MARKS.rare[0],
    },
  },
  tekki: {
    type: '雷撃',
    skill: 'raitei',
    trait: 'taiden',
    body: 0x2a2d36,
    fin: 0xffd91a,
    glow: [1.25, 1, 0.12],
    mod: { speed: 1.12, turn: 0.85, power: 1.2, length: 1.02, hit: 1.22, stamina: 1.15, skill: 0.92 },
    alt: { name: '白銀', body: 0xdfe6ee, fin: 0xff3b5c, glow: [1.4, 0.25, 0.45], text: '尾喰いを40回決める', ok: (r) => r.tails >= 40 },
    rare: {
      name: '赤銅',
      grand: true,
      rare: true,
      body: 0xb4552d,
      fin: 0x2ee6c0,
      glow: [0.25, 1.4, 1.1],
      text: '無限龍戦1回で、長さ10垓光年を超える',
      duel: true,
      ok: (r) => r.length >= MARKS.rare[1],
    },
  },
  uminari: {
    type: '大波',
    skill: 'hikishio',
    trait: 'michishio',
    body: 0x1a3f8f,
    fin: 0xff8a5c,
    glow: [1.25, 0.55, 0.35],
    mod: { length: 1.36, speed: 0.9, turn: 0.92, power: 1.12, hit: 1.05, stamina: 1.25, skill: 1.28 },
    alt: { name: '夕凪', body: 0xf26a4b, fin: 0x2456c8, glow: [0.3, 0.6, 1.5], text: '一度に150を囲む', ok: (r) => r.bestLoop >= 150 },
    rare: {
      name: '深淵',
      grand: true,
      rare: true,
      body: 0x0a0f2b,
      fin: 0x9dff6a,
      glow: [0.6, 1.5, 0.4],
      text: '無限龍戦1回で、長さ100垓光年を超える',
      duel: true,
      ok: (r) => r.length >= MARKS.rare[2],
    },
  },
  hoshikuzu: {
    type: '大技',
    skill: 'hoshifuri',
    trait: 'mitsuboshi',
    body: 0xc77a4e,
    fin: 0x5fe8d6,
    glow: [0.45, 1.1, 1],
    mod: { length: 1.2, speed: 1.08, turn: 1.05, power: 0.76, hit: 0.88, stamina: 1.05, skill: 1.48 },
    alt: { name: '夜空', body: 0x141a4a, fin: 0xffe27a, glow: [1.2, 1.05, 0.5], text: '1つの力を42段まで育てる', ok: (r) => r.topLv >= 42 },
    rare: {
      name: '流星',
      grand: true,
      rare: true,
      body: 0xff5fa8,
      fin: 0xfff07a,
      glow: [1.5, 0.8, 1],
      text: '無限龍戦1回で、長さ1000垓光年を超える',
      duel: true,
      ok: (r) => r.length >= MARKS.rare[3],
    },
  },
  guren: {
    type: '火力',
    skill: 'homura',
    trait: 'okibi',
    body: 0x12357d,
    fin: 0x35b4ff,
    glow: [0.2, 0.7, 1.5],
    mod: { power: 1.45, speed: 1.12, turn: 1.02, length: 0.84, hit: 1.2, stamina: 0.72, skill: 1.32 },
    alt: { name: '桜火', body: 0xffc9dc, fin: 0xff7fc0, glow: [1.4, 0.6, 1], text: '鱗を5枚持ったまま、宇宙を喰い終える', ok: (r) => r.clear && r.scales >= 5 },
    rare: {
      name: '白焔',
      grand: true,
      rare: true,
      body: 0xfff6e8,
      fin: 0xa24bff,
      glow: [1, 0.5, 1.6],
      text: '無限龍戦1回で、長さ1秭光年を超える',
      duel: true,
      ok: (r) => r.length >= MARKS.rare[4],
    },
  },
  tokoyami: {
    type: '重厚',
    skill: 'yamigoromo',
    trait: 'hikarigui',
    body: 0xf4f1ea,
    fin: 0xf0b93a,
    glow: [1.3, 1.05, 0.5],
    mod: { power: 1.55, length: 1.2, speed: 0.9, turn: 0.9, hit: 1, stamina: 0.78, skill: 1.2 },
    alt: { name: '夜光', body: 0x0f5f6e, fin: 0x4ff0e0, glow: [0.3, 1.3, 1.25], text: '4つ神化する', ok: (r) => r.evos >= 4 },
    rare: {
      name: '血月',
      grand: true,
      rare: true,
      body: 0x5c0a16,
      fin: 0xff3b2e,
      glow: [1.6, 0.3, 0.2],
      text: '無限龍戦1回で、長さ10秭光年を超える',
      duel: true,
      ok: (r) => r.length >= MARKS.rare[5],
    },
  },
  void: {
    type: '時空',
    skill: 'tokidome',
    trait: 'muhen',
    body: 0x3b6cff,
    fin: 0xff5fd0,
    glow: [0.7, 0.8, 1.7],
    awake: { fin: 0xffd23c, glow: [1.7, 1.15, 0.2] },
    mod: { length: 0.46, speed: 0.56, turn: 0.74, power: 0.61, hit: 0.94, stamina: 0.2, skill: 1.6 },
    alt: { name: '極光', body: 0x0d3328, fin: 0x2dffb0, glow: [0.1, 1.2, 0.7], awake: { fin: 0xff2f8d, glow: [1.5, 0.2, 0.75] }, text: '無限龍戦で、長さ1垓光年を超える(どの龍でも数えます)', total: ['duelLen', MARKS.glow] },
    rare: {
      name: '曙',
      grand: true,
      rare: true,
      body: 0xffe3b0,
      fin: 0xff9a3c,
      glow: [1.5, 0.95, 0.5],
      awake: { fin: 0x2f6bff, glow: [0.2, 0.6, 1.8] },
      text: '夢幻大蛇を倒す(「むずかしい」の無限龍戦で、長さ1極光年を超えると、題名から挑めます。「むずかしい」の旅で、2色目のアナザーカラーの龍を使ってラスボスに勝っても、戦えます)',
      total: ['truths', 1],
      count: 'hardLen',
    },
  },
};
/**
 * 龍の色を返します。@param {object} form 龍 @param {number} hue 0: ふつうの色、1: アナザーカラー、2: 2色目のアナザーカラー @returns {object} 色(body・fin・glow)
 */
export const lookOf = (form, hue) => [form, form.alt, form.rare][hue] || form;
/** 界の龍の選べる姿を作ります。@param {object} d 敵としての定義 @returns {object} */
const playable = (d) => {
  const { alt, ...p } = PLAYABLE[d.id];
  return { id: `d_${d.id}`, name: d.name, text: d.sub, ...p, grand: true, dragon: d, alt: { ...alt, grand: true } };
};

/**
 * 選べる龍です。trait は、その龍だけの力(DragonTraits.js)、unlock は解放の条件(記録の鍵・値・説明)です。
 * はじめの5体の条件は、どれも違う遊び方で、数回の旅のうちに満たせる値にします。
 * skill は、スペースで出す技(Skills.js)、type は、戦い方を一言で表す名前です。
 * mod は、能力の、金龍との比です。12体で同じ値の組を作らず、それぞれに、はっきりした得意と苦手を付けます。
 * 鍵は、length 長さ・speed 速さ・turn 曲がり・power 輪の力・hit 当たる大きさ(小さいほど避けやすい)・stamina 息・skill 技(広さと間隔)です。
 * alt は、力が同じで色だけが違うアナザーカラー、rare は、さらに難しい条件で選べる2色目のアナザーカラーです。duel が真の条件は、龍戦で満たします。
 * grand が真の色は、演出が豪華になります。
 * ok が真になる旅を、その龍で、「ふつう」か「むずかしい」で終えると選べます。
 * 後ろの7体は界の龍で、一度倒すと選べます。dragon は、もとの定義(stages.js)です。
 */
export const FORMS = [
  {
    id: 'gold',
    type: '万能',
    skill: 'hoko',
    trait: 'kinkan',
    name: '金龍',
    text: '癖のない、はじまりの龍',
    body: 0xf0b040,
    fin: 0xd42416,
    glow: [1, 0.58, 0.2],
    mod: {},
    alt: {
      name: '瑠璃',
      grand: true,
      body: 0x2b5fd0,
      fin: 0xffd36a,
      glow: [0.35, 0.7, 1.4],
      text: '一度も当たらずに、日輪に着く',
      ok: (r) => (r.hitAt ?? r.stage) >= 4,
    },
    rare: {
      name: '日蝕',
      grand: true,
      rare: true,
      body: 0x17111c,
      fin: 0xffb020,
      glow: [1.6, 0.8, 0.2],
      text: '「むずかしい」で、一度も当たらずに、虚空ノ龍に会う',
      ok: (r) => r.diff === 'hard' && (r.hitAt ?? r.stage) >= 6,
    },
  },
  {
    id: 'jade',
    type: '俊敏',
    skill: 'kazewatari',
    trait: 'hayate',
    name: '翠龍',
    text: 'しなやかに曲がり、速い。体は短い',
    body: 0x57d9a0,
    fin: 0x0f7f8f,
    glow: [0.3, 1, 0.66],
    mod: { speed: 1.2, turn: 1.3, length: 0.78, power: 0.88, hit: 0.92, stamina: 1.35, skill: 1.05 },
    unlock: ['bestChain', 5, '5連を決める'],
    alt: {
      name: '山吹',
      grand: true,
      body: 0xf2c230,
      fin: 0x3f8f2a,
      glow: [1.15, 0.95, 0.2],
      text: '8分以内に、宇宙を喰い終える',
      ok: (r) => r.clear && r.time < 480,
    },
    rare: {
      name: '紫電',
      grand: true,
      rare: true,
      body: 0x5a2fc4,
      fin: 0xc9ff3d,
      glow: [0.75, 1.4, 0.25],
      text: '7分以内に、宇宙を喰い終える',
      ok: (r) => r.clear && r.time < 420,
    },
  },
  {
    id: 'white',
    type: '氷結',
    skill: 'itebuki',
    trait: 'hyorin',
    name: '白龍',
    text: '長く、冷たい。凍らせて、大きな輪で巻く',
    body: 0xf3efe6,
    fin: 0x8fb7ff,
    glow: [0.72, 0.85, 1],
    mod: { length: 1.5, speed: 0.95, turn: 0.9, power: 1.12, hit: 1.06, stamina: 1.1, skill: 1.15 },
    unlock: ['bestLoop', 30, '一度に30を囲む'],
    alt: { name: '墨', grand: true, body: 0x2a2c33, fin: 0xb9c4d6, glow: [0.95, 0.95, 1.05], text: '一度に200を囲む', ok: (r) => r.bestLoop >= 200 },
    rare: { name: '緋', grand: true, rare: true, body: 0xc4142e, fin: 0xffffff, glow: [1.5, 0.35, 0.4], text: '一度に350を囲む', ok: (r) => r.bestLoop >= 350 },
  },
  {
    id: 'crimson',
    type: '剛力',
    skill: 'kamikudaki',
    trait: 'hagaku',
    name: '剛龍',
    text: '輪の力が強い。頭が大きく、当たりやすい',
    body: 0xff5a3c,
    fin: 0xffc35a,
    glow: [1, 0.32, 0.16],
    mod: { power: 1.8, hit: 1.3, length: 0.94, speed: 1.02, turn: 0.95, stamina: 0.85, skill: 1.1 },
    unlock: ['kills', 100, '敵を、合わせて100体喰う'],
    alt: { name: '蒼氷', grand: true, body: 0x8fdcff, fin: 0x1c55d8, glow: [0.3, 0.8, 1.5], text: '30連を決める', ok: (r) => r.bestChain >= 30 },
    rare: { name: '碧玉', grand: true, rare: true, body: 0x0e7a5a, fin: 0xffc84a, glow: [0.35, 1.4, 0.7], text: '60連を決める', ok: (r) => r.bestChain >= 60 },
  },
  {
    id: 'void',
    type: '幻惑',
    skill: 'kagenui',
    trait: 'kagezure',
    name: '幻龍',
    text: '影を連れ、弾を喰う',
    body: 0x6a4bff,
    fin: 0xff4fd8,
    glow: [0.55, 0.36, 1],
    mod: { shadow: 1, reflect: 1, pull: 0.12, hit: 0.8, power: 0.8, turn: 1.1, length: 1.05, speed: 1.05, stamina: 1.2, skill: 0.92 },
    unlock: ['tails', 3, '尾喰いを、合わせて3回決める'],
    alt: {
      name: '黄昏',
      grand: true,
      body: 0xff9a4a,
      fin: 0x8a3cff,
      glow: [1.4, 0.6, 0.45],
      text: '一度も当たらずに、宇宙を喰い終える',
      ok: (r) => r.clear && r.hitAt === null,
    },
    rare: {
      name: '白夜',
      grand: true,
      rare: true,
      body: 0xf2f6ff,
      fin: 0x39c8ff,
      glow: [0.5, 1.1, 1.6],
      text: '「むずかしい」で、鱗を5枚持ったまま、宇宙を喰い終える',
      ok: (r) => r.clear && r.diff === 'hard' && r.scales >= 5,
    },
  },
  ...STAGES.map((q) => playable(q.dragon)),
];

/** 魂を1度使うごとに上がる、龍脈の段階の数です。 */
export const META_STEP = 10;
/**
 * 育てはじめの龍脈に上乗せする、効き目です。add は上乗せの上限、over は、上限の約6割に届くまでに魂を使う回数です。
 * 初めの数回は、効き目が前の約2倍になります。倒れたあとの1回目の強化から、違いが分かるようにするためです。
 */
const EARLY = { add: 3.2, over: 2.2 };
/** 龍脈の段階を、回数に変えます。選び直しなど、数で効くものに使います。@param {number} l 段階 @param {number} [p] 伸び方 @returns {number} */
const times = (l, p = 0.6) => Math.pow(l / META_STEP, p);
/**
 * 龍脈の段階を、効き目の大きさに変えます。始めほど大きく伸び、上限まで増えつづけます。
 * @param {number} l 段階 @param {number} [p] 伸び方(小さいほど、早くゆるやかになります) @returns {number}
 */
const vein = (l, p = 0.6) => times(l, p) + EARLY.add * (1 - Math.exp(-l / META_STEP / EARLY.over));
/** 割合を、読める形にします。@param {number} v 割合 @returns {string} */
const pct = (v) => `${(v * 100).toFixed(v < 0.995 ? 1 : 0)}%`;

/**
 * 永続の強化(龍脈)です。旅が終わるたびに得る魂で育てます。魂 cost 個で、段階が META_STEP ずつ上がります。
 * max は上限、p は伸び方(書かないものは 0.6)、v は段階を能力の増え方に変える関数、say は効き目を読める形にする関数です。
 */
export const META = {
  len: { k: '長', name: '長さ', max: 140, cost: 1, v: (l) => Math.min(0.4, vein(l) * 0.05), say: (v) => `体が${pct(v)}長い` },
  pow: { k: "尾", name: "尾の一閃", max: 5000, cost: 1, v: l => 0.7 * Math.log1p(l/10) / Math.log1p(5000/10), say: v => `尾で閉じた輪の威力が${pct(v)}増える` },
  spd: { k: "霞", name: "霞走り", max: 5000, cost: 1, p: 0.42, v: l => 0.16 * Math.log1p(l/10) / Math.log1p(5000/10), say: v => `加速直後の守りが${(v*1000).toFixed(0)}ミリ秒延びる` },
  turn: { k: "波", name: "残響", max: 4000, cost: 1, p: 0.42, v: l => 0.15 * Math.log1p(l/10) / Math.log1p(4000/10), say: v => `残環の広がりに${pct(v)}加算` },
  calm: { k: '刹', name: '見切り', max: 3000, cost: 1, v: (l) => vein(l) * 0.075, say: (v) => `頭の当たりが${pct(1 - 1 / (1 + v))}小さい` },
  guard: { k: '鱗', name: '鱗の守り', max: 4000, cost: 1, v: (l) => vein(l) * 0.1, say: (v) => `割れたあとの守りが${pct(v)}長い` },
  slay: { k: '角', name: '龍殺し', max: 5000, cost: 1, v: (l) => vein(l) * 0.07 + 0.08 * (1 - Math.exp(-l / 15)), say: (v) => `主に負わせる傷が${pct(v)}増える` },
  grab: { k: '環', name: '間合い', max: 3000, cost: 1, p: 0.3, v: (l) => vein(l, 0.3) * 0.21, say: (v) => `輪が${pct(v)}遠くから閉じる` },
  pull: { k: '引', name: '引き', max: 4000, cost: 1, v: (l) => vein(l) * 0.018 + 0.04 * (1 - Math.exp(-l / 15)), say: (v) => `輪の${pct(v)}外まで喰う` },
  mag: { k: '磁', name: '吸引', max: 4000, cost: 1, v: (l) => vein(l) * 0.4, say: (v) => `小物を吸う範囲が${pct(v / 2.5)}広い` },
  dash: { k: '風', name: '息', max: 4000, cost: 1, v: (l) => vein(l) * 0.08, say: (v) => `加速が${pct(v)}長く続く` },
  regen: { k: '息', name: '息継ぎ', max: 4000, cost: 1, v: (l) => vein(l) * 0.08, say: (v) => `息が${pct(v)}早く戻る` },
  roar: { k: '吼', name: '技の伸び', max: 4000, cost: 1, v: (l) => vein(l) * 0.05, say: (v) => `スペースの技が${pct(v)}大きくなる` },
  chain: { k: "鼓", name: "鼓動", max: 4000, cost: 1, v: l => 0.35 * Math.log1p(l/10) / Math.log1p(4000/10), say: v => `固有技の待ち時間が${pct(v/(1+v))}短くなる` },
  art: { k: '技', name: '技の冴え', max: 4000, cost: 1, v: (l) => vein(l) * 0.05, say: (v) => `龍の技の間が${pct(1 - 1 / (1 + v))}短い` },
  xp: { k: "響", name: "連の実り", max: 5000, cost: 1, v: l => 0.8 * Math.log1p(l/10) / Math.log1p(5000/10), say: v => `連による倍率の上乗せが${pct(v)}増える` },
  luck: { k: '再', name: '選び直し', max: 3000, cost: 2, v: (l) => Math.floor(times(l) + 1e-9), say: (v) => `強化を${v}回選び直せる` },
  gift: { k: '生', name: '生まれつき', max: 3000, cost: 2, v: (l) => Math.floor(times(l, 0.45) + 1e-9), say: (v) => `旅の始めに、力を${v}つ選べる` },
};
/** 龍脈を1度育てる価格です。段階が上がっても変わりません。@param {string} id 強化 @returns {number} 魂の数 */
export const metaCost = (id) => META[id].cost;
/** 前の版(1段が大きい形)の段階を、効き目が減らないように、今の段階に直します。@param {string} id 強化 @param {number} l 前の段階 @returns {number} */
export const metaFrom = (id, l) => Math.min(META[id].max, Math.ceil(Math.pow(l, 1 / (META[id].p || 0.6))) * META_STEP);
