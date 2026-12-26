import {loopStrike} from './Encircle.js';
import { Rng, clamp, inPoly, polyArea, damp, lerp, angDiff } from './math.js';
import { CAP, Dragon, SerpentPath } from './Dragon.js';
import { Foes, FOE, GOOD } from './Foes.js';
import { Happenings } from './Happenings.js';
import { Boss } from './Boss.js';
import { Rival, RIVAL_N } from './Rival.js';
import { ArtField } from './DragonArts.js';
import { TRAITS, traitOf, Michishio, Null } from './DragonTraits.js';
import { AWAKE, SKILLS } from './Skills.js';
import { LastStand } from './LastStand.js';
import { ObjGrid } from './ObjGrid.js';
import { Melee, BANNED, HOME, LEN } from './Melee.js';
import { Rim } from './Rim.js';
import { Sight } from './Sight.js';
import { VoidTitan, VOID_TITAN } from './Titan.js';
import { FIELD, LEFT, VoidApex, VOID_APEX } from './Apex.js';
import { Hydra, HYDRA, LIVES, SPAN } from './Hydra.js';
import './Heirs.js';
import { STAGES, MELEE, ABYSS, LAST, buildLayout, buildWilds } from './stages.js';
import { computeStats, rollChoices, nextLv, FORMS, EVOLVE, lookOf } from './upgrades.js';
import { DIFFS, diffOf } from './difficulty.js';
import { Wardrobe } from './Wardrobe.js';

/** 衝撃波の切れ目(3か所)に入っているかを調べます。@returns {boolean} 切れ目の中なら真 */
const gapHit = (q, x, z) => {
  const a = Math.atan2(z - q.z, x - q.x) - q.a,
    m = ((a % 2.0944) + 2.0944) % 2.0944;
  return m < q.gap;
};
/** 体の点の数です。長い体では、点のすき間が開かないように BODY_MAX まで増やします。 */
const BODY_N = 72,
  BODY_MAX = 900;
/** 番人(中ボス)が現れる、世界の満ち具合です。 */
export const MID_AT = 0.45;
/** 新しい世界に着いたときに残る、長躯で伸びた長さの割合です。残りは、番人が現れる頃までに、喰って取り戻します。 */
export const TOWN = 0.25;
/** 世界が満ちたとみなす、喰った物の量の割合です。残りの隅々まで探しまわらずに済むように、全部は求めません。 */
export const FULL = 0.7;
/** 番人を喰うまでは、ここから先へ満ちません。 */
const MID_CAP = 0.9;
/** 界の龍が頭上を横切る、世界の満ち具合です。 */
const SIGHT_AT = 0.2;
/** 龍を1体喰うごとに得る、魂の数です。旅でも、龍戦でも、夢幻大蛇の頭でも同じです。龍脈の強化に使います。 */
export const SOULS = 2;
/** 敵の龍の輪が閉じる直前の、ゆっくりになる間です。near は始まる近さ(1で閉じる)、last は続く秒数、wait は次に始まるまでの秒数です。 */
const RINGED = { near: 0.3, last: 0.7, wait: 4 };
/** 鱗の上限です。頭に当たると1枚割れ、鱗がないときに当たると旅が終わります。界の龍を倒すと、1枚増えます。 */
export const SCALES = 5;
/** 旅の始めに持つ、鱗の数です(「やさしい」では1枚増えます)。 */
export const SCALES_AT = 2;
/** 敵にとどめを刺せる原因です。自分の体で閉じた輪だけが、敵を喰えます。ほかの技は、弱らせるところまでです。stand は、倒れる一撃から生き残ったときに、世界ごと消す力です(LastStand.js)。 */
const FATAL = new Set(['loop', 'tail', 'stand']);
/** 弱った敵に残る体力です。どんな輪でも、囲めば喰えます。 */
const FAINT = 0.01;
/** 端の龍に触れたとき、内側へ押し戻される秒数と速さです。 */
const BUMP = { t: 0.5, v: 52 };
/** 端の龍に触れてから、次に触れて鱗が割れるまでの秒数です。押し戻される間に、続けて割れるのを防ぎます。 */
const RIM_WAIT = 2.4;
/** 力を選んでから、次に選べるまでの間です(秒)。続けて育っても、遊びが細切れになりません。 */
const PICK_WAIT = 9;
/** はじめての旅で、最初に力を選ぶまでの間です(秒)。先に、何度か囲んでもらいます。 */
const PICK_FIRST = 7;
/** まとめて選べる回数の上限です。 */
const HEAP = 3;
/** ラスボス戦からやり直すときに、戦いの始まりの値へ戻す、ゲームの状態の名前です。 */
const RALLY = 'time,since,xp,level,pending,heap,rerolls,score,kills,eaten,loops,bestLoop,tails,bestChain,slain,hitAt,from,ate'.split(',');
/** 端の龍にぶつかった界の龍が失う、体力の割合です。 */
export const CRASH = 1 / 3;
/** 無限龍戦で、敵の龍の輪が閉じたことを知らせる、自分からの距離です(大きさ1のとき)。 */
const NEAR_LOOP = 90;
/** 夢幻大蛇との戦いで、1無量大数光年に届いたときに、まわりの物をどこまで小さく見せるかの割合です。 */
const VASTER = 0.3;
/** 夢幻大蛇との戦いでの、虚空ノ龍の泳ぐ速さと身のこなしの下限です。加速で衝撃波を抜けられないため、切れ目までは泳いで届くようにします。 */
const SLOW = { speed: 0.9, turn: 1 };
/** 虚空ノ龍との戦いの終わりに、周りの物が、もとの大きさの何倍まで小さくなるかです。 */
const DWARF = 0.215;
/**
 * 自分の龍が育つほど、周りの物と、囲む龍の太さを、少しずつ小さく見せるための値です。
 * thing は、その世界を喰い尽くしたときに物が小さくなる割合、wall は、囲む龍が細くなる割合、titan は、虚空ノ龍の第1の姿と戦い終えるまでに、さらに細くなる割合です。
 * melee は、無限龍戦での、長さに合わせた小さくなり方(長さの何乗か)、least は、その下限です。
 */
const EBB = { thing: 0.36, wall: 0.18, titan: 0.25, melee: 0.055, least: 0.4 };
/**
 * 1つの世界を喰い尽くすまでに、自分の龍がどれだけ大きくなるかです(0 で変わらず、1 で2倍)。カメラも同じだけ引くため、EBB と合わせて、周りは見かけの約4分の1まで小さくなります。
 */
const SWELL = 1.45;
/** 虚空ノ龍と戦う間に、表示用の全長が伸びる範囲(メートル)です。始まりは銀河、第1の姿を破ると1億光年ほど、宇宙を喰い終えると、見えるかぎりの宇宙の差し渡しと同じ930億光年です。 */
const VOID_LEN = [STAGES[LAST].len[1], STAGES[6].len[1]];
/**
 * 虚空ノ龍の第2の姿を倒した瞬間に、舞台の星が集まり、930億光年に届いて宇宙を超える演出の値です。wave は、近い星から遠い星まで飛びはじめる差、fly は、1つの星が飛ぶ時間、reach は、930億光年に届くまでの秒数です。
 * brief は、もう育ちきっていたときに、ここまでの時間を縮める倍率、linger は、届いたあとの秒数、beyond は、宇宙を超えたときの大きさの倍率です。
 */
const GATHER = { wave: 1.1, fly: 1.3, reach: 2.3, brief: 0.5, linger: 1.5, beyond: 1.3 };
/** 刻止めが解けるとき、囲んだ輪を広げる倍率です。輪のまわりまで、まとめて消えます。 */
const ERASE = 1.7;
/** 最後の世界から、夢幻大蛇のいる場所へ切り替わる演出の値です。hold は時が止まっている秒数、fall は世界が消えてから切り替わるまでの秒数、r は消える範囲の半径です。 */
export const TURN = { hold: 1.5, fall: 1, r: 150 };

/**
 * ゲーム本体です。画面や音には触れず、起きたことを events に積みます。
 * 画面側は毎フレーム events を読み取り、演出に変えます。
 */
export class Game {
  /** @param {{seed?:number, form?:string, hue?:number, meta?:object, loop?:number, stage?:number, tutorial?:boolean, endless?:boolean, onward?:boolean, practice?:boolean, scales?:number, diff?:string, arts?:Record<string,number>, lv?:Record<string,number>, truth?:boolean, last?:boolean|string, trial?:boolean, carry?:object}} opt 開始条件。hue は龍の色(0: ふつう、1: アナザーカラー、2: 2色目のアナザーカラー)、endless が真なら、無限龍戦です。practice が真なら、最初の世界だけ、当たっても終わりません。diff は難しさ(difficulty.js)、arts と lv は、はじめから持っている龍の技と力の段階です。truth が真なら、旅の最後に、虚空ノ龍の代わりに裏ボスの夢幻大蛇が現れます。last が真なら虚空ノ龍の第1の姿から、'apex' なら第2の姿から始めます */
  constructor(opt = {}) {
    this.rng = new Rng(opt.seed ?? 1);
    this.form = FORMS.find((f) => f.id === opt.form) || FORMS[0];
    /** 龍の色(body・fin・glow)です。固有の力の光にも、同じ色を使います。 */
    this.hue = opt.hue || 0;
    this.look = lookOf(this.form, this.hue);
    /** 界の龍が着る色を決める係です。 */
    this.wardrobe = new Wardrobe(this.form, this.hue);
    /** はじめて頭に当たった世界の番号です。まだ当たっていなければ null です。 */
    this.hitAt = null;
    this.meta = opt.meta || {};
    /** 難しさの名前と、その倍率です。 */
    this.diff = diffOf(opt.diff);
    this.hard = DIFFS[this.diff];
    this.loop = opt.loop || 0;
    this.endless = !!opt.endless;
    /** 宇宙を喰い終えたあと、結果を出さずに無限龍戦へ続くかどうかです。はじめて喰い終える旅だけで続きます。夢幻大蛇と戦う旅では続きません。 */
    this.onward = !!opt.onward && !opt.truth && !opt.sequel;
    /** 1回の遊びの名前です。同じセーブから何度もやり直した分を、2度数えないために使います。 */
    this.run = opt.run || '';
    /** セーブから、やり直した遊びかどうかです。 */
    this.redo = !!opt.redo;
    /** 無限龍戦の物の並びを決めた、乱数の状態です。再開のときは、同じ並びを作ります。 */
    this.plot = opt.plot ?? null;
    this.lv = { ...opt.lv };
    /** 旅の最後に、虚空ノ龍の代わりに、裏ボスの夢幻大蛇が現れるかどうかです。 */
    this.truth = !!opt.truth;
    /** ラスボスに勝って930億光年に届いたあと、終わりに進まず、夢幻大蛇との戦いへ続く旅かどうかです。 */
    this.sequel = !!opt.sequel;
    /** ラスボスに勝ち、宇宙を喰い終えたことを、もう記録したかどうかです。夢幻大蛇へ続いた旅だけで真になります。 */
    this.ate = false;
    /** 題名から、力をそろえて挑んだ戦いかどうかです。旅の記録には数えません。 */
    this.trial = !!opt.trial;
    /** ラスボス戦の始まりの控えです(RALLY の値と、力・技・鱗)。倒れたときに、ここからやり直せます。戦っていない間は null です。 */
    this.rally = null;
    /** もう記録に足した、魂などの数です。やり直すたびに、2度数えないためです。 */
    this.paid = opt.carry?.paid || {};
    /** 長躯で伸びた長さのうち、いま出ている割合です。世界が変わると TOWN に戻ります。 */
    this.grown = 1;
    this.st = this._stats();
    this.d = new Dragon(this.st);
    /** 選んだ龍の、固有の力の鍵(DragonTraits.js の TRAITS)です。opt.dreamt は、裏ボスを倒したことがあるかどうかです。 */
    this.traitId = traitOf(this.form, opt.dreamt);
    this.events = [];
    this.time = 0;
    this.bodyPts = new Float32Array(BODY_MAX * 2);
    this.bodyN = BODY_N;
    /** 刻止めが解けて、囲んだものをまとめて消しているところかどうかです。 */
    this.erasing = false;
    /** 時を止めて、能力が上がっている間かどうかです。虚空ノ龍が端で目を覚ましたかどうか(awake)とは別です。 */
    this.roused = false;
    /** 刻止めで時が止まっている間の、残り時間と、閉じた輪です。止まっていなければ null です。 */
    this.halt = null;
    this.xp = 0;
    // 力をそろえて始めたときは、その分だけ育ったものとして、次の力までの道のりを決めます
    this.level = 1 + Object.values(this.lv).reduce((a, b) => a + b, 0);
    /** まだ選んでいない、力の数です。龍脈「生まれつき」の分から始まります。 */
    this.pending = this.st.gift;
    /** 次に力を選べるまでの秒数と、いまの選択にまとめた回数です。 */
    this.pickT = opt.tutorial ? PICK_FIRST : 0;
    this.heap = 1;
    this.from = opt.stage || 0;
    /** 偽にすると、当たっても終わりません(検査と撮影で使います)。 */
    this.mortal = true;
    /** 練習の間(最初の世界だけ)かどうかです。 */
    this.practice = !!opt.practice;
    /** 残っている鱗の数です。 */
    // 無限龍戦には、鱗がありません
    this.scales = this.endless ? 0 : (opt.scales ?? SCALES_AT + this.hard.scales);
    /** この旅で持っていた鱗の、いちばん多い枚数です。割れた分があるかを調べるために使います。 */
    this.scaleTop = this.scales;
    this.peril = 0;
    this.perilCd = 0;
    /** 敵の龍の輪に入っていて、時がゆっくりになっている残りの秒数と、次になれるまでの秒数です。 */
    this.ringed = 0;
    this.ringedCd = 0;
    /** 鱗が割れてから、端の龍に触れても割れない秒数です。 */
    this.shield = 0;
    /** 宵町で、端の龍に触れたときの説明を出したかどうかです。 */
    this.rimTold = false;
    this.choices = null;
    this.rerolls = this.st.luck;
    this.chain = 0;
    this.chainT = 0;
    this.score = 0;
    this.kills = 0;
    this.eaten = 0;
    this.loops = 0;
    this.bestLoop = 0;
    this.tails = 0;
    this.bestChain = 0;
    /** 終わり方です('dead' 倒れた、'end' 自分で終えた)。続いている間は null です。 */
    this.over = null;
    /** 宇宙を喰い終えたときの、旅の結果です。まだなら null です。 */
    this.won = null;
    /** 喰い終えたことを、画面に知らせたかどうかです。 */
    this.told = false;
    /** 今の得点を数えはじめた時刻です。旅から龍戦へ続くと、数え直します。 */
    this.since = 0;
    /** 夢幻大蛇と戦う間の、自分の龍の長さです(単位は兆光年)。戦っていないときは0です。 */
    this.span = 0;
    /** 喰った龍の数です。番人は数えません。旅から龍戦へ続くときに、数え直します。 */
    this.slain = 0;
    this.stageTimes = [];
    this.foes = new Foes(this);
    this.happen = new Happenings(this);
    /** 界の龍の技です。敵が出したものと、手に入れたものの両方を持ちます。 */
    this.arts = new ArtField(this, opt.arts);
    /** いま動いている敵の龍です。その間に場に出た技と弾に、出した龍として残します(龍戦だけ)。 */
    this.actor = null;
    /** 龍ごとに違う、スペースの技です。 */
    this.skill = new SKILLS[this.form.skill].make(this);
    /** 次に技を出せるまでの秒数です。 */
    this.roarT = 0;
    /** 次の蛍火までの秒数です。 */
    this.wispT = 3;
    /** 渦潮(敵を輪の跡へ引き寄せる渦)です。 */
    this.swirls = [];
    /** 選んだ龍だけの力です。 */
    this.trait = new TRAITS[this.traitId].make(this);
    /** 倒れる一撃から、旅を通して1度だけ生き残る力です。旅から龍戦へ続いても、作り直しません。 */
    this.stand = new LastStand(this);
    this.d.still = !!this.skill.still;
    this.d.girth = this.trait.size;
    this.d.long = this.trait.long;
    /** 無限龍戦の進行役です。ふつうの旅では null です。 */
    this.melee = this.endless ? new Melee(this) : null;
    this.tutorial = opt.tutorial ? 0 : 3;
    this.phase = 'intro';
    this.phaseT = 0;
    /** 次の世界へ昇る演出の秒数です。 */
    this.ascendDur = 6.6;
    this.loadStage(this.endless ? 0 : opt.stage || 0);
    // 虚空ノ龍の第1の姿から始めます(確認用の版で使います)
    if (opt.carry) this._restore(opt.carry);
    if (opt.carry && this.boss?.def.truth) this._mark('truth');
    if (opt.last && this.stageIndex === LAST) this._awaken(opt.last === 'apex');
  }
  /** ラスボス戦の、いまの姿との戦いの始まりを控えます。@param {true|'apex'|'truth'} last 第1の姿なら true、第2の姿なら 'apex'、夢幻大蛇なら 'truth' */


