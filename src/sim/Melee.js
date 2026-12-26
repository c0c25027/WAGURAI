import { inPoly } from './math.js';
import { Rival } from './Rival.js';
import { STAGES, LAST } from './stages.js';
import { FORMS, lookOf } from './upgrades.js';
import { Ago, Kage, Kaze, Kori } from './TrueArts.js';

/** 始まりの、場にいる龍・小龍(技のない雑魚の龍)・ボス(強くなった界の龍)の数です。 */
export const RIVALS = 15;
export const MINNOWS = 12;
export const LORDS = 2;
/**
 * 時間がたつほど、戦いがふくらむ速さです。始めは double 秒ごとに、あとから現れる龍の長さの下限が2倍になります。
 * 倍になる間隔そのものも縮み、urge 秒で2分の1、その2倍の時間で3分の1になります。後半ほど、伸び方が急になります。
 * double 秒ごとに、上限の数は more ずつ増え(most まで)、現れる間隔は fast 倍に縮みます。
 */
export const TIDE = { double: 40, urge: 90, fast: 0.8, more: { rival: 0.5, small: 1, lord: 0.15 }, most: { rival: 18, small: 20, lord: 3 } };
/** いなくなった龍・ボス・小龍を、上限の数まで戻す間隔です(秒)。low は、時間がたっても、これより短くはならない間隔です。 */
export const POP = { rival: 45, lord: 120, small: 8, low: { rival: 8, lord: 30, small: 2 } };
/** 龍戦を始めてから、当たっても倒れない秒数です。 */
const GRACE = 5;
/**
 * 長さです。龍戦の記録は、この数字だけで競います。上限はありません。
 * 自分は start から始まります。ほかの龍は start から top までのどこかの長さで現れます。mean は、その平均、half は、桁での平均です。
 * hp は、体力の倍率が1になる長さ、most は、数える長さの上限です(数の表し方の限りを超えないようにします)。
 */
export const LEN = { start: 1, top: 100, mean: 21.5, half: 10, hp: 10, most: 1e280 };
/**
 * 長さの数字を、見た目の体の大きさに変える値です。vast は長さの倍率の上限、fat は太さの倍率の上限、far と wide は、上限に近づく速さ(桁の数)です。
 * 体が長すぎると、画面に収まらず、形の計算も重くなります。そのため、長さは早めに落ち着かせ、太さはそのあとも太り続けさせます。
 * 上限へなめらかに近づくため、桁が上がるほど育ち、急に止まることはありません。
 */
export const SHAPE = { vast: 4, far: 3.4, fat: 4.4, wide: 7 };
/**
 * まわりの世界が、1段ずつ縮んで見える仕組みです。at は、段が上がる長さの桁、step は1段の割合です。
 * 計算では、世界はそのままで、龍たちとカメラの側を大きくします。
 */
export const LAND = { at: [1, 2, 3, 5, 7, 10, 14, 20], step: 0.12 };
/**
 * 自分の龍が喰った量の、数え方です。rate は、時間とともに長くなるほかの龍に、囲みつづければ追いつけるように決めた倍率です。
 * most は、1回の輪で数える量の上限です。喰った物は腹にたまり(full まで)、fast の速さで長さに変わります。技で続けて喰っても、伸びが暴れないようにするためです。
 */
const EAT = { rate: 3, most: 600, full: 32, fast: 1.6 };
/**
 * 虚空ノ龍の、伸びやすさの倍率です。体の長さと太さは、ほかの龍と同じ決まりで変わり、伸びる速さだけが、少し上です。
 * pace は、伸びる速さの上限と、龍を倒したときの伸びに掛けます。eat は、喰った量に掛けます。
 * 泳ぐのが遅く、同じ時間に囲める回数が少ないため、実際に遊んだときの伸びが、ほかの龍を少し上回るように決めています。
 */
export const EAGER = { pace: 1.3, eat: 24 };
const EVEN = { pace: 1, eat: 1 };
/**
 * ほかの龍が、頭のまわりの星を吸いこむときの値です。吸った星の量だけ伸びるため、星の多い所にいる龍ほど、早く大きくなります。
 * every は調べる間隔(秒)、near と wide は吸いこむ広さ(near + wide×太さ)、most は1度に吸う数、rate は量の倍率、own は龍ごとの速さの幅です。
 */
const SIP = { every: 0.25, near: 2.5, wide: 3, most: 10, rate: 1.3, own: [0.6, 1.4] };
/** 龍を倒したときに、伸びる長さです。相手の長さに対する割合で、撃破ポイントが多いほど、さらに増えます。 */
const PREY = { rival: 0.25, lord: 0.6, small: 0.05 };
/** 撃破ポイントです。相手が持っていたポイントも、すべて奪います。 */
export const WORTH = { rival: 100, lord: 300, small: 1 };
/**
 * 撃破ポイントによる、長さの伸びの倍率です。100で約1.6倍、300で約2.3倍、1000で約3.6倍、3000で5倍になります。
 * 伸びは掛け算で効くため、ポイントの少ない龍は、多い龍との差を縮められず、置いていかれます。
 * @param {number} p 撃破ポイント @returns {number}
 */
export const buffOf = (p) => 1 + Math.log2(1 + p / 200);
/**
 * 2匹の龍の、撃破ポイントの差による、傷の大きさの倍率です。ポイントの多い龍は少ない龍を深く傷つけ、少ない龍の攻撃は、ほとんど効きません。
 * @param {number} mine 攻撃した龍のポイント @param {number} yours 攻撃された龍のポイント @returns {number} 0.25〜4
 */
export const edgeOf = (mine, yours) => Math.max(0.25, Math.min(4, buffOf(mine) / buffOf(yours)));
/** 長さの比を、上限へなめらかに近づく倍率に変えます。1より小さい比は、その分だけ小さくします。@param {number} r 長さの比 @param {number} top 上限 @param {number} pace 近づく速さ(桁) @returns {number} */
const shaped = (r, top, pace) => {
  const d = Math.log10(Math.max(r, 1e-9));
  return d < 0 ? Math.pow(10, (d * (top - 1)) / pace / Math.LN10) : 1 + (top - 1) * (1 - Math.exp(-d / pace));
};
/** その段での、龍たちとカメラの大きさの倍率です。@param {number} tier 段(tierOf) @returns {number} 1以上 */
export const landOf = (tier) => 1 + LAND.step * tier;
/** 見た目の体の長さの倍率です。長さの数字に上限はありませんが、体は、世界に収まる大きさまでにします。@param {number} len 長さ @param {number} [unit] 倍率が1になる長さ @returns {number} */
export const spanOf = (len, unit = LEN.start) => shaped(len / unit, SHAPE.vast, SHAPE.far);
/** その長さでの、縮んで見える世界の段です。@param {number} len 長さ @returns {number} 0〜LAND.at の数 */
export const tierOf = (len) => LAND.at.filter((n) => Math.log10(len / LEN.start) >= n - 1e-9).length;
/**
 * 喰った量を、長さの伸びに変える値です。need だけ喰うと、長さは e の base 乗(約2倍)になります。喰うたびに掛け算で伸びるため、桁がどんどん上がります。
 * urge 秒たつごとに、伸びる力(掛け算の指数)が、始まりの1つ分ずつ強くなります。後半ほど急に伸び、短いままの龍は置いていかれます。
 */