  _mark(last) {
    this.rally = {
      last,
      form: this.form.id,
      hue: this.hue,
      diff: this.diff,
      loop: this.loop,
      truth: this.truth,
      sequel: this.sequel,
      trial: this.trial,
      lv: { ...this.lv },
      arts: { ...this.arts.owned },
      scales: this.scales,
      trait: this.trait.eaten,
      stood: this.stand.used,
      paid: this.paid,
      game: Object.fromEntries(RALLY.map((k) => [k, this[k]])),
    };
  }
  /** 控えたときの、得点や数、龍ごとの力の進みを戻します。@param {object} c 控え(rally) */
  _restore(c) {
    Object.assign(this, c.game);
    if (c.trait !== undefined) this.trait.fit?.(c.trait);
    this.stand.used = c.stood;
  }
  /** 起きたことを記録します。@param {string} type 種類 @param {object} [data] 内容 */
  emit(type, data = {}) {
    data.type = type;
    this.events.push(data);
  }
  /** 今の強化・龍脈・姿から、能力値を計算します。@returns {object} */
  _stats() {
    const st = computeStats(this.lv, this.meta, this.form, this.grown);
    /** 長躯などによる、伸びやすさです(龍ごとのもとの長さを除きます)。無限龍戦の伸びに使います。 */
    this.vine = st.length / (this.form.mod.length || 1);
    // 虚空ノ龍も、無限龍戦では、ほかの龍と同じ長さの体で始まります
    if (this.endless && this.form.trait === 'muhen') st.length = this.vine;
    // 夢幻大蛇の首は太いため、旅で育っていなくても、ほかの龍と同じ長さまでは伸びています
    else if (this.stageIndex > LAST && this.form.trait === 'muhen') {
      st.length = Math.max(st.length, this.vine / (this.d?.long || 1));
      st.speed = Math.max(st.speed, SLOW.speed);
      st.turn = Math.max(st.turn, SLOW.turn);
    }
    if (this.roused) {
      st.speed *= AWAKE.speed;
      st.turn *= AWAKE.turn;
      st.power *= AWAKE.power;
      st.length *= 1 + AWAKE.long / (this.d.long * this.d.grown);
    }
    this.boss?.feed?.raise(st);
    this.melee?.raise(st);
    return st;
  }
  /** 覚醒を、始めるか終えます。時が動いている間の覚醒(生き残ったあと)では、体もすばやく伸び縮みします。@param {boolean} on 始めるなら真 */
  rouse(on) {
    this.roused = on;
    this.st = this.d.st = this._stats();
  }
  /** この世界を喰った分だけ、長躯で伸びた長さを取り戻します。はじめの世界、最後の戦い、龍戦では、いつも全部出ています。 */
  _regrow() {
    const town = this.stageIndex > 0 && this.stageIndex <= LAST && !this.melee,
      to = town ? TOWN + (1 - TOWN) * Math.min(1, this.gauge / MID_AT) : 1;
    if (to === this.grown || (to < 1 && Math.abs(to - this.grown) < 0.02)) return;
    this.grown = to;
    this.st = this.d.st = this._stats();
  }
  /** 頭の当たりの半径です(大きさ1のとき)。@returns {number} */
  get headR() {
    return 0.95 * this.st.hit * this.d.size;
  }
  /** 次に育つまでに必要な量です。@returns {number} */
  get xpNeed() {
    return 36 + 23 * this.level + 3.5 * this.level * this.level;
  }
  /** 今、戦っている主の一覧です。ふつうの旅では番人か界の龍の1体、龍戦では場にいるすべての龍、夢幻大蛇との戦いでは、頭と小龍です。@returns {Boss[]} */
  get lords() {
    return this.melee ? this.melee.list : this.boss ? this.boss.pack || [this.boss] : [];
  }
  /** この世界の、色を着た界の龍です。@returns {object} */
  get lord() {
    return this.wardrobe.dress(this.stage.dragon, !!this.melee);
  }
  /** いちばん近い主です。@param {number} r 探す距離 @param {number} [x] 位置X @param {number} [z] 位置Z @returns {Boss|null} */
  nearLord(r, x = this.d.x, z = this.d.z) {
    let best = null;
    for (const B of this.lords) {
      const q = Math.hypot(B.x - x, B.z - z);
      if (B.dead || q > r) continue;
      r = q;
      best = B;
    }
    return best;
  }
  /** 表示用の全長(メートル)です。無限龍戦では、競い合う長さです。@returns {number} */
  get realLength() {
    if (this.melee) return this.melee.len;
    // 虚空ノ龍と戦う間は、欠片を集めた分だけ、宇宙の大きさまで伸びます
    if (this.saga) return VOID_LEN[0] * Math.pow(VOID_LEN[1] / VOID_LEN[0], this.saga / 2);
    const [a, b] = this.stage.len;
    return a * Math.pow(b / a, clamp(this.gauge, 0, 1));
  }
  /** いまの戦いの舞台です。地図の縮尺と、舞台の中央を使う演出が使います。@returns {{x:number,z:number,r:number}} 中心と半径 */
  get field() {
    return this.boss?.hub || this.dome || { x: 0, z: 0, r: Math.min(this.rim.r, this.rim.pen) };
  }

  /** 世界を読み込みます。先に作っておいた次の世界があれば、それを使います。@param {number} i 番号 */
  loadStage(i) {
    const nw = this.nextWorld;
    this.nextWorld = null;
    this.stageIndex = i;
    const taught = this.practice && i > 0;
    if (i > 0) this.practice = false;
    this.stage = this._stageAt(i);
    const l = nw || this._plan(i);
    this.objs = l.objs;
    this.isles = l.isles;
    this.wards = l.wards;
    this.grid = new ObjGrid(this.objs, Math.max(this.stage.arena, l.rim.span));
    /** 世界の端を囲む龍です。 */
    this.rim = l.rim;
    /** 虚空ノ龍が、もう動き出したかどうかです。 */
    this.awake = i > LAST;
    this.rimT = 0;
    this.bump = null;
    // 端の外に広がる物(wild)は、世界の満ち具合に数えません
    const own = this.objs.filter((o) => !o.wild);
    this.alive = this.stock = own.length;
    /** 虚空ノ龍との戦いの進み具合です(0 始まる前、1 第1の姿で育ちきった、2 第2の姿で育ちきった)。全長の表示に使います。 */
    this.saga = 0;
    /** 虚空ノ龍の全身を囲んだあとに残る、世界の中心と半径です。 */
    this.dome = null;
    /** 周りの物の大きさの倍率です。虚空ノ龍と戦う間は、自分が大きくなるのに合わせて、周りの星や天体が段ごとに小さくなります。 */
    this.dwarf = 1;
    this.growth = 0;
    this.bullets = [];
    this.bolts = [];
    this.zones = [];
    this.rings = [];
    this.beams = [];
    this.pend = [];
    this.holes = [];
    this.fires = [];
    this.swirls = [];
    this.boss = null;
    // 虚空ノ龍と戦う世界には、番人がいません
    this.midDone = i > LAST && !this.melee;
    this.sight = null;
    this.sighted = false;
    this.peril = this.ringed = 0;
    this.eatenMass = 0;
    this.gauge = 0;
    /** この世界が満ちるまでに喰う、物の量です。 */
    this.goal = own.reduce((s, o) => s + o.mass, 0) * (this.stage.full ?? FULL) * this.trait.belly;
    this.dyn = [];
    this.stageT = 0;
    if (nw) {
      const k = 1 / this.d.g,
        // 次の世界の、降り立つ場所(at)が、回る円の中心に重なるようにします
        cx = this.pivot.x - nw.at.x / k,
        cz = this.pivot.z - nw.at.z / k;
      this.d.path.transform(cx, cz, k);
      this.swap = { cx, cz, k };
    } else {
      this.d.path.reset(l.at.x, l.at.z, -Math.PI / 2, 76 * this.st.length * this.d.long);
      this.swap = null;
    }
    this.d.g = 1;
    this._body();
    this.halt = null;
    this.turn = null;
    this._regrow();
    this.stand.end();
    this.rouse(false);
    this.d.inv = 2;
    this.loopFrom = this.d.path.s;
    this.preview = null;
    this.shadowT = 5;
    this.fireT = 0;
    this.meteorN = 0;
    this.noLoopT = 0;
    this.gMul = this.d.bulkTo = 1;
    this.foes.clear();
    this.happen.clear();
    this.arts.clear(true);
    this.trait.stage();
    this.phase = 'intro';
    this.phaseT = 0;
    this.guide = null;
    if (this.tutorial < 3) this._guide();
    this.emit('stage', { i, swap: this.swap, taught });
    if (i <= LAST) return;
    // 夢幻大蛇の舞台の外は、触れても傷つかない、黒い虚無です
    this.rim.dissolve();
    this.phase = 'boss';
    this.scales = this.scaleTop = LIVES;
    this._summon(HYDRA);
    this._mark('truth');
  }
  /** 番号から、世界の定義を選びます。@param {number} i 世界の番号 @returns {object} */
  _stageAt(i) {
    return this.melee ? MELEE : i > LAST ? ABYSS : STAGES[i];
  }
  /** 世界の配置・端・降り立つ場所を用意します。@param {number} i 世界の番号 @returns {object} 描画が先に読みこめる形の、次の世界 */
  _plan(i) {
    const stage = this._stageAt(i);
    if (stage === MELEE) this.rng.s = this.plot ??= this.rng.s;
    const l = buildLayout(stage, this.rng),
      rim = new Rim(stage, i, stage === MELEE ? STAGES.slice(0, LAST + 1).map((s) => s.dragon) : stage === ABYSS ? [HYDRA] : null, (def) => this.wardrobe.dress(def, stage === MELEE));
    // 夢幻大蛇が待つ旅では、その頭の1つになる虚空ノ龍が、先に最後の世界を囲んでいます
    if (this.truth && i === LAST) rim.coil = [this.wardrobe.dress({ ...STAGES[6].dragon, truth: true })];
    if (stage === STAGES[LAST]) for (const o of buildWilds(this.rng)) l.objs.push(Object.assign(o, { wild: true }));
    return { stageIndex: i, stage, rim, at: { x: 0, z: stage.arena * (stage === MELEE ? HOME : 0) }, ...l };
  }
  /** 自分の龍が大きくなるのに合わせて、周りの物を小さくし、囲む龍を細くします。@param {number} dt 秒。無限大なら、すぐに合わせます */
  _growScale(dt) {
    const goal=Math.min(1,Math.max(0,this.gauge));
    const old=this.growth||0;
    if(!Number.isFinite(dt)||this.melee||this.saga||this.boss?.heads) return this.growth=goal;
    // 巨大な輪を閉じても次のフレームで跳ねない。小さな捕食にはすぐ応える。
    const change=(goal-old)*(1-Math.exp(-2.6*dt));
    this.growth=old+Math.max(-dt*.25,Math.min(dt*.25,change));
    return this.growth;
  }
  _ebb(dt) {
    const M = this.melee,
      grown = this._growScale(dt),
      far = M ? Math.max(EBB.least, Math.min(1, Math.pow(M.len / LEN.start, -EBB.melee))) : 0;
    this.dwarf = damp(this.dwarf, M ? far : (1 - (EBB.thing + .045*Math.sin(Math.PI*grown)) * grown) * Math.pow(DWARF, this.saga / 2) * Math.pow(VASTER, this.vast), 2, dt);
    this.rim.slim = damp(this.rim.slim, M ? far : (1 - EBB.wall * grown) * (1 - EBB.titan * Math.min(1, this.saga)), 2, dt);
  }
  /** 今の道筋から、体の点を取り直します。点の数は、体の長さに合わせます。 */
  _body() {
    const d = this.d;
    this.bodyN = Math.round(clamp(d.length / (1.7 * d.g * d.size), BODY_N, BODY_MAX));
    d.path.sample(this.bodyN, this.bodyPts);
  }
  /** 練習用の目印を、物が集まっている場所に置きます。 */
  _guide() {
    let best = null,
      bs = -1;
    const R = 8.2,
      d = this.d;
    for (let k = 0; k < 160; k++) {
      const o = this.objs[this.rng.int(this.objs.length)],
        q = Math.hypot(o.x, o.z),
        dd = Math.hypot(o.x - this.d.x, o.z - this.d.z);
      // 進む先に置き、着いてすぐに輪を描けるようにします
      const front = dd ? ((o.x - d.x) * Math.cos(d.dir) + (o.z - d.z) * Math.sin(d.dir)) / dd : 0;
      if (o.st || q > 60 || dd < 14 || dd > 23 || front < 0.72) continue;
      let s = 0;
      this.grid.disc(o.x, o.z, R, (p) => (s += p.tier < 3 ? 1 : -1));
      s -= dd * 0.08;
      if (s > bs) {
        bs = s;
        best = o;
      }
    }
    this.guide = best ? { x: best.x, z: best.z, r: R } : { x: d.x + Math.cos(d.dir) * 20, z: d.z + Math.sin(d.dir) * 20, r: R };
  }

  /**
   * ゲームを1ステップ進めます。
   * @param {number} dt 秒(1/30以下) @param {{dir:number|null,dash:boolean}} input 入力
   */
  step(dt, input) {
    if (this.over || this.choices) return;
    this.time += dt;
    this.stageT += dt;
    this.phaseT += dt;
    if (this.phase === 'gather') return this._gathering(dt);
    if (this.phase === 'ascend' || this.phase === 'bigbang') return this._ceremony(dt);
    if (this.halt) return this._halted(dt, input);
    const d = this.d,
      pull = this.arts.drain();
    for (const B of this.lords)
      if (B.pullF) {
        const x = B.x - d.x,
          z = B.z - d.z,
          q = Math.hypot(x, z) || 1;
        pull.x += (x / q) * B.pullF;
        pull.z += (z / q) * B.pullF;
      }
    if (this.tutorial < 3) {
      this.tutT = (this.tutT || 0) + dt;
      if (this.tutorial === 2 && d.dashing) this.tutDash = (this.tutDash || 0) + dt;
      if ((this.tutDash || 0) > 0.5 || this.tutT > 75 || (this.tutorial === 2 && this.gauge > 0.3)) {
        this.tutorial = 3;
        this.guide = null;
        this.emit('tutorial', { step: 3 });
      }
    }
    const was = d.dashing;
    this.rim.step(dt, this.d);
    this._ebb(dt);
    this.rimT = Math.max(0, this.rimT - dt);
    this.shield = Math.max(0, this.shield - dt);
    if (this.bump) {
      // 端から離れるまでは、内側を向かせ、加速も止めます
      pull.x += this.bump.x * BUMP.v * d.g;
      pull.z += this.bump.z * BUMP.v * d.g;
      input = { dir: Math.atan2(this.bump.z, this.bump.x), dash: false };
      if ((this.bump.t -= dt) <= 0) this.bump = null;
    }
    if (d.update(input, dt, this.rim.r - this.headR * d.g, pull)) this._rimTouch();
    this.roarT = Math.max(0, this.roarT - dt);
    if (d.still) {
      // 加速しない龍の息は、次に時を止められるまでの間を表します
      d.stamina = this.roarT > 0 ? 1 - this.roarT / this.roarMax : 1;
      if (input.dash && !this.pressed && this.canRoar) this._cast();
      this.pressed = input.dash;
    } else if (d.dashing && !was && this.canRoar) this._cast();
    d.g = damp(d.g, (1 + (this.stage.swell ?? SWELL) * Math.pow(this.growth, 0.9)) * this.gMul, this.boss?.feed ? 3 : 1.5, dt);
    this._body();
    this.noLoopT += dt;
    this._detect();
    this._bite();
    this.chainT -= dt;
    if (this.chainT <= 0 && this.chain > 0) {
      if (this.chain >= 3) this.emit('chainEnd', { chain: this.chain });
      this.chain = this.st.eikan && this.chain > 3 ? Math.floor(this.chain / 2) : 0;
      this.chainT = this.st.chainTime * 0.6;
    }
    this.foes.spawn(dt);
    this.foes.update(dt);
    if (this.melee) this.melee.step(dt);
    else if (this.boss) this._boss(dt);
    this._bullets(dt);
    this._hazards(dt);
    this.arts.update(dt);
    this.trait.step(dt);
    this.stand.step(dt);
    this._arts(dt);
    if (this.phase === 'intro' && this.phaseT > 2.6) this.phase = 'feast';
    // 喰える物がほとんど残っていないときは、満ちたことにして先へ進めます(行き止まりを防ぎます)
    if (this.phase === 'feast' && !this.melee && this.alive < this.stock * 0.1)
      this.gauge = Math.min(this.gaugeCap, this.gauge + dt * (this.alive < 15 ? 0.12 : 0.03));
    this._regrow();
    if (this.phase === 'feast' && !this.melee) this._encounters();
    if (this.phase === 'omen' && this.phaseT > (this.awake ? 4.4 : 2.4)) this._summonDragon();
    if (this.sight?.step(dt, !!this.boss)) this.sight = null;
    this._sense(dt);
    this.happen.step(dt);
    this.pickT -= dt;
    if (this.tutorial >= 3 && this.pending > 0 && this.pickT <= 0 && !this.over && this.phase !== 'ascend' && this.phase !== 'bigbang' && this.noLoopT > 0.45) this.offer();
  }

  /** 端の龍に頭が触れたときの処理です。内側へ押し戻し、鱗を1枚割ります。宵町で初めて触れたときは、知らせるだけです。 */
  _rimTouch() {
    const d = this.d,
      q = Math.hypot(d.x, d.z) || 1;
    // 次の世界へ昇る間は、端で止まるだけです
    if (this.phase === 'ascend' || this.phase === 'bigbang') return;
    if (!this.bump) this.emit('wall', { x: d.x, z: d.z });
    this.bump = { x: -d.x / q, z: -d.z / q, t: BUMP.t };
    if (this.rim.clearWall || this.rimT > 0) return;
    this.rimT = RIM_WAIT;
    if (this.stageIndex === 0 && !this.melee && !this.rimTold) {
      this.rimTold = true;
      this.chain = 0;
      this.emit('practice', { by: 'rim', x: d.x, z: d.z });
      return;
    }
    // 加速の出だしの守りでは防げません。ほかの攻撃で割れた直後だけは、続けて割れません
    if (this.shield > 0) return;
    d.inv = 0;
    this.hurt('rim');
  }
  /**
   * 敵の龍が、端の龍にぶつかったときの処理です。龍戦のふつうの龍は倒れ、界の龍は体力の3分の1を失います。とどめも刺せます。
   * 自分の龍から遠い所でぶつかった龍には、何も起きません。
   * @param {Rival} B ぶつかった龍
   */
  crash(B) {
    const d = this.d;
    if (B.dead || B.crashT > 0 || Math.hypot(B.x - d.x, B.z - d.z) > 90 * d.g) return;
    const small = !!this.melee && !B.def.lord,
      dmg = small ? B.hp : B.max * (CRASH + 1e-12);
    B.crashT = 6;
    if (small) B.dead = true;
    else B.hit(dmg);
    this.emit('crash', { x: B.x, z: B.z, B, small, dead: B.dead });
    this.emit('bossHit', { x: B.x, z: B.z, dmg, dead: B.dead, main: true, B });
  }

  /**
   * 時が止まっている間の1ステップです。自分の龍だけが動き、敵・弾・技は止まったままです。
   * 当たっても傷つきませんが、ほかの龍の体と、世界の端は越えられません。
   * @param {number} dt 秒 @param {{dir:number|null,dash:boolean}} input 入力
   */
  _halted(dt, input) {
    const h = this.halt,
      d = this.d;
    h.t += dt;
    // 時が動き出したあとに、止める前のスローを持ちこしません
    this.peril = this.ringed = 0;
    d.inv = Math.max(d.inv, 0.5);
    // 止まっている間は、尾がその場に残り、進んだ軌跡がそのまま体になります。上限はありません
    d.update({ dir: input.dir, dash: false, trail: true }, dt, this.rim.r - this.headR * d.g, { x: 0, z: 0 });
    this.pressed = input.dash;
    this._solid(dt);
    d.stamina = Math.max(0, 1 - h.t / h.dur);
    this._body();
    this.noLoopT += dt;
    this._detect();
    this._bite();
    if (this.halt && h.t >= h.dur) this._resume();
  }
  /** ほかの龍の体に頭が入りこまないように、外へ押し出します。@param {number} dt 秒 */
  _solid(dt) {
    const d = this.d;
    for (const B of this.lords) {
      B.halted?.(dt);
      if (!B.serpent || B.dead) continue;
      const w = (0.75 * B.girth + this.headR) * d.g * 1.05;
      if (this.melee) {
        // 長い体の途中も抜けられないように、道筋を細かく調べます
        const n = B.touches(d.x, d.z, w) && B.serpent.nearest(d.x, d.z, w);
        if (!n || n.q < 1e-4) continue;
        d.path.x += ((d.x - n.x) / n.q) * (w - n.q);
        d.path.z += ((d.z - n.z) / n.q) * (w - n.q);
        continue;
      }
      for (let i = 0; i < B.seen; i++) {
        const x = d.x - B.pts[i * 2],
          z = d.z - B.pts[i * 2 + 1],
          q = Math.hypot(x, z);
        if (q >= w || q < 1e-4) continue;
        d.path.x += (x / q) * (w - q);
        d.path.z += (z / q) * (w - q);
      }
    }
  }
  /** 時を動かします。止めている間に閉じた輪は、この瞬間に、まわりごとまとめて無かったことになります。 */
  _resume() {
    const h = this.halt,
      d = this.d;
    this.halt = null;
    this.emit('resume', { x: d.x, z: d.z, n: h.loops.length, stand: !!h.stand });
    // 動き出した弾に、すぐ当たらないようにします
    this.sweep((x, z) => Math.hypot(x - d.x, z - d.z) < 18 * d.g);
    d.inv = Math.max(d.inv, 0.9);
    this.erasing = true;
    this.stand.sparing = !!h.stand;
    for (const q of h.loops) {
      this.closeLoop(q.poly, q.ratio, ERASE);
      this.sweep((x, z) => Math.hypot(x - q.cx, z - q.cz) < q.rad * 2.2);
      this.arts.add(new Null(this, true, 1, { x: q.cx, z: q.cz, r: q.rad * ERASE * 1.1 }));
    }
    if (h.stand) this.stand.burst();
    this.erasing = this.stand.sparing = false;
    // 止めている間に閉じた輪は、覚醒した力のまま喰います。生き残ったあとは、しばらく覚醒が続きます
    if (this.stand.t <= 0) this.rouse(false);
  }

  /** 強化の選択肢を出します。 */
  offer() {
    // 続けて育ったときは、画面を何度も止めずに、まとめて1回で選びます
    this.heap = clamp(this.pending, 1, (this.diff !== 'hard' && !this.endless && !this.trial && this.stageIndex > 0 && this.stageIndex <= 5) ? 4 : HEAP);
    this.pending = Math.max(0, this.pending - this.heap);
    this.choices = this._roll();
    if (!this.choices.length) {
      this.choices = null;
      this.score += 500 * this.heap;
      return;
    }
    this.emit('levelup', { level: this.level });
  }
  /** 力の選択肢を引きます。無限龍戦では、鱗に関わる力を除きます。@returns {Array<{id:string,evo:boolean}>} */
  _roll() {
    return rollChoices(this.lv, this.rng, 3, this.melee ? BANNED : null);
  }
  /** いま選んだときの、力の段階です。まとめて選ぶときは、その回数だけ上がります。@param {string} id 強化 @returns {number} */
  raised(id) {
    let l = this.lv[id] || 0;
    for (let i = 0; i < this.heap; i++) l = nextLv(id, l);
    return l;
  }
  /** 選択肢を引き直します。@returns {boolean} 引き直せたら真 */
  reroll() {
    if (!this.choices || this.rerolls <= 0) return false;
    this.rerolls--;
    this.choices = this._roll();
    return true;
  }
  /** 強化を選びます。@param {number} i 選択肢の番号 */
  choose(i) {
    const c = this.choices?.[i];
    if (!c) return;
    this.choices = null;
    // 神化には段階がないため、まとめた残りは、次に選ぶ分へ回します
    if (c.evo) this.pending += this.heap - 1;
    this.lv[c.id] = c.evo ? 1 : this.raised(c.id);
    this.pickT = (this.diff !== 'hard' && !this.endless && !this.trial && this.stageIndex > 0 && this.stageIndex <= 5) ? 16 : PICK_WAIT;
    this.st = this._stats();
    if (c.id === 'scale') this._mend();
    this.d.st = this.st;
    this.d.inv = Math.max(this.d.inv, 1);
    this.emit('chosen', { id: c.id, evo: c.evo });
  }