const RISE = { need: 420, base: 0.8, urge: 90 };
/** 喰った量だけ、長さを何倍にするかです。@param {number} m 喰った量 @param {number} t 始まってからの秒数 @returns {number} 1以上 */
export const riseOf = (m, t) => Math.exp((RISE.base * (1 + t / RISE.urge) * Math.max(0, m)) / RISE.need);
/**
 * 長さが10倍になるごとに変わる、能力値の割合です。短い龍は小回りがきき、長い龍は、速く、強く、遠くまで届きます。
 * pack は、ほかの龍の泳ぐ速さに使う割合、most は、数える桁の上限です。
 */
export const SCALE = { speed: 0.045, turn: -0.03, power: 0.28, roar: 0.12, magnet: 0.2, stamina: 0.1, artPow: 0.2 };
const DIGIT = { pack: 0.045, most: 12, step: 0.1 };
/** 長さの桁です。始まりの長さで0、10倍になるごとに1増えます。@param {number} len 長さ @returns {number} */
export const digitOf = (len) => Math.min(DIGIT.most, Math.max(0, Math.log10(len / LEN.start)));
/** その長さでの、能力値の倍率です。@param {string} k 能力値 @param {number} len 長さ @returns {number} */
export const boostOf = (k, len) => 1 + SCALE[k] * digitOf(len);
/** 長さを、体の太さの倍率に変えます。長さが落ち着いたあとも、世界が縮むのに合わせて太り続けます。@param {number} len 長さ @param {number} [unit] 倍率が1になる長さ @returns {number} */
export const thickOf = (len, unit = LEN.start) => shaped(len / unit, SHAPE.fat, SHAPE.wide);
/**
 * 敵の龍が、ふつうの龍(自分を含む)の攻撃を受けたときの、縮み方です。least は、これより短くはならない割合(いちばん長かったときと比べて)です。
 * loop は、輪や技の傷の大きさ(体力に対する割合)を、失う長さの割合に変える倍率、most は、1度に失う割合の上限です。
 */
export const SCAR = { least: 0.2, loop: 0.6, most: 0.6 };
/**
 * あとから現れる龍の長さです。はじめは1〜100(LEN の start〜top)で、時間とともに伸びる倍率(TIDE)か、残っている龍の平均の伸びの、大きいほうを掛けます。small は、小龍の幅です。
 * giant の割合で、いちばん長い龍の over 倍の「大物」が現れ、同じ龍が1位のままになるのを防ぎます。
 */
const SPAWN = { small: [0.4, 1.6], giant: 0.07, over: [1.1, 1.4] };
/** 龍どうしの争いです。値は、相手が失う長さの割合です。gnaw は、絡み合う間の1秒あたり、near はその距離、coil は体の一部を囲んだとき、art は技に巻き込んだとき、lord は、絡み合う相手がボスのときの倍率です。 */
const FIGHT = { gnaw: 0.019, near: 20, coil: 0.25, art: 0.1, lord: 2.5 };
/** 自分の龍から、この距離より遠い所の争いでは、技を場に出さず、gnaw だけで進めます(大きさ1のときの距離)。画面に映らないためです。 */
const SCENE = 125;
/** 長い龍でも、囲む・囲まれる・相手のまわりを回る動きに使うのは、頭からこの長さまでです(大きさ1のときの長さ)。 */
const FRONT = 120;
/** ほかの龍を狙っている間の、技のたまる速さです(自分を狙っているときが1)。 */
const HUSH = 0.5;
/** 始まりの、技がゆっくりたまる長さを決める秒数です。この半分の時間で、ふつうの速さになります。 */
const WARM = 120;
/** 加速ですり抜けられない龍(虚空ノ龍)を狙うとき、まわりを回る輪を広げる倍率です。体のすき間から、抜け出せるようにします。 */
const ROOM = 1.6;
/** 龍が狙う相手を選び直す間隔と、ボスが選び直す間隔です(秒)。 */
const MARK = { rival: 2.5, lord: 12 };
/** 同じ龍が、自分の龍を続けて狙う秒数(on)と、そのあと狙わない秒数(off)です。coil は、囲み返してから、次に囲むまでの間の倍率、calm は、始まってから、ボスのほかには狙われない秒数、ease は、ボスに狙われる見込みが、ほかの龍と同じになるまでの秒数、crowd は、同時に狙う龍が1匹増えるまでの秒数です。 */
const HUNT = { on: 9, off: 13, coil: 2.2, calm: 40, ease: 150, crowd: 75 };
/** ボスの体の大きさと、技の範囲の倍率です。catch は、体のこの割合を囲めば、傷を負わせられる値、vast は、伸びたあとの、長さと太さの倍率の上限です。 */
const LORD = { wide: 3, len: 3.45, girth: 3.36, catch: 0.14, vast: 1.6 };
/** ボスを倒したときの力です。t は続く秒数、pace は、自動で出る攻撃の間隔の倍率です。 */
export const BOON = { t: 60, pace: 0.6 };
/** 遠くの龍は、争う相手の所まで速く泳ぎます。far より遠いと、速さが fast 倍になります。 */
const TREK = { far: 130, fast: 1.8 };
/** 始まりの場所です(世界の半径に対する割合)。ボスのいる中央から離します。 */
export const HOME = 0.6;
/** 無限龍戦では選べない力です。鱗がないためです。 */
export const BANNED = new Set(['scale', 'edge', 'gekirin']);
/** 喰われた物が戻るまでの秒数です。 */
const REGROW = 14;
/** 物が戻るのを待つ、龍からの距離です。目の前で急に現れないようにします。 */
const SHY = 74;

/** 争う龍の、始まりの長さのときの体の長さと、泳ぐ速さです。選べる龍の能力値(FORMS の mod)を掛けて、自分で選んだときと同じ癖にします。 */
const BODY = { len: 60, speed: 17 };
/**
 * はじめの5体が、敵として出るときの太さ・体力・技です。技は、自分で選んだときのスペースの技とパッシブスキルから取ります。
 * 界の龍の技は、stages.js の定義を使います。
 */