  /** 頭が自分の体に触れたかを調べ、触れたら輪を閉じます。閉じる前の予告も作ります。 */
  _detect() {
    const p = this.d.path,
      g = this.d.g,
      minArc = 19 * g * Math.min(1, this.d.size),
      L = p.length,
      grab = 2.3 * g * this.st.grab,
      look = 13 * g;
    let bd = 1e9,
      bk = -1,
      pd = 1e9,
      pk = -1;
    for (let k = 1; k < p.count - 1; k++) {
      const i = p.idx(k),
        arc = p.s - p.ps[i];
      if (arc > L) break;
      if (arc < minArc) continue;
      if (p.ps[i] < this.loopFrom - 1.5 * g) break;
      const x = p.px[i] - p.x,
        z = p.pz[i] - p.z,
        q = x * x + z * z;
      if (q < bd) {
        bd = q;
        bk = k;
      }
      const dot = x * Math.cos(p.dir) + z * Math.sin(p.dir);
      if (q < pd && (dot > 0 || q < 9 * g * g)) {
        pd = q;
        pk = k;
      }
    }
    this.preview = null;
    if (bk >= 0 && bd < grab * grab) {
      const poly = this._poly(bk);
      if (polyArea(poly) > 26 * g * g) {
        const arc = p.s - p.ps[p.idx(bk)];
        this.closeLoop(poly, arc / L);
        return;
      }
    }
    if (pk >= 0 && pd < look * look) {
      const poly = this._poly(pk);
      if (polyArea(poly) > 40 * g * g) this.preview = { poly, near: 1 - Math.sqrt(pd) / look, x: p.px[p.idx(pk)], z: p.pz[p.idx(pk)] };
    }
  }
  /** 頭から k 番目までの点で多角形を作ります(最大130点に間引きます)。@returns {number[]} */
  _poly(k) {
    const p = this.d.path,
      out = [p.x, p.z],
      st = Math.max(1, Math.floor(k / 130));
    for (let i = 1; i <= k; i += st) {
      const q = p.idx(i);
      out.push(p.px[q], p.pz[q]);
    }
    return out;
  }

  /**
   * 輪を閉じ、内側を喰います。
   * @param {number[]} poly 多角形 @param {number} ratio 体のうち輪に使った割合 @param {number} [wide] 輪を広げる倍率です。刻止めの解除で使います
   */
  closeLoop(poly, ratio, wide = 1) {
    const st = this.st,
      tail = ratio > st.tailAt;
    if (wide === 1) this.loopFrom = this.d.path.s;
    if (this.halt) return this._hold(poly, ratio);
    this.noLoopT = 0;
    this.loops++;
    const power = st.power * Math.pow(this.d.g * Math.max(1, this.d.size), 2) * this.d.bulk * wide * (tail ? st.tailPow : 1) * this.trait.power() * this._zeal(),
      chain = this.chain;
    if (tail) {
      this.tails++;
    }
    const r = this.devour(poly, (1 + st.pull) * wide, power, tail ? 'tail' : 'loop');
    this.d.stamina = Math.min(1, this.d.stamina + (0.1 + r.n * 0.012) * st.breath);
    if (tail && r.n >= 5) this.d.stamina = Math.min(1, this.d.stamina + 0.35);
    if (st.echo)
      for (let i = 1; i <= st.echo; i++)
        this.pend.push({ t: 0.55 * i, poly, k: Math.pow(st.echoScale, i) * (1 + st.pull), power: power * st.echoPow, src: 'echo' });
    if (st.bolt) this._bolts(r.cx, r.cz, st.bolt, poly);
    if (st.frost) {
      const R = (20 + st.frost * 9) * this.d.g;
      for (const e of this.foes.list) if (Math.hypot(e.x - r.cx, e.z - r.cz) < R) e.cold = 1.6 + st.frost * 0.7;
      this.bullets = this.bullets.filter((b) => {
        const hit = Math.hypot(b.x - r.cx, b.z - r.cz) < R;
        if (hit) this.emit('ice', { x: b.x, z: b.z });
        return !hit;
      });
      for (const B of this.lords) if (Math.hypot(B.x - r.cx, B.z - r.cz) < R * 1.5) B.cold = Math.min(2.6, 1 + st.frost * 0.4);
      this.emit('frost', { x: r.cx, z: r.cz, r: R });
    }
    if (st.meteor && (++this.meteorN % 2 === 0 || st.tentsui)) for (let i = 0; i < st.meteor * (st.tentsui ? 1.6 : 1); i++) this._meteor(0.5 + i * 0.16);
    if (st.wave && r.n)
      this.arts.add(
        new Michishio(this, true, 1, {
          x: r.cx,
          z: r.cz,
          r0: r.rad * 0.8,
          reach: 7 + st.wave * 2.5,
          force: 0.3 + st.wave * 0.08,
          rgb: this.look.glow.map((v) => v * 0.7),
        }),
      );
    if (st.vortex) {
      const w = { x: r.cx, z: r.cz, t: 0, dur: 1.1, r: (22 + st.vortex * 5) * this.d.g };
      this.swirls.push(w);
      this.emit('vortex', w);
    }
    if (st.blackhole) this.holes.push({ x: r.cx, z: r.cz, t: 0, dur: 3.2, r: Math.max(11, r.rad * 1.1), tick: 0 });
    this.trait.loop(r, poly, this.chain > chain);
    this.arts.looped(r);
    if (this.tutorial === 0 && r.n > 0) {
      this.tutorial = 1;
      this.guide = null;
      this.emit('tutorial', { step: 1 });
    } else if (this.tutorial === 1 && r.n >= 8) {
      this.tutorial = 2;
      this.emit('tutorial', { step: 2 });
    }
  }
  /** 時が止まっている間に閉じた輪を、動き出すときまで取っておきます。@param {number[]} poly 多角形 @param {number} ratio 体のうち輪に使った割合 */
  _hold(poly, ratio) {
    let cx = 0,
      cz = 0,
      rad = 0;
    const m = poly.length / 2;
    for (let i = 0; i < poly.length; i += 2) {
      cx += poly[i] / m;
      cz += poly[i + 1] / m;
    }
    for (let i = 0; i < poly.length; i += 2) rad += Math.hypot(poly[i] - cx, poly[i + 1] - cz) / m;
    this.halt.loops.push({ poly, ratio, cx, cz, rad });
    this.emit('hold', { poly, cx, cz, rad, n: this.halt.loops.length });
  }
  /** 共鳴(連の数)と背水(残りの鱗)による、輪の力の倍率です。@returns {number} */
  _zeal() {
    return (1 + Math.min(40, this.chain) * this.st.reson) * (this.scales <= 1 ? 1 + this.st.edge : 1);
  }
  /**
   * 多角形の内側にある物・敵・弾・主を喰います。敵と主にとどめを刺せるのは、自分の体で閉じた輪(loop・tail)だけです。
   * @param {number[]} poly 多角形 @param {number} k 広げる倍率 @param {number} power 力 @param {string} src 原因 @returns {{n:number,cx:number,cz:number,rad:number}} 結果
   */
  devour(poly, k, power, src) {
    let cx = 0,
      cz = 0;
    const m = poly.length / 2;
    for (let i = 0; i < poly.length; i += 2) {
      cx += poly[i];
      cz += poly[i + 1];
    }
    cx /= m;
    cz /= m;
    let R = 0,
      avg = 0;
    for (let i = 0; i < poly.length; i += 2) {
      const q = Math.hypot(poly[i] - cx, poly[i + 1] - cz);
      R = Math.max(R, q);
      avg += q / m;
    }
    const R2 = Math.pow(R * k, 2),
      ik = 1 / k,
      inside = (x, z) => {
        const a = x - cx,
          b = z - cz;
        return a * a + b * b < R2 && inPoly(cx + a * ik, cz + b * ik, poly);
      };
    let n = 0,
      lamps = 0,
      mass = 0,
      big = 0,
      bul = 0,
      foes = 0,
      cracked = 0;
    this.grid.box(cx - R * k, cz - R * k, cx + R * k, cz + R * k, (o) => {
      if (!inside(o.x, o.z)) return;
      if (this._hitObj(o, power, cx, cz)) {
        n++;
        mass += o.mass;
        big = Math.max(big, o.tier);
      } else cracked++;
    });
    for (const e of [...this.foes.list])
      if (inside(e.x, e.z) && this.hitFoe(e, power * 1.4, src, cx, cz)) {
        n++;
        foes++;
        if (e.kind === 'lamp') lamps++;
      }
    this.bullets = this.bullets.filter((b) => {
      if (!inside(b.x, b.z)) return true;
      bul++;
      if (this.st.reflect) this.bolts.push({ x: b.x, z: b.z, a: Math.atan2(b.z - cz, b.x - cx), t: 0, p: 0.6 + this.st.reflect * 0.5 });
      else this.emit('ice', { x: b.x, z: b.z });
      return false;
    });
    bul += this.arts.devour(inside);
    let bossHit = false;
    for (const B of this.lords) {
      // 生き残りの力は、主への傷を別に決めます
      const strike=loopStrike(B,inside,src,poly,this);
      if(!strike)continue;
      const {part,whole,share}=strike;
      const main = (src === 'loop' || src === 'tail') && !this.stand.sparing;
      let dmg = (main ? (src === 'tail' ? 1.6 * (this.st.kamigui ? 2 : 1) : 1) : 0.25) * (0.75 + 0.25 * this.st.power) * part * this.trait.bite * this.st.slay;
      if (main) dmg = whole ? B.hp : Math.min(dmg, strike.cap);
      B.hit(dmg, main);
      bossHit = true;
      this.emit('bossHit', { x: B.x, z: B.z, dmg, whole, share, dead: B.dead, main, B });
    }
    if (src === 'loop' || src === 'tail') {
      if (n >= 3 || bossHit) {
        this.chain += 1;
        this.chainT = this.st.chainTime;
        this.bestChain = Math.max(this.bestChain, this.chain);
      }
      this.bestLoop = Math.max(this.bestLoop, n);
    }
    const mul = 1 + Math.min(20, this.chain) * 0.06 * this.st.chainGain,
      bonus = (n >= 60 ? 1.5 : n >= 30 ? 1.3 : n >= 15 ? 1.15 : 1) * (n >= 15 ? 1 + this.st.feast : 1);
    if (this.st.sento && foes && FATAL.has(src)) this._sparks(Math.min(12, foes), cx, cz, this.st.wispPow);
    // 自分の体で閉じた輪だけが、出来事を囲めます
    if (src === 'loop' || src === 'tail') mass += this.happen.loop(inside, lamps, mass);
    this.gain(src === 'stand' ? this.stand.share(mass) : mass * mul * bonus);
    this.emit('loop', { poly, k, n, mass, big, cx, cz, rad: avg * k, src, chain: this.chain, bul, foes, cracked, bossHit, mul, erase: this.erasing });
    return { n, cx, cz, rad: avg * k };
  }
  /** ほかの龍が、星を1つ吸いこみます。自分の喰った量には数えません。@param {object} o 物 @param {number} x 吸いこむ先X @param {number} z 吸いこむ先Z */
  drain(o, x, z) {
    o.st = 1;
    o.cx = x;
    o.cz = z;
    o.ft = 0;
    o.fd = 0.5;
    this.alive--;
    this.dyn.push(o);
    this.melee?.lost(o);
  }
  /** 喰った量を足し、世界を満たします。満ち具合は、実際に喰った物の量だけで決めます。連やおまけの分は、得点と育ちにだけ入れます。@param {number} mass 量 */
  _fill(mass) {
    this.eatenMass += mass;
    if (!this.melee && (this.phase === 'feast' || this.phase === 'intro')) this.gauge = Math.max(this.gauge, Math.min(this.gaugeCap, this.eatenMass / this.goal));
  }
  /** 物に力を加えます。@returns {boolean} 喰えたら真 */
  _hitObj(o, power, cx, cz) {
    o.hp -= power * (o.tier > 2 ? this.st.crush : 1);
    if (o.hp > 0.01) {
      this.dyn.push(o);
      o.shake = 1;
      this.emit('crack', { o });
      return false;
    }
    o.st = 1;
    o.cx = cx;
    o.cz = cz;
    o.ft = 0;
    o.fd = 0.55 + this.rng.next() * 0.5 + o.tier * 0.09;
    this.alive--;
    this.eaten++;
    if (!this.stand.wiping) {
      this._fill(o.mass);
      this.boss?.feed?.graze();
    }
    this.dyn.push(o);
    this.trait.broke(o);
    this.melee?.lost(o);
    return true;
  }
  /**
   * 敵に力を加えます。自分の体で閉じた輪のほかは、弱らせるところまでで、とどめを刺せません。金の宝珠だけは、頭で触れても喰えます。
   * @param {object} e 敵 @param {number} p 力 @param {string} src 原因 @returns {boolean} 倒したら真
   */
  hitFoe(e, p, src, cx = this.d.x, cz = this.d.z) {
    if (e.hp <= 0) return false;
    const fatal = FATAL.has(src) || (GOOD.has(e.kind) && src === 'bite');
    // 行列の灯は、技では弱りません。囲むか、頭で触れるまで、列のまま進みます
    if (!fatal && e.kind === 'lamp') return false;
    if (!fatal && (e.weak || e.hp - p <= FAINT)) {
      if (!e.weak) {
        e.weak = true;
        e.hp = FAINT;
        this.emit('weak', { x: e.x, z: e.z });
      }
      return false;
    }
    e.hp -= p;
    if (e.hp > 0) {
      if (src !== 'fire') this.emit('foeHit', { x: e.x, z: e.z });
      return false;
    }
    const at = this.foes.list.indexOf(e);
    if (at >= 0 && src !== 'bite') this.foes.list.splice(at, 1);
    this.kills++;
    this.trait.kill(e);
    this.gain(FOE[e.kind].xp * (1 + this.stageIndex * 0.12) * this.st.hunt);
    this.emit('kill', { x: e.x, z: e.z, kind: e.kind, r: e.r, cx, cz });
    if (e.kind === 'gold') {
      this.refresh();
      this.pending++;
      this.score += 800;
      this.emit('treasure', { x: e.x, z: e.z });
    }
    return true;
  }
  /** 量を得ます。育ちと得点に反映します。龍戦では、体の長さにも反映します。@param {number} m 量 */
  gain(m) {
    this.score += m * 10 * (1 + this.chain * 0.1);
    // 生き残りの一掃で、体が一気に育たないようにします
    if (!this.stand.wiping) {
      this.trait.fed(m);
      this.melee?.eat(m);
    }
    this.nourish(this.melee ? Math.min(m, this.melee.most) : m);
  }
  /** 次の力までの育ちだけを進めます。@param {number} m 量 */
  nourish(m) {
    this.xp += m * this.st.xp * (this.phase === 'ascend' ? 0 : 1);
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++;
      this.pending++;
    }
  }
  /** 着いた所の番号です。虚空ノ龍に会ったら、銀漢の次まで着いたことにします。@returns {number} */
  get reached() {
    return this.awake ? LAST + 1 : this.stageIndex;
  }
  /** 満ち具合の上限です。番人を喰うまでは、満ちきりません。@returns {number} */
  get gaugeCap() {
    return this.midDone ? 1 : MID_CAP;
  }
  /** 息と刹那を満たし、少しの間だけ守ります。 */
  refresh() {
    this.d.stamina = 1;
    this.d.inv = Math.max(this.d.inv, 1.2);
    this.perilCd = 0;
    this.emit('heal');
  }
  /** 頭のまわりの小さな物を、直接喰います。 */
  _bite() {
    const d = this.d,
      s = Math.max(1, d.size),
      R = this.st.magnet * d.g * s,
      pw = this.st.power * (d.g * s) ** 2;
    let n = 0,
      m = 0;
    const ex = d.st.phoenix ? 3 : 0,
      N = this.bodyN;
    // 不死鳥の炎があるときだけ、体のまわり全体を調べます
    let x0 = d.x,
      z0 = d.z,
      x1 = d.x,
      z1 = d.z;
    if (ex)
      for (let i = 0; i < N; i++) {
        x0 = Math.min(x0, this.bodyPts[i * 2]);
        x1 = Math.max(x1, this.bodyPts[i * 2]);
        z0 = Math.min(z0, this.bodyPts[i * 2 + 1]);
        z1 = Math.max(z1, this.bodyPts[i * 2 + 1]);
      }
    const w = Math.max(R, (ex + 1) * d.g, 1.6 * d.g) + this.grid.pad;
    this.grid.box(x0 - w, z0 - w, x1 + w, z1 + w, (o) => {
      if (o.tier > 2) return;
      const x = o.x - d.x,
        z = o.z - d.z,
        q = x * x + z * z,
        rr = o.tier === 1 ? R + o.r * this.dwarf : 1.6 * d.g * s + o.r * this.dwarf * 0.5;
      if (q < rr * rr && (o.tier === 1 || pw >= 2.2)) {
        if (this._hitObj(o, 99, d.x, d.z)) {
          o.fd = 0.3;
          o.direct = true;
          n++;
          m += o.mass;
        }
      } else if (ex)
        for (let i = (o.ti * 3) % 6; i < N; i += 6) {
          const a = o.x - this.bodyPts[i * 2],
            b = o.z - this.bodyPts[i * 2 + 1];
          if (a * a + b * b < Math.pow((ex + 1) * d.g, 2)) {
            if (this._hitObj(o, 99, o.x, o.z)) {
              n++;
              m += o.mass;
            }
            break;
          }
        }
    });
    if (n) {
      this.gain(m);
      this.emit('bite', { n, x: d.x, z: d.z });
    }
  }
  /** スペースの技を出せるかどうかです。@returns {boolean} */
  get canRoar() {
    return this.roarT <= 0 && this.d.stamina >= this.skill.need;
  }
  /** 加速の出だしに、龍ごとの技を出します。息を使います。龍王と龍槍は、どの龍の技にも同じように重なります。 */
  _cast() {
    const d = this.d,
      R = 16 * this.st.roar * d.might;
    this.roarT = this.roarMax = this.skill.wait * this.st.roarWait;
    d.stamina -= this.skill.cost;
    if (this.st.ryuou)
      this.sweep(
        (x, z) => Math.hypot(x - d.x, z - d.z) < R,
        (b) => this.bolts.push({ x: b.x, z: b.z, a: Math.atan2(b.z - d.z, b.x - d.x), t: 0, p: this.st.lancePow }),
      );
    if (this.st.lance) this._sparks(this.st.lance, d.x, d.z, this.st.lancePow, d.dir);
    this.skill.cast();
    this.emit('roar', { x: d.x, z: d.z, a: d.dir, id: this.form.skill });
  }
  /** 条件に合う場所の弾を消します。@param {(x:number,z:number)=>boolean} on 位置から、消すかを返す関数 @param {(b:object)=>void} [fn] 消した弾を受け取る関数。ないときは、氷の粒に変えます */
  sweep(on, fn) {
    this.bullets = this.bullets.filter((b) => {
      if (!on(b.x, b.z)) return true;
      if (fn) fn(b);
      else this.emit('ice', { x: b.x, z: b.z });
      return false;
    });
  }
  /** 星を1つ、決めた場所へ落とします。@param {number} x 位置X @param {number} z 位置Z @param {number} t 落ちるまでの秒数 @param {number} r 半径 @param {number} p 力 @param {string} [src] 原因 */
  dropStar(x, z, t, r, p, src = 'art') {
    this.emit('meteor', { x, z, t, r });
    this.pend.push({
      t,
      fn: () => {
        const n = this.blast(x, z, r, p, src);
        this.emit('meteorHit', { x, z, r, n });
      },
    });
  }
  /**
   * 敵を追う光を放ちます。龍槍・蛍火・千燈が使います。
   * @param {number} n 数 @param {number} x 位置X @param {number} z 位置Z @param {number} p 力 @param {number|null} [a] 向き。ないときは、まわりへ均等に放ちます
   */
  _sparks(n, x, z, p, a = null) {
    for (let i = 0; i < n && this.bolts.length < 90; i++)
      this.bolts.push({ x, z, a: a === null ? (i / n) * 6.283 + this.time : a + (i - (n - 1) / 2) * 0.22, t: 0, p });
  }
  /** 鱗を1枚戻します。上限を超える分は増えません。@returns {boolean} 増えたら真 */
  _mend() {
    if (this.melee || this.scales >= SCALES) return false;
    this.scales++;
    this.scaleTop = Math.max(this.scaleTop, this.scales);
    this.emit('mend', { left: this.scales, x: this.d.x, z: this.d.z });
    return true;
  }
  /**
   * 頭に当たったときの処理です。鱗があれば1枚割れて耐え、なければ旅が終わります。練習の間は、知らせるだけです。
   * 無限龍戦には鱗がないため、どんな攻撃でも、1度当たれば終わります。夢幻大蛇との戦いでは、頭の攻撃だけが鱗を割り、小龍の攻撃は体を縮めます。
   * @param {string} by 原因 @returns {boolean} 終わったら真
   */
  hurt(by) {
    const d = this.d;
    if (d.inv > 0 || this.over || this.phase === 'ascend' || this.phase === 'bigbang' || this.phase === 'gather') return false;
    // 920億光年まで育つと、虚空ノ龍の攻撃は、もう効きません
    if (this.boss?.tame) return false;
    if (this.boss?.scar && !this.boss.lethal(this.actor)) {
      if (this.mortal) this.boss.scar();
      return false;
    }
    if (this.tutorial >= 3) this.hitAt ??= this.reached;
    if (this.practice) {
      d.inv = 2;
      this.chain = 0;
      this.emit('practice', { by, x: d.x, z: d.z });
      return false;
    }
    if (this.tutorial < 3 || !this.mortal) return false;
    if (this.scales > 0) {
      this.scales--;
      d.inv = this.shield = 2.2 * this.st.guard;
      if (this.st.gekirin) {
        const r = 26 * d.g;
        this.blast(d.x, d.z, r, 6 * this.st.power * d.g * d.g, 'art', 0.3);
        this.emit('wrath', { x: d.x, z: d.z, r });
      }
      // 立て直せるように、まわりの弾も払います
      this.bullets = this.bullets.filter((b) => Math.hypot(b.x - d.x, b.z - d.z) > 16 * d.g);
      this.emit('scale', { by, left: this.scales, x: d.x, z: d.z });
      return false;
    }
    if (this.stand.take(by)) return false;
    this.over = 'dead';
    this.killer = by;
    this.stageTimes.push(this.stageT);
    this.emit('dead', { by, x: d.x, z: d.z });
    return true;
  }
  /** 敵の龍が輪を閉じたときの処理です。囲まれた物は消え、囲まれたほかの龍も傷つきます。@param {number[]} poly 多角形 @param {Boss} by 輪を閉じた龍 */
  enemyLoop(poly, by) {
    const hit = inPoly(this.d.x, this.d.z, poly);
    let x0 = 1e9,
      z0 = 1e9,
      x1 = -1e9,
      z1 = -1e9;
    for (let i = 0; i < poly.length; i += 2) {
      x0 = Math.min(x0, poly[i]);
      x1 = Math.max(x1, poly[i]);
      z0 = Math.min(z0, poly[i + 1]);
      z1 = Math.max(z1, poly[i + 1]);
    }
    // 無限龍戦では、世界じゅうで輪が閉じます。画面の外の輪は、見せも鳴らしもしません
    const { x, z, g } = this.d,
      far = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) / g;
    if (!this.melee || hit || far < NEAR_LOOP) this.emit('enemyLoop', { poly, hit, far, by, x: (x0 + x1) / 2 });
    this.grid.box(x0, z0, x1, z1, (o) => {
      if (!inPoly(o.x, o.z, poly)) return;
      o.st = 1;
      o.cx = by.x;
      o.cz = by.z;
      o.ft = 0;
      o.fd = 0.9;
      o.dark = true;
      this.alive--;
      this.dyn.push(o);
      this.melee?.lost(o);
    });
    for (const B of this.lords) if (B !== by && !B.dead && inPoly(B.x, B.z, poly)) B.coiled(by, poly);
    if (hit) this.hurt('coil');
  }

  /** 虚空ノ龍の体と、世界を囲む外壁の体が、合わさって閉じたときの処理です。内側にいると、傷つきます。@param {number[]} poly 多角形 @param {Boss} by 輪を閉じた龍 */
  snap(poly, by) {
    const hit = inPoly(this.d.x, this.d.z, poly);
    this.emit('enemyLoop', { poly, hit });
    if (hit) this.hurt(by.def.head ? 'cage' : 'bind');
  }
  /** 喰われた物を、自分の龍から離れた所だけ、元に戻します。 */
  restock() {
    const back = this.objs.filter((o) => o.st && o.st !== 9 && Math.hypot(o.x - this.d.x, o.z - this.d.z) > 70 * this.d.g);
    for (const o of back) {
      o.st = 0;
      o.hp = o.max;
      o.direct = o.dark = o.toCenter = false;
    }
    this.alive += back.length;
    if (back.length) this.emit('regrow', { list: back });
  }

  /** 弾を撃ちます。@param {number} x 位置X @param {number} z 位置Z @param {number} a 向き @param {number} s 速さ */
  shoot(x, z, a, s) {
    const v = s * this.hard.shot;
    if (this.bullets.length < 420) this.bullets.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, t: 0, k: this.lag, by: this.actor });
  }
  /**
   * いま技を出している龍に合わせた、技の大きさの基準です。無限龍戦のボスは体が大きいため、技の範囲も同じ倍率で広がります。虚空ノ龍の第2の姿では、自分の龍が育つほど狭くなります。
   * @returns {number}
   */
  get foeG() {
    return this.d.g * (this.actor?.def.wide || 1) * (this.actor?.scope || 1);
  }
  /** 範囲の広い技の、時間の延び方です。広い分だけ遅く進めて、逃げる時間を残します。@returns {number} 1がふつう */
  get lag() {
    return Math.sqrt(this.actor?.def.wide || 1);
  }
  /** 予告つきの着弾点を置きます。 */
  zone(x, z, r, dur) {
    this.zones.push({ x, z, r, dur: dur * this.hard.warn * this.lag, t: 0, by: this.actor });
  }
  /** 広がる輪の衝撃波を出します。@param {number} x 中心X @param {number} z 中心Z @param {number} s 広がる速さ @param {number} [gap] 切れ目の幅(ラジアン) */
  ringWave(x, z, s, gap = 0.78) {
    this.rings.push({ x, z, r: 2, s: s * this.hard.shot * this.lag, t: 0, max: 62 * this.foeG, a: this.rng.range(0, 6.283), gap, by: this.actor });
  }
  /** 回る光線を出します。@param {object} src 出どころ @param {number} a 向き @param {number} w 回る速さ @param {number} warn 予告の秒数 @param {number} dur 照射の秒数 */
  beam(src, a, w, warn, dur) {
    this.beams.push({ src, a, w: w * this.hard.shot, warn: warn * this.hard.warn * this.lag, dur, t: 0, len: 95 * this.foeG, k: this.lag, by: this.actor });
  }

  /** 弾と、味方の火の玉を動かします。 */
  _bullets(dt) {
    const d = this.d,
      A = this.rim.r,
      hr = (this.headR + 0.15) * d.g,
      rb = 1.35 * d.g * d.size,
      gap = (d.length / (this.bodyN - 1)) * 2,
      B = this.bodyPts;
    const keep = [];
    for (const b of this.bullets) {
      b.t += dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.t > 7 || b.x * b.x + b.z * b.z > A * A) continue;
      const x = b.x - d.x,
        z = b.z - d.z,
        fat = hr + ((b.k || 1) - 1) * 0.7 * d.g;
      if (x * x + z * z < fat * fat) {
        // 加速している間と無敵の間は、弾をすり抜けます
        if (!d.dashing && d.inv <= 0) {
          this.hurt('bullet');
          continue;
        }
      }
      if (this.melee?.graze(b, (u, v, R) => Math.hypot(b.x - u, b.z - v) < (R.girth + (b.k || 1) * 0.7 - 0.55) * d.g, 0.3)) continue;
      let hit = false;
      for (let i = 4; i < this.bodyN; i++) {
        const q = Math.hypot(b.x - B[i * 2], b.z - B[i * 2 + 1]);
        if (q < rb) {
          hit = true;
          break;
        }
        // 遠いときは、届きようのない点を飛ばします
        i += Math.floor((q - rb) / gap);
      }
      if (hit) {
        this.emit('block', { x: b.x, z: b.z });
        this.trait.block(b);
        if (this.st.ward) {
          d.stamina = Math.min(1, d.stamina + 0.012 * this.st.ward);
          this.gain(0.3 * this.st.ward);
        }
        continue;
      }
      keep.push(b);
    }
    this.bullets = keep;
    const sc = d.g;
    this.bolts = this.bolts.filter((b) => {
      b.t += dt;
      let tx = 0,
        tz = 0,
        bd = 1e9,
        tg = null;
      for (const B of this.lords) {
        const q = Math.hypot(B.x - b.x, B.z - b.z) * 0.6;
        if (B.dead || q > bd) continue;
        bd = q;
        tg = B;
        tx = B.x;
        tz = B.z;
      }
      for (const e of this.foes.list) {
        // もう弱っている敵は狙いません
        if (e.weak) continue;
        const q = Math.hypot(e.x - b.x, e.z - b.z);
        if (q < bd) {
          bd = q;
          tg = e;
          tx = e.x;
          tz = e.z;
        }
      }
      if (tg) {
        const want = Math.atan2(tz - b.z, tx - b.x);
        let df = want - b.a;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        b.a += clamp(df, -7 * dt, 7 * dt);
      }
      const s = 38 * sc;
      b.x += Math.cos(b.a) * s * dt;
      b.z += Math.sin(b.a) * s * dt;
      if (tg && Math.hypot(tx - b.x, tz - b.z) < tg.r + 1.2 * sc) {
        if (tg.wound) tg.wound(0.05 * b.p);
        else {
          if (b.ice) tg.ice = Math.max(tg.ice || 0, 1.6);
          this.hitFoe(tg, b.p, 'bolt');
        }
        this.emit('spark', { x: b.x, z: b.z });
        return false;
      }
      return b.t < 3;
    });
  }
  /** 着弾点・衝撃波・光線を進めます。 */
  _hazards(dt) {
    const d = this.d;
    this.zones = this.zones.filter((q) => {
      q.t += dt;
      if (q.t < q.dur) return true;
      this.emit('boom', { x: q.x, z: q.z, r: q.r });
      if (Math.hypot(q.x - d.x, q.z - d.z) < q.r + d.g * 0.4) this.hurt('mortar');
      this.melee?.graze(q, (x, z) => Math.hypot(q.x - x, q.z - z) < q.r);
      return false;
    });
    this.rings = this.rings.filter((q) => {
      q.t += dt;
      q.r += q.s * dt;
      if (Math.abs(Math.hypot(q.x - d.x, q.z - d.z) - q.r) < 0.8 * d.g && !gapHit(q, d.x, d.z)) this.hurt('ring');
      this.melee?.graze(q, (x, z) => Math.abs(Math.hypot(q.x - x, q.z - z) - q.r) < 0.8 * d.g && !gapHit(q, x, z));
      return q.r < q.max;
    });
    this.beams = this.beams.filter((q) => {
      q.t += dt;
      if (q.src.dead || q.src.stagger > 0) return false;
      if (q.t > q.warn) q.a += q.w * dt;
      /** 光線の上かどうかを調べます。 */
      const on = (px, pz) => {
        const x = px - q.src.x,
          z = pz - q.src.z,
          u = x * Math.cos(q.a) + z * Math.sin(q.a);
        return u > 0 && u < q.len && Math.abs(-x * Math.sin(q.a) + z * Math.cos(q.a)) < 1.5 * (q.k || 1) * d.g;
      };
      if (q.t > q.warn) {
        if (on(d.x, d.z)) this.hurt('beam');
        this.melee?.graze(q, on);
      }
      return q.t < q.warn + q.dur;
    });
  }
  /**
   * 円の範囲を喰います。
   * @param {number} x 中心X @param {number} z 中心Z @param {number} r 半径 @param {number} power 力 @param {string} src 原因 @param {number} [bite] 主に当たったときに減らす量 @returns {number} 喰った数
   */
  blast(x, z, r, power, src, bite = 0.06) {
    return this.strike((a, b, s) => (a - x) ** 2 + (b - z) ** 2 < (r + s) ** 2, power, src, x, z, bite, r);
  }
  /**
   * 条件に合う場所の物・敵・主に、力を加えます。
   * @param {(x:number,z:number,r:number)=>boolean} hit 位置と大きさから、当たるかを返す関数 @param {number} power 力 @param {string} src 原因 @param {number} x 吸いこむ中心X @param {number} z 吸いこむ中心Z @param {number} bite 主に当たったときに減らす量 @param {number} reach 中心から届く距離。この範囲の物だけを調べます @returns {number} 喰った数
   */
  strike(hit, power, src, x, z, bite, reach) {
    let n = 0,
      m = 0;
    const w = reach + this.grid.pad * 0.4;
    this.grid.box(x - w, z - w, x + w, z + w, (o) => {
      if (!hit(o.x, o.z, o.r * this.dwarf * 0.4) || !this._hitObj(o, power, x, z)) return;
      n++;
      m += o.mass;
    });
    for (const e of [...this.foes.list]) if (hit(e.x, e.z, e.r)) this.hitFoe(e, power, src, x, z);
    for (const B of this.lords) if (!B.dead && hit(B.x, B.z, B.r) && B.stagger <= 0) B.wound(bite * Math.min(3, power));
    if (n) this.gain(m);
    return n;
  }
  /** 近くの物や敵に雷を落とします。 */
  _bolts(x, z, n, poly) {
    const R = 46 * this.d.might,
      c = [];
    for (const e of this.foes.list) {
      const q = Math.hypot(e.x - x, e.z - z);
      if (q < R && !e.weak) c.push([q * 0.5, e, 1]);
    }
    this.grid.disc(x, z, R, (o) => o.tier > 1 && c.push([Math.hypot(o.x - x, o.z - z) + this.rng.next() * 14, o, 0]));
    c.sort((a, b) => a[0] - b[0]);
    const p = 1.6 * this.st.power * this.d.might,
      hits = [];
    for (const [, t, foe] of c.slice(0, n)) {
      hits.push([t.x, t.z]);
      this.blast(t.x, t.z, 2.6 * this.d.might, p, 'bolt');
      if (foe) this.hitFoe(t, p, 'bolt');
    }
    for (const B of this.lords)
      if (Math.hypot(B.x - x, B.z - z) < R) {
        hits.push([B.x, B.z]);
        B.wound(0.12);
      }
    if (hits.length) this.emit('bolt', { x, z, hits });
    if (this.st.tenrai && hits.length) {
      const l = hits[hits.length - 1];
      this.pend.push({
        t: 0.22,
        fn: () => {
          const s = this.st;
          const keep = s.tenrai;
          s.tenrai = false;
          this._bolts(l[0], l[1], n, poly);
          s.tenrai = keep;
        },
      });
    }
  }
  /** 流星を1つ予約します。@param {number} t 落ちるまでの秒数 */
  _meteor(t) {
    const g = this.d.g,
      c = [],
      foe = this.foes.list;
    this.grid.disc(this.d.x, this.d.z, 40 * g, (o) => c.push(o));
    const tg = foe.length && this.rng.next() < 0.45 ? this.rng.pick(foe) : c.length ? this.rng.pick(c) : null;
    if (!tg) return;
    this.dropStar(tg.x, tg.z, t + 0.35, (this.st.tentsui ? 10 : 6.5) * g, 2.4 * this.st.power * this.st.meteorPow * g * g, 'meteor');
  }
  /** 強化による自動の術(炎・珠・影・残環・黒環)を進めます。 */
  _arts(dt) {
    const d = this.d,
      g = d.g,
      st = this.st,
      B = this.bodyPts,
      // 龍戦でボスを倒した力がある間は、自動の攻撃が早く出ます
      fast = dt * (this.melee?.quick ?? 1);
    const ready = [];
    this.pend = this.pend.filter((p) => {
      p.t -= dt;
      if (p.t > 0) return true;
      ready.push(p);
      return false;
    });
    for (const p of ready) p.fn ? p.fn() : this.devour(p.poly, p.k, p.power, p.src);
    if (st.fire) {
      this.fireT -= fast;
      if (this.fireT <= 0) {
        this.fireT = 0.13;
        const i = this.bodyN - 1 - this.rng.int(6);
        this.fires.push({ x: B[i * 2], z: B[i * 2 + 1], t: 0 });
      }
    }
    this.fires = this.fires.filter((f) => {
      f.t += dt;
      f.k = (f.k || 0) - dt;
      if (f.k <= 0) {
        f.k = 0.4;
        this.blast(f.x, f.z, (2 + st.fire * 0.45) * d.might, 0.55 * st.fire * d.might, 'fire');
      }
      return f.t < Math.min(5, 1.6 + st.fire * 0.4);
    });
    if (st.orb) {
      const R = (st.kuyo ? 11 : 7) * g;
      for (let i = 0; i < st.orb; i++) {
        const a = this.time * (st.kuyo ? 2.1 : 3) + (i / st.orb) * 6.283,
          x = d.x + Math.cos(a) * R,
          z = d.z + Math.sin(a) * R;
        for (const e of [...this.foes.list]) if (Math.hypot(e.x - x, e.z - z) < e.r + 1.3 * g) this.hitFoe(e, 6 * dt * st.orbPow, 'orb');
        this.orbK = (this.orbK || 0) + 1;
        if (this.orbK % 3 === 0) {
          let m = 0,
            n = 0;
          const w = 1.5 * g + this.grid.pad;
          this.grid.box(x - w, z - w, x + w, z + w, (o) => {
            if (o.tier > 2 || (o.x - x) ** 2 + (o.z - z) ** 2 >= (1.5 * g + o.r * this.dwarf) ** 2 || !this._hitObj(o, 0.6 * st.orbPow * g, d.x, d.z)) return;
            n++;
            m += o.mass;
          });
          if (n) {
            this.gain(m);
            this.emit('bite', { n, x, z });
          }
        }
      }
    }
    if (st.shadow) {
      this.shadowT -= fast;
      if (this.shadowT <= 0) {
        this.shadowT = Math.max(1.8, (st.soryu ? 3.4 : 7.5) - st.shadow * (st.soryu ? 0.25 : 1));
        const r = (8 + st.shadow * 1.4) * g,
          c = this.cluster(r, 46 * g);
        if (c) {
          this.emit('shadow', { x: c.x, z: c.z, r });
          this.pend.push({
            t: 0.85,
            fn: () => {
              const p = [];
              for (let i = 0; i < 28; i++) {
                const a = (i / 28) * 6.283;
                p.push(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
              }
              this.devour(p, 1, st.power * g * g * 0.8, 'shadow');
            },
          });
        }
      }
    }
    if (st.wisp && (this.wispT -= fast) <= 0) {
      this.wispT = 3;
      if (this.lords.length || this.foes.list.some((e) => !e.weak)) this._sparks(st.wisp, d.x, d.z, st.wispPow);
    }
    if (st.thorn) for (const e of this.foes.list) if (e.touch) this.hitFoe(e, 1.3 * st.thorn * dt, 'thorn');
    this.swirls = this.swirls.filter((w) => {
      w.t += dt;
      for (const e of this.foes.list) {
        const x = w.x - e.x,
          z = w.z - e.z,
          q = Math.hypot(x, z);
        if (q < w.r && q > 3 * g) {
          e.x += (x / q) * 22 * g * dt;
          e.z += (z / q) * 22 * g * dt;
        }
      }
      return w.t < w.dur;
    });
    this.holes = this.holes.filter((h) => {
      h.t += dt;
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.3;
        this.blast(h.x, h.z, h.r * (0.5 + h.t / h.dur), st.power * g * g * 0.5, 'hole');
      }
      for (const e of this.foes.list) {
        const x = h.x - e.x,
          z = h.z - e.z,
          q = Math.hypot(x, z) || 1;
        if (q < h.r * 2.4) {
          e.x += (x / q) * 16 * g * dt;
          e.z += (z / q) * 16 * g * dt;
        }
      }
      return h.t < h.dur;
    });
  }
  /** 物が多く集まる場所を探します。@param {number} r 半径 @param {number} R 探す範囲 @param {number} [tries] 候補の数 @returns {{x:number,z:number,s:number}|null} */
  cluster(r, R, tries = 14) {
    let best = null;
    const d = this.d,
      near = [];
    this.grid.disc(d.x, d.z, R + r, (o) => near.push(o));
    if (!near.length) return null;
    for (let i = 0; i < tries; i++) {
      const c = this.rng.pick(near);
      let s = 0;
      for (const o of near) if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 < r * r) s += o.hp <= this.st.power * d.g * d.g ? o.mass + 1 : 0.4;
      for (const e of this.foes.list) if ((e.x - c.x) ** 2 + (e.z - c.z) ** 2 < r * r) s += 4;
      if (!best || s > best.s) best = { x: c.x, z: c.z, s };
    }
    return best;
  }

  /** 満ち具合に応じて、龍の影・番人・界の龍を順に登場させます。 */
  _encounters() {
    if (!this.sighted && this.gauge >= SIGHT_AT) this._startSight();
    if (!this.midDone && !this.boss && this.gauge >= MID_AT) this._summon(this.stage.mid);
    if (this.midDone && !this.boss && this.gauge >= 1) {
      this.phase = 'omen';
      this.phaseT = 0;
      this.bullets = [];
      this.zones = [];
      // 龍の気配に、群れは散ります
      for (const e of this.foes.list) this.emit('vanish', { x: e.x, z: e.z });
      this.foes.list = [];
      this.rim.unwind();
      this.emit('omen', { def: this.lord });
    }
  }
  /** 界の龍を、頭上に通します。動きは Sight が受け持ちます。 */
  _startSight() {
    this.sighted = true;
    this.sight = new Sight(this.lord, this.rng.range(-0.05, 0.05), Math.cos(this.d.dir) < 0 ? 1 : -1);
    this.emit('sight', { def: this.lord });
  }
  /** 最後の界の龍を倒したあとの処理です。ふつうは虚空ノ龍が目を覚まし、夢幻大蛇が待つ旅では、その舞台へ移ります。@param {Boss} b 倒した龍 */
  _finale(b) {
    if (this.truth) this._truth(b);
    else this._awaken();
  }
  /** 界の龍を呼び出します。常闇ノ龍を喰ったあとは、端を塞いでいた虚空ノ龍が現れます。 */
  _summonDragon() {
    this.phase = 'boss';
    this.phaseT = 0;
    this._summon(this.awake ? VOID_TITAN : this.lord);
  }
  /** 地の底の虚空ノ龍が、動きはじめます。囲んでいた龍は飛び去り、代わりに、その巨大な体が世界を囲みます。頭が現れるまでの間は、当たっても傷つきません。@param {boolean} [skip] 第2の姿から始めるなら真(確認用の版で使います) */
  _awaken(skip = false) {
    this.awake = true;
    this._brace();
    this.phase = 'omen';
    this.phaseT = 0;
    this.gauge = 1;
    this.d.inv = Math.max(this.d.inv, 4.6);
    const def = this.wardrobe.dress(VOID_TITAN);
    this.rim.clasp(def);
    this._mark(true);
    if (!skip) return this.emit('awaken', { def, kit: { lv: this.rally.lv, arts: this.rally.arts, scales: this.scales } });
    this.phase = 'boss';
    this._summon(VOID_TITAN);
    this.boss.finish();
  }
  /** 虚空ノ龍と戦う前に、鱗を決まった枚数まで満たします。ここまで長く旅をしてきた人が、最後の戦いを楽しみきれるようにするためです。 */
  _brace() {
    while (this.scales < this.hard.brace && this._mend());
  }
  /**
   * すぐ先の危険を調べます。避けられないほど近いときは、時を遅くする「刹那」を発動します。
   * 一度当たると終わるため、理不尽な死を減らす仕組みです。発動のあとは、しばらく使えません。
   * @param {number} dt 秒
   */
  _sense(dt) {
    if (this.staged) {
      this.peril = this.ringed = 0;
      return;
    }
    this._senseRing(dt);
    this.peril = Math.max(0, this.peril - dt);
    this.perilCd = Math.max(0, this.perilCd - dt);
    if (this.perilCd > 0 || this.d.inv > 0 || this.d.dashing || this.tutorial < 3) return;
    const by = this._threat(0.3);
    if (!by) return;
    this.peril = 0.2 + 0.04 * this.st.calm;
    this.perilCd = Math.max(1.6, 5 - 0.7 * this.st.calm);
    this.emit('peril', { by });
  }
  /** 自分の頭が敵の龍の輪の中にあり、輪が閉じかけている間、時をゆっくりにします。抜け出すと、すぐ元に戻ります。@param {number} dt 秒 */
  _senseRing(dt) {
    const d = this.d,
      B = this.d.inv > 0 ? null : this.lords.find((q) => q.threat?.near > RINGED.near && inPoly(d.x, d.z, q.threat.poly));
    this.ringedCd = Math.max(0, this.ringedCd - dt);
    this.ringed = B ? Math.max(0, this.ringed - dt) : 0;
    if (!B || this.ringedCd > 0) return;
    this.ringed = RINGED.last;
    this.ringedCd = RINGED.wait;
    this.emit('peril', { by: 'coil' });
  }
  /** 遊びの流れを止めて見せる、演出の間かどうかです(界の龍の前ぶれ・次の世界へ昇る間・大爆発・倒れたあと)。@returns {boolean} */
  get staged() {
    return !!this.over || this.phase === 'omen' || this.phase === 'ascend' || this.phase === 'bigbang' || this.phase === 'gather';
  }
  /** 時がゆっくりになる場面かどうかです。演出の間と、時が止まっている間は、危険の直前に始まったスローも解きます。@returns {boolean} */
  get slow() {
    return !this.staged && !this.halt && (this.peril > 0 || this.ringed > 0);
  }
  /** 今の向きのまま進んだとき、T 秒以内に頭へ当たる物を探します。@param {number} T 秒 @returns {string|null} 原因 */
  _threat(T) {
    const d = this.d,
      vx = Math.cos(d.dir) * d.speed,
      vz = Math.sin(d.dir) * d.speed,
      hr = this.headR * d.g;
    /** 相対の動きから、T 秒以内に r まで近づくかを調べます。 */
    const meets = (x, z, ux, uz, r) => {
      const a = x - d.x,
        b = z - d.z,
        p = ux - vx,
        q = uz - vz,
        t = clamp(-(a * p + b * q) / (p * p + q * q || 1), 0, T);
      return (a + p * t) ** 2 + (b + q * t) ** 2 < r * r;
    };
    for (const b of this.bullets) if (meets(b.x, b.z, b.vx, b.vz, hr * 1.3)) return 'bullet';
    for (const e of this.foes.list)
      if (e.kind !== 'swarm' && !GOOD.has(e.kind) && !e.weak && e.born > 0.4 && meets(e.x, e.z, e.vx, e.vz, e.r + hr)) return 'touch';
    for (const q of this.zones) if (q.dur - q.t < T && Math.hypot(q.x - d.x, q.z - d.z) < q.r + hr) return 'mortar';
    for (const q of this.rings) {
      const o = Math.hypot(q.x - d.x, q.z - d.z) - q.r;
      if (o > 0 && o < q.s * T + hr && !gapHit(q, d.x, d.z)) return 'ring';
    }
    for (const t of [T / 3, (T * 2) / 3, T]) if (this.arts.danger(d.x + vx * t, d.z + vz * t, t, hr)) return 'art';
    for (const B of this.lords) {
      if (B.strikes) {
        if (B.strikes.some((q) => q.left < T && Math.hypot(q.x - d.x, q.z - d.z) < q.r)) return 'slam';
        continue;
      }
      if (!B.serpent) {
        if (meets(B.x, B.z, B.vx, B.vz, B.r * 0.75 + hr)) return 'touch';
        continue;
      }
      if (B.threat && B.threat.near > 0.6 && inPoly(d.x, d.z, B.threat.poly)) return 'dragon';
      if (Math.hypot(B.x - d.x, B.z - d.z) > B.serpent.length + 30 * d.g) continue;
      if (this.melee) {
        for (const t of [0, T / 3, (T * 2) / 3, T]) if (B.touches(d.x + vx * t, d.z + vz * t, (0.75 * B.girth + 1) * d.g)) return 'dragon';
        continue;
      }
      for (let i = 0; i < B.seen; i += 2) if (meets(B.pts[i * 2], B.pts[i * 2 + 1], 0, 0, (0.75 * B.girth + 1) * d.g)) return 'dragon';
    }
    return null;
  }
  /** 主を呼び出します。@param {object} def 番人か、界の龍の定義 */
  _summon(def) {
    const d = this.d;
    def = this.wardrobe.dress(def);
    this.foes.list = this.foes.list.filter((e) => Math.hypot(e.x - d.x, e.z - d.z) > 20 * d.g);
    this.bullets.length = 0;
    let x = 0,
      z = 0;
    if (def.truth) {
      x = d.x;
      z = d.z - 60 * d.g;
    } else if (def.speed > 0) {
      const a = Math.atan2(-d.z, -d.x),
        R = 44 * d.g;
      x = d.x + Math.cos(a) * R;
      z = d.z + Math.sin(a) * R;
      const q = Math.hypot(x, z),
        A = this.stage.arena * 0.8;
      if (q > A) {
        x *= A / q;
        z *= A / q;
      }
    }
    this.boss = new (def.vast ? VoidTitan : def.truth ? Hydra : def.arts ? Rival : Boss)(this, def, x, z);
    d.inv = Math.max(d.inv, 2);
    this.emit('boss', { def, x, z, mid: !def.arts });
  }
  /** 番人を喰った後の処理です。力を1つ得て、世界はまた満ちはじめます。@param {Boss} b 喰った番人 */
  _midDead(b) {
    this.midDone = true;
    this.score += 1500 * (this.stageIndex + 1);
    this.pending++;
    this.refresh();
    this.emit('bossDead', { x: b.x, z: b.z, def: b.def, mid: true });
  }
  /** 主を動かし、倒れたら次へ進めます。界の龍なら、世界ごと喰います。 */
  _boss(dt) {
    this.boss.update(dt);
    // 夢幻大蛇との戦いでは、傷を負わせた分だけ満ち、体も少しずつ大きくなります
    if (this.boss.heads) this.gauge = this.boss.along;
    if (!this.boss.dead) return;
    const b = this.boss;
    if (b instanceof VoidTitan) return this._shed();
    this.boss = null;
    this.zones = [];
    this.rings = [];
    this.beams = [];
    this.bullets = [];
    this.arts.clear();
    if (!b.def.arts) return this._midDead(b);
    this.pend = [];
    this.fires = [];
    this.holes = [];
    this.swirls = [];
    if (b instanceof Hydra) return this._truthDead(b);
    this.score += 4000 * (this.stageIndex + 1);
    this.slain++;
    this.refresh();
    this.emit('bossDead', { x: b.x, z: b.z, def: b.def, mid: false });
    const lv = this.arts.learn(b.def.art);
    // 最後の龍を倒したあとは、星が集まる演出に重ならないように、技の札を出しません
    if (!(b instanceof VoidApex)) this.emit('learn', { id: b.def.art, lv, x: b.x, z: b.z });
    this._mend();
    for (const e of this.foes.list) this.emit('kill', { x: e.x, z: e.z, kind: e.kind, r: e.r, cx: this.d.x, cz: this.d.z });
    this.foes.clear();
    if (b instanceof VoidApex) return this._gather(b);
    if (this.stageIndex === LAST) return this._finale(b);
    this._ascend();
  }
  /**
   * 第1の姿が倒れたあと、第2の姿との戦いを仕切り直します。虚空ノ龍は、外壁になっていた体をほどき、さらに大きくなって降りてきます。
   * 自分の龍も大きさをそろえ、広い舞台の真ん中で向かい合うところから始めます。間に流すムービーは、画面の側が受け持ちます。
   */
  _shed() {
    const d = this.d,
      p = d.path,
      k = FIELD.g / d.g,
      z = FIELD.r * FIELD.at;
    this.score += 20000;
    this._brace();
    this.zones = [];
    this.rings = [];
    this.beams = [];
    this.bullets = [];
    this.pend = [];
    this.fires = [];
    this.holes = [];
    this.swirls = [];
    this.arts.clear();
    this.foes.clear();
    // 体の形は変えずに、大きさをそろえ、相手の方を向けて置き直します
    p.transform(p.x, p.z - z / k, k);
    p.turn(-Math.PI / 2 - p.dir, p.x, p.z);
    d.g = FIELD.g;
    this.gMul = FIELD.g / (1 + (this.stage.swell ?? SWELL));
    this.loopFrom = p.s;
    this.preview = null;
    this._body();
    this.rim.dissolve();
    this.boss = new VoidApex(this, this.wardrobe.dress(VOID_APEX), 0, -z);
    this.boss.feed.apply();
    this._ebb(Infinity);
    this.restock();
    // 舞台の外の物は、黒い虚無に呑まれて、もう戻りません
    for (const o of this.objs) if (Math.hypot(o.x, o.z) + (o.r || 0) > FIELD.r - 24) o.st = 9;
    d.inv = Math.max(d.inv, 4);
    this._mark('apex');
    this.emit('shed', { def: this.boss.def, B: this.boss });
  }
  /**
   * 第2の姿を倒した瞬間の演出を始めます。舞台のすべての星が、自分の龍へ集まります。
   * @param {VoidApex} b 倒した龍
   */
  _gather(b) {
    this.rally = null;
    const d = this.d,
      brief = b.ready >= 1,
      q0 = brief ? GATHER.brief : 1;
    this.restock();
    let n = 0;
    for (const o of this.objs) {
      if (o.st) continue;
      const q = Math.hypot(o.x - d.x, o.z - d.z);
      o.st = 1;
      o.cx = d.x;
      o.cz = d.z;
      // 近い星から順に、波のように集まります
      o.ft = -Math.min(1, q / FIELD.r) * GATHER.wave * q0;
      o.fd = GATHER.fly * q0;
      this.dyn.push(o);
      n++;
    }
    this.alive = 0;
    this.eaten += n;
    this.halt = null;
    this.preview = null;
    this.stand.end();
    /** 星が集まる演出の、倒した龍、始まりの欠片の数、930億光年に届くまでの秒数、もう届いたかどうかです。 */
    this.swarm = { b, got: b.feed.got, reach: GATHER.reach * q0, past: false };
    this.phase = 'gather';
    this.phaseT = 0;
    this.emit('gather', { n, brief, x: d.x, z: d.z });
  }
  /** 星が集まるのに合わせて、自分の龍を930億光年まで一気に育て、宇宙を超える大きさにします。体は、その場で輪を描きつづけます。@param {number} dt 秒 */
  _gathering(dt) {
    const S = this.swarm,
      { b, got } = S,
      d = this.d,
      p = d.path,
      k = clamp(this.phaseT / S.reach, 0, 1),
      e = k * k * (3 - 2 * k),
      v = 25 * d.g * 1.2,
      a = (v * dt * 6.6) / p.length;
    b.feed.got = Math.max(got, got + (b.feed.need - got) * e);
    b.feed.apply();
    this.saga = lerp(this.saga, 2, e);
    this.gMul *= lerp(1, GATHER.beyond, e);
    if (k >= 1 && !S.past) {
      S.past = true;
      this.emit('surpass', { x: d.x, z: d.z });
    }
    this._ebb(dt);
    d.inv = 2;
    d.g = damp(d.g, (1 + (this.stage.swell ?? SWELL) * Math.pow(clamp(this.gauge, 0, 1), 0.9)) * this.gMul, 5, dt);
    d.fatten(dt);
    p.length += (d.full - p.length) * (1 - Math.exp(-dt * 3));
    p.dir += a / 2;
    p.advance(v * dt, Math.max(0.45 * d.g, (p.length * 1.35) / CAP));
    p.dir += a / 2;
    d.speed = v;
    this._body();
    if (this.phaseT < S.reach + GATHER.linger) return;
    this.swarm = null;
    this._feasted(b);
  }
  /** 第2の姿を倒し、930億光年に届いたあとの処理です。@param {VoidApex} b 倒した龍 */
  _feasted(b) {
    this.saga = 2;
    if (this.sequel) {
      // 旅を喰い終えたことは、続く戦いで倒れても失われないように、ここで記録します
      const r = { ...this.result(), clear: true };
      this.ate = true;
      this.emit('clear', { r });
      return this._truth(b);
    }
    b.hub.r = LEFT * this.d.g;
    this._bang(b);
  }
  /**
   * 夢幻大蛇のいる場所へ移ります。最後の界の龍を倒したあと、虚空ノ龍との戦いと入れ替わって始まる旅(truth)と、虚空ノ龍に勝ったあとに続く旅(sequel)があります。
   * 昇る演出の代わりに、時が止まり、世界ごと消えて、夢幻大蛇のいる場所へ切り替わります。自分の龍は傷つきません。
   * @param {Boss} b 倒した龍
   */
  _truth(b) {
    this.awake = true;
    this.emit('truth', { form: this.form.id, lv: { ...this.lv }, arts: { ...this.arts.owned }, scales: this.scales });
    this._ascend({ t: 0, x: b.x, z: b.z, broke: false });
  }
  /** 夢幻大蛇の頭を、すべて倒したあとの処理です。@param {Hydra} b 夢幻大蛇 */
  _truthDead(b) {
    this.score += 120000;
    this.d.grown = 1;
    this.rally = null;
    this.emit('bossDead', { x: b.x, z: b.z, def: b.def, mid: false });
    this.emit('truthDead');
    this._bang(b);
  }
  /**
   * 残った物をすべて喰い、次の世界へ昇る演出を始めます。
   * @param {{t:number,x:number,z:number,broke:boolean}|null} [turn] 昇らずに、世界ごと消して切り替えるときの進み具合。x と z は、時を止める波が広がる中心です
   */
  _ascend(turn = null) {
    let n = 0;
    /** 世界ごと消して切り替える演出の、進み具合です。昇る演出のときは null です。 */
    this.turn = turn;
    for (const o of this.objs)
      if (!o.st && turn) n++;
      else if (!o.st) {
        o.st = 1;
        o.cx = this.d.x;
        o.cz = this.d.z;
        o.ft = -Math.hypot(o.x - this.d.x, o.z - this.d.z) * 0.009;
        o.fd = 1.5;
        this.dyn.push(o);
        n++;
      }
    this.eaten += n;
    this.alive = 0;
    this.score += n * 30;
    this.phase = 'ascend';
    this.arts.clear(true);
    this.phaseT = 0;
    this.stageTimes.push(this.stageT);
    const ni = this.stageIndex + 1;
    // 端を塞いでいた龍は、その場で外へ飛び去ります
    this.rim.gone = !turn;
    this.nextWorld = this._plan(ni);
    this._pivot();
    this.emit('ascend', { n, next: this.nextWorld.stage, turn });
  }
  /** 回る円の中心を求めます。 */
  _pivot() {
    const p = this.d.path,
      R = p.length / 6.6;
    this.pivot = { x: p.x - Math.sin(p.dir) * R, z: p.z + Math.cos(p.dir) * R };
  }
  /** 昇る間と、終わりの大爆発の間の動きです。龍は大きな輪を描いて回ります。 */
  _ceremony(dt) {
    const d = this.d,
      p = d.path;
    d.inv = 2;
    d.fatten(dt);
    if (this.phase === 'ascend' && this.turn && this._turning(dt)) return;
    const R = p.length / 6.6;
    const v = 25 * d.g * 1.35;
    let a = (v * dt) / R;
    if (this.phase === 'bigbang') {
      const s = this.spin,
        w = Math.atan2(p.z, p.x) + s * (Math.PI / 2 + clamp((Math.hypot(p.x, p.z) - R) / R, -1, 1) * 1.1);
      a = clamp(angDiff(p.dir, w), -2.6 * dt, 2.6 * dt);
    }
    p.dir += a / 2;
    p.advance(v * dt, 0.45 * d.g);
    p.dir += a / 2;
    this._body();
    d.speed = 25 * d.g * 1.35;
    if (this.phase === 'bigbang') {
      if (!this.told && this.phaseT > 4.4) {
        // 画面が光で満ちたところで、喰い終えたことを知らせます
        this.told = true;
        this.emit('finale', { r: this.won });
      }
      // はじめて喰い終えた旅だけ、無限龍戦へ続きます。ほかは、ここで終わります
      if (this.phaseT > 7) this.onward ? this._beyond() : this.finish();
      return;
    }
    if (this.phaseT > (this.turn ? TURN.hold + TURN.fall : this.ascendDur)) this.loadStage(this.melee ? 0 : this.stageIndex + 1);
  }
  /**
   * 虚空ノ龍が時を止め、世界ごと消す演出を進めます。止まっている間は、自分の龍も動きません。
   * @param {number} dt 秒 @returns {boolean} 時が止まっている間は真
   */
  _turning(dt) {
    const T = this.turn,
      { x, z, g } = this.d;
    T.t += dt;
    if (T.t < TURN.hold) return true;
    if (!T.broke) {
      T.broke = true;
      for (const o of this.objs)
        if (!o.st) {
          o.st = 1;
          o.cx = o.x;
          o.cz = o.z;
          o.ft = 0;
          o.fd = 0.3;
          this.dyn.push(o);
        }
      this.rim.gone = true;
      this.arts.add(Object.assign(new Null(this, true, 1, { x, z, r: TURN.r * g }), { dur: TURN.fall * 2.6 }));
      this.emit('collapse', { x, z });
    }
    this.arts.update(dt);
    return false;
  }
  /** 重なった6つの世界を一気に抜け、果ての龍戦へ昇りはじめます。旅の中で育てた力と、界の龍から継いだ技と、鱗を手放し、得点などは数え直します。残るのは、龍脈です。 */
  _beyond() {
    this.boss = null;
    this.endless = true;
    this.lv = {};
    this.arts.forget();
    this.scales = this.scaleTop = 0;
    this.xp = 0;
    this.level = this.heap = 1;
    this.st = this.d.st = this._stats();
    this.pending = this.st.gift;
    this.rerolls = this.st.luck;
    this.trait = new TRAITS[this.traitId].make(this);
    this.melee = new Melee(this, true);
    this.since = this.time;
    this.score = this.slain = this.kills = this.eaten = this.loops = this.bestLoop = this.tails = this.bestChain = this.chain = 0;
    this.hitAt = null;
    this.phase = 'ascend';
    this.d.bulkTo = 1;
    this.turn = null;
    this.phaseT = 0;
    this.nextWorld = this._plan(0);
    this._pivot();
    this.emit('beyond', { next: this.nextWorld.stage });
  }
  /** 題名から、力をそろえて挑んだ戦いかどうかです。@returns {boolean} */
  get staked() {
    return this.trial || this.from > LAST;
  }
  /** いつでも、自分で終えて結果へ進みます。 */
  finish() {
    this.over ||= 'end';
  }
  /** 宇宙を喰い終える、大爆発の演出を始めます。旅の結果は、この瞬間に決まります。龍は、宵町の中心を回ります。@param {Boss} b 倒した龍 */
  _bang(b) {
    this.phase = 'bigbang';
    this.choices = null; // 最後の一撃と同時の強化選択で決着を停止させない
    this.rim.gone = true;
    this.halt = null;
    this.stand.end();
    this.rouse(false);
    this.arts.clear(true);
    this.phaseT = 0;
    // 決着した場所が、世界の中心に来るように、体を移します
    const { x: hx, z: hz } = b?.hub || { x: 0, z: 0 };
    this.d.path.transform(hx, hz, 1);
    this._body();
    if (b?.hub) this.dome = { x: 0, z: 0, r: b.hub.r };
    this.pivot = { x: 0, z: 0 };
    this.guide = null;
    this.preview = null;
    this.stageTimes.push(this.stageT);
    const p = this.d.path;
    this.spin = p.x * Math.sin(p.dir) - p.z * Math.cos(p.dir) >= 0 ? 1 : -1;
    for (const o of this.objs)
      if (!o.st) {
        o.st = 1;
        o.cx = 0;
        o.cz = 0;
        o.ft = -this.rng.next() * 0.8;
        o.fd = 1.6;
        o.toCenter = true;
        this.dyn.push(o);
      }
    this.alive = 0;
    this.emit('bigbang', { def: b?.def, hub: b?.hub, r: b?.hub?.r || this.rim.r });
    // 題名から挑んだときは、旅を喰い終えたことには数えません
    this.won = { ...this.result(), clear: !this.staked && !this.ate, truth: this.stage === ABYSS };
    this.emit('clear', { r: this.won });
  }
  /** 夢幻大蛇との戦いで、どこまで大きくなったかです(0 始まり、1 で1無量大数光年)。桁の数で数えます。戦っていないときは0です。@returns {number} */
  get vast() {
    return this.span > 1 && !this.melee ? Math.log(this.span) / Math.log(SPAN) : 0;
  }
  /** 記録に使う結果をまとめます。旅から龍戦へ続いたあとは、龍戦の分だけです(旅の分は won にあります)。@returns {object} */
  result() {
    const M = this.melee;
    return {
      score: Math.round(this.score),
      stage: this.reached,
      clear: false,
      time: this.time - this.since,
      eaten: this.eaten,
      kills: this.kills,
      loops: this.loops,
      bestLoop: this.bestLoop,
      bestChain: this.bestChain,
      tails: this.tails,
      level: this.level,
      length: M ? M.peak : this.realLength,
      /** 夢幻大蛇との戦いで届いた長さです(単位は兆光年)。戦っていなければ0です。 */
      span: M ? 0 : this.span,
      form: this.form.id,
      lv: { ...this.lv },
      from: this.from,
      /** 題名から、力をそろえて挑んだときの結果かどうかです。 */
      trial: this.staked,
      /** もう記録に足した、魂などの数です。 */
      paid: this.paid,
      endless: this.endless,
      run: this.run,
      redo: this.redo,
      after: !!M?.after || this.ate,
      /** ラスボスに勝って、夢幻大蛇との戦いへ続いた旅かどうかです。 */
      ate: this.ate,
      hue: this.hue,
      felled: M?.felled || 0,
      minced: M?.minced || 0,
      lordsFelled: M?.lords || 0,
      points: M?.points || 0,
      place: M?.place || 0,
      of: M ? M.rivals.length + 1 : 0,
      /** 長さ1位を守りつづけた、いちばん長い秒数です。 */
      held: M?.held || 0,
      hitAt: this.hitAt,
      /** この世界を喰った割合と、戦っていた相手の残りの体力です。「あと少し」を伝えるために使います。 */
      gauge: this.gauge,
      foe: this.boss && !this.boss.dead ? { name: this.boss.def.name, left: this.boss.hp / this.boss.max } : null,
      diff: this.diff,
      evos: Object.keys(this.lv).filter((k) => EVOLVE[k]).length,
      scales: this.scales,
      topLv: Math.max(0, ...Object.values(this.lv)),
      by: this.killer || null,
      arts: { ...this.arts.owned },
      slain: this.slain,
      souls: this.slain * SOULS,
    };
  }
}