const BUILD = {
  gold: { girth: 0.95, hp: 2.6, arts: ['howl', 'rush'] },
  jade: { girth: 0.82, hp: 2, arts: ['gale', 'express'] },
  white: { girth: 0.95, hp: 2.8, coil: 3.4, arts: ['frost', 'rush'] },
  crimson: { girth: 1.15, hp: 3.2, arts: ['jaw', 'rush'] },
  // 幻龍です(内部の名前が void です。虚空ノ龍は d_void で、龍戦には出ません)
  void: { girth: 0.9, hp: 2.6, coil: 3.4, arts: ['shade', 'fan'] },
};
/** 小龍です。技もパッシブスキルも持たず、ただ泳ぎ、体の輪で囲もうとするだけの、雑魚の龍です。色は、この中から選びます。 */
export const MINNOW = {
  id: 'minnow',
  name: '小龍',
  sub: '名もない、小さな龍',
  small: true,
  girth: 0.62,
  hp: 0.5,
  len: 46,
  speed: 17.5,
  chase: 9,
  tired: 3,
  rest: 9,
  coil: 5,
  arts: [],
  looks: [
    { body: 0x7f8ea6, fin: 0x3d4a63, glow: [0.35, 0.45, 0.7] },
    { body: 0xa39a86, fin: 0x5c4f3a, glow: [0.7, 0.55, 0.35] },
    { body: 0x86a08c, fin: 0x3b5645, glow: [0.35, 0.65, 0.45] },
  ],
};

/**
 * 龍戦の龍です。自分の龍も、ほかの龍も、同じように獲物にします。
 * 技は、狙っている相手へ出します。範囲にいれば、狙っていない龍にも当たります。
 * ふつうの龍には、体力がありません。ほかの龍や自分の龍の攻撃を受けると、短く、細くなります。倒れるのは、体を丸ごと囲まれたときと、ボスの攻撃を受けたときだけです。
 * 別の龍を倒すと、その龍の撃破ポイントをすべて奪い、体が長くなります。
 * def.lord が真の龍は、技が増えた強化版の界の龍(ボス)です。体も技の範囲も、旅のときの約3倍です。ほかの龍からは傷を受けません。自分の龍だけが、体力を減らして倒せます。
 * def.small が真の龍は、小龍(技のない雑魚の龍)です。頭を囲むだけで倒せます。
 * どの龍も、頭のまわりの星を吸いこんで大きくなります。
 */
export class MeleeDragon extends Rival {
  /** @param {import('./Game.js').Game} game ゲーム @param {object} def 定義 @param {number} x 位置X @param {number} z 位置Z @param {number} [len] 長さ */
  constructor(game, def, x, z, len = LEN.start) {
    super(game, def, x, z);
    /** 倒した龍の数と、撃破ポイントです。 */
    this.kills = 0;
    this.points = 0;
    /** 倍率が1のときの、体の大きさと体力です。 */
    this.born = { ...this.full, len: def.len, max: this.max };
    /** 伸びる速さの癖です。 */
    this.keen = game.rng.range(...SIP.own);
    /** 次に星を吸いこむまでの秒数です。龍ごとにずらします。 */
    this.sipT = game.rng.next() * SIP.every;
    /** いま狙っている相手と、次に選び直す時刻です。 */
    this.mark = null;
    this.markT = 0;
    /** 自分の龍を狙うのをやめる時刻と、次に狙えるようになる時刻です。 */
    this.huntT = 0;
    this.shun = 0;
    this.len = len;
    /** 体に出ている長さです。縮むときも、少しの間をかけて len に近づきます。 */
    this.seem = len;
    /** これまででいちばん長かったときの長さです。 */
    this.peak = len;
    /** 自分の龍の輪に、体を丸ごと囲まれているかどうかです。 */
    this.whole = false;
    this._fit();
    // 現れたときから、長さに合った体で泳がせます
    this.serpent.reset(x, z, this.dir, this.full.len);
    this.serpent.sample(this.pts.length / 2, this.pts);
  }
  /** いまの長さに合わせて、体の大きさと体力を決めます。体力の割合は変えません。@param {number} [dt] 秒。省くと、すぐに合わせます */
  _fit(dt = Infinity) {
    this.seem += (this.len - this.seem) * (1 - Math.exp(-dt * 6));
    this.peak = Math.max(this.peak, this.len);
    // ボスの体は、もとから大きいため、龍の平均の長さを基準にします
    const lord = this.def.lord,
      unit = lord ? LEN.mean : LEN.start,
      top = lord ? LORD.vast : Infinity,
      k = Math.min(top, spanOf(this.seem, unit)),
      w = Math.min(top, thickOf(this.seem, unit)),
      max = this.born.max * Math.pow(this.len / (lord ? LEN.mean : LEN.hp), 0.25);
    // 世界が縮んで見えるとき(LAND)は、ほかの龍も、自分と同じ割合で大きくします
    this.full.len = this.born.len * k * this.game.d.g;
    this.full.girth = this.born.girth * w;
    this.full.r = this.born.r * w;
    this.hp *= max / this.max;
    this.max = max;
  }
  /** 狙う相手です。相手がいなくなるか、しばらくたつと選び直します。@returns {{x:number,z:number}} */
  _prey() {
    const g = this.game;
    if (!this.mark || this.mark.dead || g.time > this.markT) {
      const was = this.mark;
      if (was === g.d && g.time > this.huntT) this.shun = g.time + HUNT.off;
      this.mark = g.melee.preyOf(this);
      if (this.mark === g.d && was !== g.d) this.huntT = g.time + HUNT.on;
      this.markT = g.time + (this.def.lord ? MARK.lord : MARK.rival);
    }
    return this.mark;
  }
  /** 自分の龍の画面に映るほど、近くにいるかどうかです。@returns {boolean} */
  get onScene() {
    const d = this.game.d;
    return Math.hypot(this.x - d.x, this.z - d.z) < SCENE * d.g * Math.sqrt(this.wide);
  }
  /** 体と技の範囲の倍率です。ボスだけが大きくなります。@returns {number} */
  get wide() {
    return this.def.wide || 1;
  }
  /** @returns {number} 相手のまわりを回るときに使う、体の長さ */
  get lap() {
    return Math.min(this.full.len, FRONT * this.wide * this.game.d.g) * (this.tgt.still ? ROOM : 1);
  }
  /** @returns {Float32Array} 頭の側の体の点。囲む・囲まれるの判定に使います */
  get front() {
    const p = this.serpent,
      most = FRONT * this.wide * this.game.d.g;
    if (p.length <= most) return this.pts;
    if (this.fine?.t !== this.t) {
      this.fine ||= { pts: new Float32Array(this.pts.length) };
      this.fine.t = this.t;
      p.sample(this.pts.length / 2, this.fine.pts, most);
    }
    return this.fine.pts;
  }
  /** 画面の棒に出す、残りの割合です。ボスは体力、ふつうの龍は、いちばん長かったときと比べた長さです。@returns {number} 0〜1 */
  get heft() {
    return this.def.lord ? this.hp / this.max : this.len / this.peak;
  }
  /** 体が丸ごと、輪の内側にあるかどうかを調べます。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @returns {boolean} */
  within(inside) {
    const P = this.pts;
    for (let i = 0; i < P.length; i += 2) if (!inside(P[i], P[i + 1])) return false;
    return true;
  }
  /** 体のどれだけが捕らえられたかです。ボスは体が大きいため、少し囲むだけで傷を負わせられます。@param {Function} inside 内側かを調べる関数 @returns {number} */
  _partly(inside) {
    const u = this.def.lord ? this.bodyIn(inside) : 0;
    return u > LORD.catch ? u : super._partly(inside);
  }
  /** 自分の龍の輪が閉じたときに、どれだけ捕らえられたかを返します。丸ごと囲まれたかどうかも、ここで覚えます。@param {(x:number,z:number)=>boolean} inside 内側かを調べる関数 @param {string} src 輪の種類 @returns {number} 0〜1 */
  caught(inside, src) {
    const part = super.caught(inside, src);
    this.whole = part > 0 && (src === 'loop' || src === 'tail') && (this.def.small || this.within(inside));
    return part;
  }
  /** これより短くはならない長さです。@returns {number} */
  get least() {
    return Math.max(LEN.start, this.peak * SCAR.least);
  }
  /** 体を短くします。@param {number} share 失う長さの割合 */
  cut(share) {
    if (this.dead || this.len <= this.least) return;
    this.len = Math.max(this.least, this.len * (1 - Math.min(SCAR.most, share)));
  }
  /**
   * 囲まれたときに呼ばれます。ふつうの龍は、丸ごと囲まれると倒れ、そうでなければ縮みます。
   * 飛び散る弾は、この龍が出したものとして数えます。
   * @param {number} dmg 傷の大きさ @param {boolean} [main] 自分の体で閉じた輪なら真
   */
  hit(dmg, main = true) {
    const g = this.game,
      was = g.actor,
      small = !this.def.lord,
      whole = this.whole;
    this.whole = false;
    if (small && dmg>0 && !g.stand.sparing) { this.hp=0; this.dead=true; return; }
    g.actor = this;
    super.hit(small ? 0 : dmg, main);
    g.actor = was;
  }
  /** 自分の龍の技や残環が当たったときの処理です。ふつうの龍は縮みます。@param {number} dmg 傷の大きさ */
  wound(dmg) {
    if (this.def.lord) super.wound(dmg);
    else if(dmg>0){this.hp=0;this.dead=true;}
  }
  /** 1ステップ動かします。体は少しずつ伸び、ほかの龍を狙っている間は、絡み合って傷つけます。@param {number} dt 秒 */
  update(dt) {
    const was = this.wait;
    super.update(dt);
    if (this.wait > was) this.wait *= HUNT.coil;
    if (this.dead) return;
    if ((this.sipT -= dt) <= 0) {
      this.sipT += SIP.every;
      this._sip();
    }
    this._fit(dt);
    const q = this._prey();
    if (q === this.game.d || q.dead || this.tired || this.stagger > 0) return;
    if (Math.hypot(q.x - this.x, q.z - this.z) < FIGHT.near * this.game.d.g) q.gnawed(dt, this);
  }
  /** 頭のまわりの星を吸いこみ、その分だけ伸びます。体が太いほど、広く、大きな星まで吸えます。 */
  _sip() {
    const g = this.game,
      R = (SIP.near + SIP.wide * this.girth) * g.d.g,
      tier = this.girth < 1.3 ? 2 : this.girth < 2.6 ? 3 : 4;
    let n = 0,
      m = 0;
    g.grid.disc(this.x, this.z, R, (o) => {
      if (n >= SIP.most || o.tier > tier) return;
      n++;
      m += o.mass;
      g.drain(o, this.x, this.z);
    });
    if (!n) return;
    this.len = Math.min(LEN.most, this.len * riseOf(m * SIP.rate * this.keen * buffOf(this.points), g.melee.t));
  }
  /** 次の技を出すまでの、時間の進み方です。始めのうちと、ほかの龍を狙っている間は、ゆっくりにします。技が画面に重なりすぎないようにするためです。@returns {number} */
  get calm() {
    return (this.tgt === this.game.d ? 1 : HUSH) * Math.min(1, 0.5 + this.game.melee.t / WARM);
  }
  /** 技を進めます。画面から遠い所では、新しい技を出しません。@param {number} dt 秒 @param {number} to 相手への向き @param {number} dist 相手までの距離 @returns {number|null} 技が泳ぐ速さを決めるときは、その値 */
  _arts(dt, to, dist) {
    if (this.def.small) return null;
    if (!this.art) this.rest += dt * (1 - this.calm);
    return this.art || this.onScene ? super._arts(dt, to, dist) : null;
  }
  /** 固有の技を、決まった間隔で自動で出します。画面から遠い所では、出しません。@param {number} dt 秒 */
  _passive(dt) {
    if (this.onScene) super._passive(dt * this.calm);
  }
  /** 技を、この龍の光の色で場に出します。@param {import('./DragonArts.js').Art} a 技 @param {object} [o] 作ったあとに変える値 */
  _put(a, o = {}) {
    this.game.arts.add(Object.assign(a, { rgb: this.def.look.glow }, o));
  }
  /** 技(金龍の咆哮): 頭から、切れ目のある衝撃波を広げます。@param {number} _to 龍への向き @param {number} sc 速さの倍率 @returns {{done:boolean}} */
  _howl(_to, sc) {
    const g = this.game;
    if (!this.n) {
      this.n = 1;
      g.ringWave(this.x, this.z, 20 * sc, 1.05);
      g.emit('stomp', { x: this.x, z: this.z });
    }
    return { done: this.artT > 0.8 };
  }
  /** 技(翠龍の風渡り): 行く手に、平行な風の線を走らせます。@returns {{done:boolean}} */
  _gale() {
    const g = this.game;
    if (!this.n) {
      this.n = 1;
      const T = g.arts.ahead(0.9, this.tgt),
        a = this.tgt.dir + (this.ai % 2 ? 0.9 : -0.9),
        s = 18 * g.d.g,
        m = this.rage ? 2 : 1;
      for (let i = -m; i <= m; i++) this._put(new Kaze(g, false, 1, { x: T.x - Math.sin(a) * i * s, z: T.z + Math.cos(a) * i * s, a, n: i + m, warn: 1.3 + (i + m) * 0.1 }), { len: 60 * g.d.g });
    }
    return { done: this.artT > 1.4 };
  }
  /** 技(白龍の凍て息): 行く手に氷の柱を扇形に立て、しばらく道を塞ぎます。@returns {{done:boolean}} */
  _frost() {
    const g = this.game;
    if (!this.n) {
      this.n = 1;
      const d = this.tgt,
        s = g.d.g,
        rows = this.rage ? 3 : 2;
      for (let k = 0; k < rows; k++)
        for (let i = 0; i < 3 + k; i++) {
          const a = d.dir + (i - (2 + k) / 2) * 0.62,
            r = (26 + k * 13) * s;
          this._put(new Kori(g, false, 1, { x: d.x + Math.cos(a) * r, z: d.z + Math.sin(a) * r, r: 3.4 * s, warn: 1.2 + k * 0.2, n: k * 4 + i }), { burn: 2.4 });
        }
    }
    return { done: this.artT > 1.4 };
  }
  /** 技(剛龍の噛み砕き): 行く手を先回りして、大きな顎を続けて閉じます。@returns {{done:boolean}} */
  _jaw() {
    const g = this.game;
    if (this.fire <= 0) {
      this.fire = 1;
      this._put(new Ago(g, false, 1, { ...g.arts.ahead(1.1, this.tgt), a: this.tgt.dir + 1.57, r: 10.5 * g.d.g }));
      this.n++;
    }
    return { done: this.n >= (this.rage ? 3 : 2) };
  }
  /** 技(幻龍の影縫い): 影の輪を3つ残して、まわりを呑みます。夢幻大蛇の頭が使うときより、ずっと狭い範囲です。逃げこめる輪が食い違わないように、影は1度に1つしか出しません。@returns {{done:boolean}} */
  _shade() {
    const g = this.game;
    if (!this.n && g.arts.list.some((a) => a.kind === 'kage' && !a.own)) return { done: true };
    if (!this.n) {
      this.n = 1;
      const d = this.tgt,
        s = g.d.g,
        safe = [0, 1, 2].map((i) => ({ x: d.x + Math.cos(d.dir + i * 2.0944) * 21 * s, z: d.z + Math.sin(d.dir + i * 2.0944) * 21 * s, r: 10.5 * s }));
      this._put(new Kage(g, false, 1, { x: d.x, z: d.z, safe }), { r: 30 * s });
    }
    return { done: this.artT > 2.4 };
  }
  /** 遠くの相手へは、速く泳いで向かいます。長い龍ほど、速く泳ぎます。@param {number} dist 相手までの距離 @returns {number} 速さの倍率 */
  _haste(dist) {
    return (dist > TREK.far * this.game.d.g ? TREK.fast : 1) * (this.def.lord ? 1 : 1 + DIGIT.pack * digitOf(this.len));
  }
  /** 別の龍の輪に頭を囲まれたときの処理です。丸ごと囲まれると倒れます。@param {MeleeDragon} by 囲んだ龍 @param {number[]} poly 輪の多角形 */
  coiled(by, poly) {
    this.maul(FIGHT.coil, by, this.def.small || this.within((x, z) => inPoly(x, z, poly)));
  }
  /** 別の龍の攻撃を受けます。ふつうの龍の攻撃なら縮み、ボスの攻撃か、丸ごと囲まれたときは倒れます。ボスは、ほかの龍からは傷を受けません。@param {number} share 失う長さの割合 @param {MeleeDragon} by 相手 @param {boolean} [whole] 丸ごと囲まれたなら真 */
  maul(share, by, whole = false) {
    if (this.dead || this.def.lord) return;
    if(share>0||whole)this._fall(by);
  }
  /**
   * 同じ龍に連続して捕まると噛まれる。すれ違いでは発動しない。
   * @param {number} dt 秒 @param {MeleeDragon} by 相手
   */
  gnawed(dt, by) {
    if (this.dead || this.def.lord) return;
    if(this.biter!==by||this.t-this.biteAt>dt*1.6)this.biteHeld=0;
    this.biter=by;
    this.biteAt=this.t;
    this.biteHeld+=dt;
    if(this.t>1.2&&this.biteHeld>=.65)this._fall(by);
    
  }
  /** 別の龍に倒されます。@param {MeleeDragon} by とどめを刺した龍 */
  _fall(by) {
    this.dead = true;
    this.hp=0;
    /** 自分の龍でない、とどめを刺した相手です。 */
    this.by = by;
    by.claim(this);
  }
  /** とどめを刺した龍の、撃破ポイントを奪います。ボスでなければ、体も長くなります。@param {MeleeDragon} B 倒した龍 */
  claim(B) {
    this.kills++;
    this.points += B.worth;
    this.len = Math.min(LEN.most, this.len + B.meal * buffOf(this.points));
  }
  /** この龍の種類です。撃破ポイントと、倒した者が伸びる長さを決めます。@returns {'lord'|'small'|'rival'} */
  get kind() {
    return this.def.lord ? 'lord' : this.def.small ? 'small' : 'rival';
  }
  /** この龍を倒した者が、伸びる長さです。@returns {number} */
  get meal() {
    return PREY[this.kind] * this.len;
  }
  /** この龍を倒した者が得る、撃破ポイントです。@returns {number} */
  get worth() {
    return WORTH[this.kind] + this.points;
  }
}

/**
 * 無限龍戦の進行役です。15匹の龍と、12匹の小龍と、中央の2体のボスがいる世界で、どこまで長くなれるかを競います。終わりはありません。
 * 時間がたつほど、あとから現れる龍は指数的に長くなり、数が増え、現れる間隔も縮みます(TIDE)。長く生き残るほど、厳しくなります。鱗はありません。
 * 自分は1兆光年、ほかの龍は1〜100兆光年から始まります。短い自分は、星や小さな敵、小龍を喰って伸び、やがて龍を喰います。
 * 競うのは、長さだけです。どんな攻撃でも、1度当たれば終わります。
 * 喰われた物は、しばらくすると元に戻ります。
 */
export class Melee {
  /** @param {import('./Game.js').Game} game ゲーム @param {boolean} [after] 旅から続けたときは真 */
  constructor(game, after = false) {
    this.game = game;
    /** 旅から続けたかどうかです。 */
    this.after = after;
    /** 場にいる龍です。ボスも含みます。 */
    this.list = [];
    this.t = 0;
    /** 自分の長さと、撃破ポイントです。 */
    this.len = LEN.start;
    this.points = 0;
    /** いちばん長かったときの長さです。記録には、これを使います。 */
    this.peak = LEN.start;
    /** 喰って、まだ長さに変わっていない量です。 */
    this.belly = 0;
    /** 能力値に反映ずみの、長さの桁です(digitOf)。 */
    this.digit = 0;
    /** 縮んで見える世界の、いまの段です(tierOf)。 */
    this.tier = 0;
    /** 自分が倒した龍の数(小龍を除きます)と、そのうちのボスの数と、小龍の数です。 */
    this.felled = 0;
    this.minced = 0;
    this.lords = 0;
    /** 長さ1位を続けて守っている秒数と、その最長です。 */
    this.hold = 0;
    this.held = 0;
    /** 次に、龍・ボス・小龍を戻すまでの秒数です。 */
    this.popT = POP.rival;
    this.lordT = POP.lord;
    this.smallT = POP.small;
    /** ボスを倒して得た力です。残りの秒数(t)と、使える技(arts)を持ちます。ないときは null です。 */
    this.boon = null;
    this.began = false;
    this.lordN = game.rng.int(LAST + 1);
    this.bag = [];
    /** 喰われて、戻るのを待っている物です。 */
    this.gone = [];
  }
  /** 手ごわさを表す波の番号です。時間がたつほど増えます。@returns {number} */
  get wave() {
    return Math.min(20, this.t / 45);
  }
  /** 始まってから、数と間隔が何段進んだかです(TIDE)。@returns {number} */
  get turns() {
    return this.t / TIDE.double;
  }
  /** 始まってから、あとから現れる龍の長さが、何度倍になったかです。後半ほど、速く増えます。@returns {number} */
  get tide() {
    return this.turns * (1 + this.t / TIDE.urge / 2);
  }
  /** ある種類の龍の、いまの上限の数です。時間がたつほど増えます。@param {'rival'|'small'|'lord'} kind 種類 @returns {number} */
  cap(kind) {
    return Math.min(TIDE.most[kind], { rival: RIVALS, small: MINNOWS, lord: LORDS }[kind] + Math.floor(TIDE.more[kind] * this.turns));
  }
  /** ある種類の龍が、次に現れるまでの間隔です。時間がたつほど短くなります。@param {'rival'|'small'|'lord'} kind 種類 @returns {number} 秒 */
  gap(kind) {
    return Math.max(POP.low[kind], POP[kind] * Math.pow(TIDE.fast, this.turns));
  }
  /** あとから現れる龍の長さの、始まりと比べた倍率です。残っている龍の平均の伸びと、時間とともに倍になる下限の、大きいほうです。@returns {number} */
  get swell() {
    return Math.min(LEN.most / 1e6, Math.max(this.mean / LEN.half, Math.pow(2, this.tide)));
  }
  /** あとから現れる龍の、平均の長さです。@returns {number} */
  get base() {
    return LEN.mean * this.swell;
  }
  /** 長さの桁に応じて、自分の能力値を変えます。@param {object} st 能力値。書き換えます */
  raise(st) {
    for (const k in SCALE) st[k] *= boostOf(k, LEN.start * Math.pow(10, this.digit));
  }
  /** ボスと小龍を除いた、場にいる龍です。@returns {MeleeDragon[]} */
  get rivals() {
    return this.list.filter((B) => !B.def.lord && !B.def.small);
  }
  /** 場にいる小龍です。@returns {MeleeDragon[]} */
  get minnows() {
    return this.list.filter((B) => B.def.small);
  }
  /** 場にいるボスです。@returns {MeleeDragon[]} */
  get kings() {
    return this.list.filter((B) => B.def.lord);
  }
  /** 自分を含む、残っている龍の長さの、桁での平均です(ボスと小龍を除きます)。飛びぬけて長い1匹に、引っぱられないようにします。@returns {number} */
  get mean() {
    const R = this.rivals;
    return Math.exp((Math.log(this.len) + R.reduce((s, B) => s + Math.log(B.len), 0)) / (R.length + 1));
  }
  /**
   * 長さの順に並べた順位表です。ボスと小龍は入りません。
   * @returns {Array<{name:string,len:number,points:number,me:boolean}>}
   */
  get board() {
    const row = (name, q, me) => ({ name, len: q.len, points: q.points, me });
    return [row(this.game.form.name, this, true), ...this.rivals.map((B) => row(B.def.name, B, false))].sort((a, b) => b.len - a.len);
  }
  /** 自分の順位です。@returns {number} */
  get place() {
    return 1 + this.rivals.filter((B) => B.len > this.len).length;
  }
  /** 自動で出る攻撃の、時間の進み方です。ボスを倒した力がある間だけ、速くなります。@returns {number} 1がふつう */
  get quick() {
    return this.boon ? 1 / BOON.pace : 1;
  }
  /** 自分の龍を狙っているボスです。@returns {MeleeDragon[]} */
  get hunters() {
    return this.list.filter((B) => B.def.lord && B.mark === this.game.d);
  }
  /** 喰った分だけ、自分の体を伸ばします。長躯を育てるほど、撃破ポイントが多いほど、早く伸びます。@param {number} m 喰った量 */
  eat(m) {
    const { eat, pace } = this.eager;
    this.belly = Math.min(EAT.full * this.game.vine * pace, this.belly + m * EAT.rate * eat);
  }
  /** @returns {{pace:number,eat:number}} 伸びやすさの倍率です。虚空ノ龍だけ、1より大きくなります。 */
  get eager() {
    return this.game.form.trait === 'muhen' ? EAGER : EVEN;
  }
  /** 1回に数える、喰った量の上限です。@returns {number} */
  get most() {
    return EAT.most;
  }
  /** 腹にたまった物を、少しずつ長さに変えます。撃破ポイントが多いほど、早く伸びます。@param {number} dt 秒 */
  _digest(dt) {
    const m = this.belly * (1 - Math.exp(-dt * EAT.fast));
    this.belly -= m;
    this.len = Math.min(LEN.most, this.len * riseOf(m * buffOf(this.points), this.t));
    this.peak = Math.max(this.peak, this.len);
  }
  /** 倒した相手の分だけ、長さを伸ばします。@param {number} len 伸びる長さ */
  _grow(len) {
    this.len = Math.min(LEN.most, this.len + len);
    this.peak = Math.max(this.peak, this.len);
  }
  /** 自分の体の長さと太さを、今の長さに近づけます。@param {number} dt 秒 */
  _swell(dt) {
    const g = this.game,
      d = g.d,
      k = 1 - Math.exp(-dt * 2),
      n = digitOf(this.len);
    if (Math.abs(n - this.digit) >= DIGIT.step || (!n && this.digit)) {
      this.digit = n;
      g.st = d.st = g._stats();
    }
    d.grown += (spanOf(this.len) - d.grown) * k;
    d.thick += (thickOf(this.len) - d.thick) * k;
    // 桁が上がるたびに、世界が1段縮んで見えます
    const tier = tierOf(this.len);
    if (tier > this.tier) g.emit('widen', { tier, len: this.len });
    this.tier = tier;
    g.gMul = landOf(tier);
  }
  /**
   * その龍が狙う相手を選びます。いちばん近い相手です。自分の龍を狙う龍が多すぎるときは、ほかの龍を選ばせます。
   * @param {MeleeDragon} me 選ぶ龍 @returns {{x:number,z:number}}
   */
  preyOf(me) {
    if (me.def.lord) return this._quarry(me);
    const d = this.game.d,
      far = (o) => Math.hypot(o.x - me.x, o.z - me.z),
      // 小龍は、数で押し寄せます。ふつうの龍とは別に数えます
      pack = me.def.small ? this.minnows : this.rivals,
      hunt = pack.filter((B) => B !== me && B.mark === d).length,
      most = this.t < HUNT.calm ? 0 : (me.def.small ? 2 : 1) + Math.min(me.def.small ? 8 : 5, Math.floor(this.t / HUNT.crowd));
    let q = hunt >= most || this.game.time < me.shun ? Infinity : .78*far(d),
      best = q < Infinity ? d : null;
    for (const B of this.list) {
      const w = B === me || B.dead || B.def.lord ? Infinity : far(B);
      if (w >= q) continue;
      q = w;
      best = B;
    }
    return best || d;
  }
  /** ボスが狙う相手を選びます。長い龍ほど選ばれやすく、近い龍も少し選ばれやすくします。いちばん長い龍に決まるとは限りません。@param {MeleeDragon} me ボス @returns {{x:number,z:number}} */
  _quarry(me) {
    const g = this.game,
      all = [{ o: g.d, len: this.len }, ...this.rivals.filter((B) => !B.dead).map((o) => ({ o, len: o.len }))];
    let sum = 0;
    // 始まってしばらくは、ボスが自分の龍を選びにくくします。体も技も大きく、育つ前に終わってしまうためです
    const ease = Math.min(1, this.t / HUNT.ease);
    for (const q of all) sum += q.w = q.len * (q.o === g.d ? ease : 1) * (0.35 + 1 / (1 + Math.hypot(q.o.x - me.x, q.o.z - me.z) / 200));
    let r = g.rng.next() * sum;
    return (all.find((q) => (r -= q.w) <= 0) || all[0]).o;
  }
  /**
   * 敵の技の範囲にいる、ほかの龍を傷つけます。同じ技は、1体に1度だけ当たります。
   * @param {{by?:MeleeDragon, bit?:Set<MeleeDragon>}} src 技や弾 @param {(x:number,z:number,B:MeleeDragon)=>boolean} inside 当たる場所かを調べる関数 @param {number} [k] 傷の倍率 @returns {boolean} 当たった龍がいれば真
   */
  graze(src, inside, k = 1) {
    if (!src.by) return false;
    let any = false;
    for (const B of this.list) {
      if (B === src.by || B.dead || B.def.lord || B.t < 1.2 || src.bit?.has(B) || !inside(B.x, B.z, B)) continue;
      (src.bit ||= new Set()).add(B);
      B.maul(FIGHT.art * k, src.by);
      any = true;
    }
    return any;
  }
  /**
   * ボス(強化版の界の龍)が着る色です。ふつうは、その龍を選んだときの2色目のアナザーカラーです。
   * 自分が、その龍の2色目のアナザーカラーで遊んでいるときは、見分けがつくように、アナザーカラーにします。
   * @param {object} form 選べる龍 @returns {number} 色の番号
   */
  lordHue(form) {
    return this.game.wardrobe.pick(form, 2);
  }
  /**
   * 争う龍の一覧(龍と色の組)です。自分と同じ龍の同じ色と、虚空ノ龍は除きます。
   * はじめの龍は2色とも出ます。界の龍は、アナザーカラーの1色だけです(自分や、ボスと重なるときは、いつもの色)。
   * @returns {Array<{form:object,hue:number}>}
   */
  roster() {
    const g = this.game;
    return FORMS.filter((form) => form.trait !== 'muhen').flatMap((form) => {
      const hues = !form.dragon ? [0, 1] : [this.lordHue(form) === 1 ? 0 : g.wardrobe.pick(form, 1)];
      return hues.filter((hue) => form !== g.form || hue !== g.hue).map((hue) => ({ form, hue }));
    });
  }
  /** 次に争う龍を選びます。一覧をひと回りするまで、同じ龍は出ません。@returns {object} 龍の定義 */
  _pick() {
    const g = this.game;
    if (!this.bag.length) this.bag = this.roster();
    const { form, hue } = this.bag.splice(g.rng.int(this.bag.length), 1)[0];
    return this.rivalDef(form.id, hue);
  }
  /** 争う龍の定義を作ります。速さと体力は、いまの波に合わせます。@param {string} id 選べる龍の id @param {number} hue 色の番号 @returns {object} */
  rivalDef(id, hue) {
    const form = FORMS.find((f) => f.id === id),
      look = lookOf(form, hue),
      base = form.dragon || { id: form.id, sub: form.text, chase: 7, tired: 4, rest: 3, ...BUILD[form.id] };
    const { length = 1, speed = 1 } = form.mod;
    return { ...base, name: form.name, look, hue, form: form.id, hp: Math.min(base.hp, 4) * 0.42 * this.tough, len: BODY.len * length, ...this._keen({ ...base, speed: BODY.speed * speed }) };
  }
  /** 波による、泳ぐ速さと、技の間隔です。時間がたつほど速く、間がなくなります。@param {{speed:number,rest:number}} def もとの定義 @returns {{speed:number,rest:number}} */
  _keen(def) {
    const w = this.wave;
    return { speed: def.speed * Math.min(1.4, 1 + w * 0.014), rest: def.rest / (1 + w * 0.05) };
  }
  /** 小龍の定義を作ります。@param {number} hue 色の番号 @returns {object} */
  minnowDef(hue) {
    const { looks, ...def } = MINNOW;
    return { ...def, hue, form: 'minnow', look: looks[hue], speed: this._keen(def).speed };
  }
  /** 波による、体力の倍率です。@returns {number} */
  get tough() {
    const w = this.wave;
    return 1 + w * 0.14 + w * w * 0.012;
  }
  /** 強化版の界の龍を作ります。技に、次の2体の界の龍の技を足します。@param {number} i 界の番号 @returns {object} 龍の定義 */
  lordDef(i) {
    const at = (k) => STAGES[(i + k) % (LAST + 1)].dragon,
      d = at(0),
      form = FORMS.find((f) => f.dragon === d),
      hue = this.lordHue(form);
    return {
      ...d,
      sub: '中央に潜む、強くなった界の龍',
      lord: true,
      at: i,
      look: lookOf(form, hue),
      hue,
      form: form.id,
      hp: (2.6 + Math.min(d.hp, 5) * 0.5) * this.tough,
      len: d.len * LORD.len,
      girth: d.girth * LORD.girth,
      wide: LORD.wide,
      ...this._keen({ ...d, rest: d.rest * 0.8 }),
      coil: 3.4,
      arts: [...new Set([...d.arts, at(1).arts[0], at(2).arts[0]])],
      also: [at(1).art],
      artLv: 2,
    };
  }
  /** 龍戦を始めます。15匹の龍と12匹の小龍を世界じゅうに、2体のボスを中央付近に置きます。始めの数秒は、当たっても倒れません。 */
  open() {
    const g = this.game;
    this.began = true;
    this._fill(true);
    this._spawn(MINNOWS);
    for (let i = 0; i < LORDS; i++) this._throne();
    g.d.inv = Math.max(g.d.inv, GRACE);
    g.emit('round', { n: RIVALS });
  }
  /** いなくなった分の龍を、上限の数まで戻します。@param {boolean} [first] 始まりの龍なら真 */
  _fill(first = false) {
    const g = this.game,
      n = Math.max(0, this.cap('rival') - this.rivals.length),
      swell = first ? 1 : this.swell,
      turn = g.rng.range(0, 6.283);
    for (let i = 0; i < n; i++) {
      const [x, z] = this._place(turn + ((i + g.rng.range(-0.3, 0.3)) / n) * 6.283, 0.32, 0.88),
        giant = !first && g.rng.next() < SPAWN.giant,
        top = Math.max(this.len, ...this.rivals.map((B) => B.len)),
        len = giant ? top * g.rng.range(...SPAWN.over) : LEN.start * swell * Math.pow(LEN.top / LEN.start, g.rng.next()),
        B = this.add(this._pick(), x, z, len);
      if (!giant) continue;
      /** 1位より大きく生まれた「大物」かどうかです。 */
      B.giant = true;
      g.emit('giant', { B, def: B.def, x, z, len });
    }
    if (!first && n) g.emit('pop', { n });
  }
  /** 小龍を加えます。上限の数は超えません。@param {number} n 数 */
  _spawn(n) {
    const g = this.game,
      [low, high] = SPAWN.small;
    for (let i = Math.min(n, this.cap('small') - this.minnows.length); i > 0; i--) {
      const [x, z] = this._place(g.rng.range(0, 6.283), 0.1, 0.92);
      this.add(this.minnowDef(g.rng.int(MINNOW.looks.length)), x, z, LEN.start * this.swell * g.rng.range(low, high));
    }
  }
  /** ボスを1体、中央付近に置きます。体の大きさは、いまの龍の平均に合わせます。 */
  _throne() {
    const g = this.game,
      [x, z] = this._place(g.rng.range(0, 6.283), 0.04, 0.2),
      def = this.lordDef(this.lordN++ % (LAST + 1)),
      B = this.add(def, x, z, this.base);
    if (this.t > 1) g.emit('rival', { def, x, z, B, lord: true });
  }
  /** 現れる場所を選びます。自分の目の前は避けます。@param {number} a 中心からの向き @param {number} low 中心からの距離の下限(世界の半径に対する割合) @param {number} high その上限 @returns {[number,number]} 位置 */
  _place(a, low, high) {
    const g = this.game,
      A = g.stage.arena;
    let x = 0,
      z = 0;
    for (let k = 0; k < 20; k++) {
      const r = A * g.rng.range(low, high),
        w = a + g.rng.range(-1, 1) * k * 0.2;
      x = Math.cos(w) * r;
      z = Math.sin(w) * r;
      if (Math.hypot(x - g.d.x, z - g.d.z) > 95 * g.d.g) break;
    }
    return [x, z];
  }
  /** 龍を1体加えます。@param {object} def 定義 @param {number} x 位置X @param {number} z 位置Z @param {number} [len] 長さ @returns {MeleeDragon} */
  add(def, x, z, len) {
    const B = new MeleeDragon(this.game, def, x, z, len);
    this.list.push(B);
    return B;
  }
  /** 物が喰われたことを覚えます。@param {object} o 物 */
  lost(o) {
    this.gone.push({ o, at: this.t + REGROW });
  }
  /** 1ステップ進めます。@param {number} dt 秒 */
  step(dt) {
    if (!this.began) this.open();
    this.t += dt;
    if(this.began && this.rivals.length<11)this.popT=Math.min(this.popT,.45);
    if ((this.popT -= dt) <= 0) {
      this.popT += this.gap('rival');
      this._fill();
    }
    if ((this.lordT -= dt) <= 0) {
      this.lordT += this.gap('lord');
      for (let n = this.kings.length; n < this.cap('lord'); n++) this._throne();
    }
    if ((this.smallT -= dt) <= 0) {
      this.smallT += this.gap('small');
      this._spawn(2 + Math.floor(this.turns));
    }
    for (const B of this.list) {
      if (B.dead) continue;
      // この間に場に出た技と弾は、この龍が出したものです
      this.game.actor = B;
      B.update(dt);
    }
    this.game.actor = null;
    const out = this.list.filter((B) => B.dead);
    if (out.length) {
      this.list = this.list.filter((B) => !B.dead);
      for (const B of out)
        if (B.by) this.game.emit('slain', { x: B.x, z: B.z, B, by: B.by });
        else this._fell(B);
    }
    this.hold = this.place === 1 ? this.hold + dt : 0;
    this.held = Math.max(this.held, this.hold);
    this._digest(dt);
    this._swell(dt);
    this._ebb(dt);
    this._regrow();
  }
  /** 自分の龍が、とどめを刺したときの処理です。相手の撃破ポイントをすべて奪い、体が長くなります。@param {MeleeDragon} B 倒した龍 */
  _fell(B) {
    const g = this.game,
      { lord = false, small = false } = B.def,
      pts = B.worth,
      was = this.len;
    this.points += pts;
    this._grow(B.meal * buffOf(this.points) * this.eager.pace);
    // 小龍は、喰った龍の数にも、魂にも数えません
    if (small) this.minced++;
    else {
      this.felled++;
      g.slain++;
    }
    g.nourish(lord ? 220 : small ? 12 : 90);
    g.emit('felled', { x: B.x, z: B.z, def: B.def, B, lord, small, pts, len: this.len - was });
    if (small) return;
    g.refresh();
    if (!lord) return;
    this.lords++;
    g.pending++;
    this._lend(B.def.art, B);
  }
  /** 倒したボスの技と、攻撃の速さを、決まった時間だけ借ります。続けて倒すと、技は両方使え、残り時間は始めに戻ります。@param {string} k 技 @param {{x:number,z:number}} at 倒した場所 */
  _lend(k, at) {
    const g = this.game,
      b = (this.boon ||= { t: 0, arts: [] });
    b.t = BOON.t;
    if (!b.arts.includes(k)) b.arts.push(k);
    g.arts.lend(k);
    g.emit('learn', { id: k, lv: 1, t: BOON.t, x: at.x, z: at.z });
  }
  /** 借りた力の残り時間を進め、時間がきたら返します。@param {number} dt 秒 */
  _ebb(dt) {
    const b = this.boon;
    if (!b || (b.t -= dt) > 0) return;
    for (const k of b.arts) this.game.arts.drop(k);
    this.boon = null;
    this.game.emit('ebb', { arts: b.arts });
  }
  /** 時間がたった物を、龍から離れた所で元に戻します。1度に戻す数を抑え、重くならないようにします。 */
  _regrow() {
    const g = this.game,
      back = [];
    for (let i = 0; i < 120 && this.gone.length && this.gone[0].at < this.t; i++) {
      const w = this.gone.shift(),
        o = w.o;
      if (Math.hypot(o.x - g.d.x, o.z - g.d.z) < SHY * g.d.g) {
        w.at = this.t + 5;
        this.gone.push(w);
        continue;
      }
      o.st = 0;
      o.hp = o.max;
      o.direct = o.dark = o.toCenter = false;
      g.alive++;
      back.push(o);
    }
    if (back.length) g.emit('regrow', { list: back });
  }
}
