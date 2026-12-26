import { recordDragon } from './DragonRecords.js';
import { FORMS, MARKS, META, META_STEP, metaFrom } from '../sim/upgrades.js';
import { DIFF_AT, diffOf } from '../sim/difficulty.js';
import { LAST, STAGES } from '../sim/stages.js';
import { Slots } from './Slots.js';
import { fmtDuel, fmtLen } from './format.js';

/* global __DEBUG__ */
/** 確認用の版(npm run build -- --debug)かどうかです。すべての戦いと龍を、条件なしで選べます。配布する版では、いつも偽です。 */
export const DEBUG = typeof __DEBUG__ !== 'undefined' && __DEBUG__;
const MAIN_KEY = 'wagurai.save.v1';
/** 記録の置き場所です。確認用の版で遊んだ結果が、ふつうの記録に混ざらないように分けます。 */
const KEY = DEBUG ? 'wagurai.save.debug' : MAIN_KEY;
/** 記録の形の版です。古い記録を、一度だけ今の形に直すために使います。 */
const VERSION = 3;
/** 前の版の魂を、今の1つに換えるときの数です(前の版で、いちばん安い強化の価格です)。 */
const OLD_SOUL = 60;
/** 0.1.2 までの、龍脈の段階の上限です。 */
const OLD_MAX = 5;
const BASE = {
  v: VERSION,
  souls: 0,
  meta: {},
  form: 'gold',
  /** 選んでいる難しさと、難しさごとの、宇宙を喰い終えた回数です。 */
  diff: DIFF_AT,
  won: {},
  runs: 0,
  clears: 0,
  bestStage: 0,
  bestLoop: 0,
  bestChain: 0,
  bestScore: 0,
  bestLen: 0,
  bestTime: 0,
  /** 無限龍戦の、回数・最も長い長さ・一度に倒した龍の数・一度に得た撃破ポイント・長さ1位を守った最長の秒数です。 */
  duels: 0,
  duelLen: 0,
  /** セーブからやり直した遊びの、最も長い長さです。やり直していない記録(duelLen・lenBy)とは分けます。 */
  duelRe: 0,
  /** 夢幻大蛇との戦いで届いた、いちばん長い長さです(単位は兆光年)。無限龍戦の記録には数えません。 */
  truthLen: 0,
  duelFelled: 0,
  duelPoints: 0,
  /** 撃破ポイントの数え方です。龍1体を1と数えていた前の版(0.1.23 まで)の記録は、100倍に直します。 */
  worth: 100,
  duelHeld: 0,
  /** 無限龍戦で、合わせて倒した龍の数です。 */
  felled: 0,
  /** 「むずかしい」の無限龍戦で、いちばん長かったときの長さです。 */
  hardLen: 0,
  /** 裏ボス(夢幻大蛇)を倒した回数です。 */
  truths: 0,
  /** 旅で裏ボスに会ったときの、龍の技・力の段階・鱗です。題名から挑むときに使います。会うまでは null で、決まった力(KIT)で挑みます。 */
  truthKit: null,
  /** 旅で虚空ノ龍に会ったときの、同じ記録です。題名から「虚空ノ龍に挑む」ときに使います。 */
  voidKit: null,
  /** 龍ごとの、宇宙を喰い終えた回数です。鍵は龍の id です。 */
  wonBy: {},
  /** 龍ごとの、無限龍戦の最も長い長さです。0.1.19 までの得点の記録(duelBy など)とは、比べられません。 */
  lenBy: {},
  reBy: {},
  /** セーブに残っている遊びの、すでに記録へ足した数です。鍵は遊びの名前、t は進んだ秒数、done は結果まで進んだかです。 */
  paid: {},
  tails: 0,
  eaten: 0,
  kills: 0,
  loop: 0,
  ach: {},
  tutorial: false,
  practiced: false,
  seen: {},
  /** 見たことのあるムービーと、その回数です。鍵は龍や番人の id です。 */
  films: {},
  /** 倒したことのある界の龍と、その回数です。 */
  slain: {},
  /** 条件を満たしたアナザーカラー(alts)と、いま着ている色(wear。0 いつもの色、1 アナザーカラー、2 2色目のアナザーカラー)です。鍵は龍の id です。 */
  alts: {},
  wear: {},
  /** 条件を満たした、2色目のアナザーカラーです。 */
  rares: {},
  /** 条件が変わる前に選べた龍です。 */
  kept: {},
  /** 選べるようになったことを、まだ知らせていない界の龍の id です。 */
  fresh: [],
  set: { autoPick: false, master: 0.8, bgm: 0.7, sfx: 0.9, shake: 0.4, flash: 0.25, quality: 'auto', fps: false, view: 1, dash: 'hold', steer: 'aim', text: 1 },
};

/** 「むずかしい」の無限龍戦で、この長さを超えると、裏ボスが目を覚まします(単位は兆光年)。 */
export const STIR = MARKS.stir;
/** 0.1.26 までは、「むずかしい」で合わせてこの数の龍を喰うことが条件でした。満たしていた人には、開いたままにします。 */
const OLD_STIR = 100;
/**
 * 旅で会う前に、題名から虚空ノ龍や裏ボスに挑むときの力です。界の龍の技をすべて持ち、力は、旅の最後に着く頃と同じくらいに育っています。
 * 自動プレイで測り、勝ちやすさが、旅から鱗3枚で着いたときと、5枚で着いたときの間になるように決めました。
 */
const KIT = {
  lv: { long: 6, power: 13, horn: 13, tail: 9, pull: 6, echo: 4, calm: 3, kamigui: 1, blackhole: 1 },
  arts: Object.fromEntries(['okuribi', 'ikazuchi', 'oshio', 'seiza', 'koen', 'shoku', 'mu'].map((k) => [k, 1])),
  scales: 4,
};
/** 達成の一覧です。[鍵, 説明, 判定] の組です。 */
export const ACHIEVEMENTS = [
  ['first', 'はじめて輪を閉じる', (r) => r.loops >= 1],
  ['n30', '一度に30を囲む', (r) => r.bestLoop >= 30],
  ['n60', '一度に60を囲む', (r) => r.bestLoop >= 60],
  ['n100', '一度に100を囲む', (r) => r.bestLoop >= 100],
  ['n200', '一度に200を囲む', (r) => r.bestLoop >= 200],
  ['c10', '10連を決める', (r) => r.bestChain >= 10],
  ['c25', '25連を決める', (r) => r.bestChain >= 25],
  ['t10', '一度の旅で尾喰いを10回', (r) => r.tails >= 10],
  ['t40', '一度の旅で尾喰いを40回', (r) => r.tails >= 40],
  ['s2', '摩天都に着く', (r) => r.stage >= 1],
  ['s3', '群島に着く', (r) => r.stage >= 2],
  ['s4', '天蓋に着く', (r) => r.stage >= 3],
  ['s5', '日輪に着く', (r) => r.stage >= 4],
  ['s6', '銀漢に着く', (r) => r.stage >= 5],
  ['s7', '虚空ノ龍に会う', (r) => r.stage >= 6],
  ['clear', '宇宙を喰い終える', (r) => r.clear],
  ['truth', '夢幻大蛇を倒す', (r) => r.truth],
  ['evo', '神化する', (r) => r.evos >= 1],
  ['evo3', '一度の旅で3つ神化する', (r) => r.evos >= 3],
  ['dragon', '界の龍を喰う', (r) => r.stage > r.from || r.clear],
  ['d1', '無限龍戦で、長さ1京光年を超える', (r) => r.endless && r.length >= 1e4],
  ['d2', '無限龍戦で、長さ1垓光年を超える', (r) => r.endless && r.length >= 1e8],
  ['d3', '無限龍戦で、長さ1穣光年を超える', (r) => r.endless && r.length >= 1e16],
  ['e5000', '一度の旅で5000を喰う', (r) => r.eaten >= 5000],
  ['fast', '12分以内に宇宙を喰い終える', (r) => r.clear && !r.from && r.time < 720],
];

/** 記録と設定を、端末の中に保存するクラスです。 */
export class Save {
  /**
   * 保存された記録を読みます。壊れている場合は、初めの状態から始めます。
   * @param {boolean} [ghost] 記録を読まず、残しもしないなら真。紹介ページの体験版で使います
   */
  constructor(ghost = false) {
    this.ghost = ghost;
    let d = {};
    try {
      if (!ghost) d = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(MAIN_KEY) || '{}');
    } catch {
      d = {};
    }
    if (!d || typeof d !== 'object') d = {};
    if (Object.keys(d).length && d.v !== VERSION) this._migrate(d);
    if (d.duelPoints && !d.worth) d.duelPoints *= 100;
    // 倒した龍の記録がない前の版では、着いた世界の1つ前までの龍を、倒したことにします
    if (!d.slain) d.slain = Object.fromEntries(STAGES.slice(0, d.clears ? STAGES.length : d.bestStage || 0).map((s) => [s.dragon.id, 1]));
    // 選べる条件が変わる前の版で選べた龍は、そのまま選べるようにします
    if (!d.kept) d.kept = { jade: d.bestStage >= 2, crimson: d.bestStage >= 5, void: d.clears >= 1 };
    if (d.felledHard >= OLD_STIR) d.kept.stir = true;
    delete d.felledHard;
    this.d = { ...structuredClone(BASE), ...d, set: { ...BASE.set, ...(d.set || {}) } };
    this.d.diff = diffOf(this.d.diff);
    /** 無限龍戦のセーブです。 */
    this.slots = new Slots(KEY);
    // 上限が下がった龍脈は、使いすぎた分の魂を返します
    for (const k in this.d.meta) {
      const over = this.d.meta[k] - (META[k]?.max ?? Infinity);
      if (!(over > 0)) continue;
      this.d.meta[k] = META[k].max;
      this.d.souls += Math.ceil(over / META_STEP) * META[k].cost;
    }
  }
  /**
   * 前の版の記録を、今の仕様に合わせます。龍脈の段階は、効き目が減らないように、今の細かい段階に直します。
   * 0.1.1 までの記録では、魂の数も換算し、なくなった仕組み(転生・界の門・龍脈「灯」)の記録を消します。
   * @param {object} d 保存されていた内容(書き換えます)
   */
  _migrate(d) {
    const m = d.meta && typeof d.meta === 'object' ? d.meta : {};
    d.meta = {};
    for (const k in META) if (m[k] > 0) d.meta[k] = metaFrom(k, Math.min(OLD_MAX, Math.floor(m[k])));
    if (d.clears) d.won = { normal: d.clears };
    const v = d.v;
    d.v = VERSION;
    if (v === 2) return;
    let old = Math.max(0, +d.souls || 0);
    for (let i = 0; i < (m.life || 0); i++) old += Math.round(300 * Math.pow(1.7, i));
    d.souls = Math.round(old / OLD_SOUL);
    delete d.rebirth;
    delete d.gate;
    if (d.set) delete d.set.rebirth;
    if (d.ach) for (const k of ['born', 'd10', 'one']) delete d.ach[k];
  }
  /** 攻撃の説明と、宵町の練習を、はじめから出すようにします。 */
  relearn() {
    this.d.seen = {};
    this.d.films = {};
    this.d.practiced = false;
    this.write();
  }
  /** 保存します。保存できない環境でも、遊びは止めません。 */
  write() {
    if (this.ghost) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch {
      /* 保存先がない場合は、今回だけの記録にします */
    }
  }
  /** 無限龍戦をセーブします。@param {string} k 置き場(auto・hand) @param {object} snap 控え @returns {boolean} 残せたら真 */
  keep(k, snap) {
    if (!this.slots.put(k, snap)) return false;
    const q = (this.d.paid[snap.run] ||= {});
    q.t = Math.max(q.t || 0, snap.duel.t);
    this._forget(snap.run);
    this.write();
    return true;
  }
  /** 終わった無限龍戦のセーブを消します。倒れた瞬間に呼ぶため、結果の画面の前に閉じても、残りません。@param {string} run 遊びの印 */
  bury(run) {
    if (this.ghost || !run) return;
    this.slots.drop(run);
  }
  /** そのセーブから始めると、やり直しになるかを返します。結果まで進んだ遊びか、もっと先まで進んだ遊びなら、やり直しです。@param {object} snap 控え @returns {boolean} */
  redone(snap) {
    const q = this.d.paid[snap.run];
    return !!snap.redo || !!q?.done || (q?.t || 0) > snap.duel.t + 0.5;
  }
  /** もうセーブに残っていない遊びの、数えた分を忘れます。@param {string} run いまの遊び */
  _forget(run) {
    const live = new Set([run, ...this.slots.list.map((q) => q.snap.run)]);
    for (const k in this.d.paid) if (!live.has(k)) delete this.d.paid[k];
  }
  /** 同じ遊びの中で、まだ記録に足していない分だけを返します。やり直すたびに、魂や撃破の数を2度数えないためです。@param {object} r 結果 @returns {{fresh:boolean,souls:number,felled:number,tails:number,eaten:number,kills:number}} fresh は、はじめて結果まで進んだ遊びなら真 */
  _owed(r) {
    const keys = ['souls', 'felled', 'tails', 'eaten', 'kills'],
      q = (r.endless && r.run && (this.d.paid[r.run] ||= {})) || r.paid || {},
      out = { fresh: !q.done };
    for (const k of keys) {
      out[k] = Math.max(0, r[k] - (q[k] || 0));
      q[k] = Math.max(q[k] || 0, r[k]);
    }
    q.done = true;
    if (r.endless) {
      this.slots.drop(r.run);
      this._forget(r.run);
    }
    return out;
  }
  /**
   * 結果を記録に加えます。
   * @param {object} r 結果 @returns {{news:string[],opened:Array<{form:object,hue:number}>}} 新しい達成の説明と、選べるようになった龍や色
   */
  add(r) {
    const d = this.d,
      had = FORMS.filter((f) => this.unlocked(f)),
      owed = this._owed(r);
    recordDragon(d,r);
    // 旅から続けた龍戦は、旅の分としてすでに数えています
    if (!r.after && owed.fresh) d.runs++;
    d.souls += owed.souls;
    // 結果の画面には、今回足した分だけを見せます
    r.got = owed.souls;
    if (r.clear) {
      d.clears++;
      d.won[diffOf(r.diff)] = (d.won[diffOf(r.diff)] || 0) + 1;
      d.wonBy[r.form] = (d.wonBy[r.form] || 0) + 1;
      if (!r.from && (!d.bestTime || r.time < d.bestTime)) d.bestTime = r.time;
    }
    if (r.endless) {
      if (owed.fresh) d.duels++;
      d.felled += owed.felled;
      if (r.diff === 'hard') d.hardLen = Math.max(d.hardLen, r.length);
      const by = r.redo ? d.reBy : d.lenBy;
      by[r.form] = Math.max(by[r.form] || 0, r.length);
      // やり直した遊びでは、長さだけを、別の記録に残します
      for (const [k, v] of r.redo
        ? [['duelRe', r.length]]
        : [
            ['duelLen', r.length],
            ['duelFelled', r.felled],
            ['duelPoints', r.points],
            ['duelHeld', r.held],
          ])
        d[k] = Math.max(d[k], v || 0);
    }
    d.truthLen = Math.max(d.truthLen, r.span || 0);
    for (const [k, v] of [
      ['bestStage', r.stage],
      ['bestLoop', r.bestLoop],
      ['bestChain', r.bestChain],
      // 力をそろえて始める挑戦は、得点と全長の記録に数えません
      ['bestScore', r.endless || r.trial ? 0 : r.score],
      ['bestLen', r.endless || r.trial ? 0 : r.length],
    ])
      d[k] = Math.max(d[k], v);
    d.tails += owed.tails;
    d.eaten += owed.eaten;
    d.kills += owed.kills;
    const news = this.check(r),
      // 界の龍は、倒した瞬間に選べるようになるため、覚えておいた分も合わせて知らせます
      opened = FORMS.filter((f) => (f.dragon ? d.fresh.includes(f.dragon.id) : !had.includes(f) && this.unlocked(f))).map((form) => ({ form, hue: 0 }));
    d.fresh = [];
    // 2色目と3色目は、その龍で終えた旅だけで調べます。「やさしい」は条件がゆるくなるため、含めません。
    // 無限龍戦では、龍戦で満たす条件(duel)だけを調べます。どれも、長さの条件です
    const f = FORMS.find((q) => q.id === r.form);
    if (f && r.diff !== 'easy' && !r.trial)
      for (const [hue, got, look] of [
        [1, d.alts, f.alt],
        [2, d.rares, f.rare],
      ])
        if (!got[f.id] && look.ok && !!look.duel === !!r.endless && look.ok(r)) {
          got[f.id] = 1;
          opened.push({ form: f, hue });
        }
    opened.push(...this._totals());
    this.write();
    return { news, opened };
  }
  /** 記録の合計で決まる色を調べます。どの龍で遊んでも進みます。@returns {Array<{form:object,hue:number}>} 選べるようになった色 */
  _totals() {
    const out = [];
    for (const form of FORMS)
      for (const [hue, got, look] of [
        [1, this.d.alts, form.alt],
        [2, this.d.rares, form.rare],
      ])
        if (look.total && !got[form.id] && this._reached(look.total)) {
          got[form.id] = 1;
          out.push({ form, hue });
        }
    return out;
  }
  /** 裏ボスを倒したことがあり、虚空ノ龍の「無限」が「夢幻」に変わっているかを返します。@returns {boolean} */
  get dreamt() {
    return DEBUG || this.d.truths > 0;
  }
  /** 裏ボスが目を覚ましたかを返します。@returns {boolean} */
  get awake() {
    return this.d.hardLen >= STIR || !!this.d.kept.stir;
  }
  /** 旅の最後に、虚空ノ龍の代わりに裏ボスが現れるかを返します。「むずかしい」の旅だけです。ラスボスのあとに続く旅(chained)では、入れ替わりません。@returns {boolean} */
  get stirred() {
    return this.d.diff === 'hard' && this.awake && !this.chained;
  }
  /** ラスボスに勝ったあと、そのまま裏ボスとの戦いへ続くかを返します。「むずかしい」で、2色目のアナザーカラーの龍を選んだ旅だけです。@returns {boolean} */
  get chained() {
    return this.d.diff === 'hard' && this.worn(this.d.form) === 2;
  }
  /** 宇宙を喰い終えたあと、結果を出さずに無限龍戦へ続くかを返します。はじめて喰い終える旅だけです。裏ボスとの戦いがある旅は除きます。@returns {boolean} */
  get onward() {
    return !this.d.clears && !this.stirred && !this.chained;
  }
  /**
   * 題名の画面から、旅を通さずに挑める戦いです。はじめての旅の前は、何も出しません。
   * 確認用の版では、すべてを開き、ラスボスの2つの姿も加えます。
   * @returns {Array<{id:string,name:string,open:boolean,goal:string}>} id は動作の名前、goal は、まだ挑めないときに見せる条件
   */
  get trials() {
    const d = this.d,
      duel = d.clears > 0;
    if (DEBUG)
      return [
        ['endless', '無限龍戦'],
        ['truth', '夢幻大蛇'],
        ['last', '虚空ノ龍'],
        ['apex', 'ラスボス 第2の姿'],
      ].map(([id, name]) => ({ id, name, open: true, goal: '' }));
    if (!d.runs) return [];
    const out = [];
    // 虚空ノ龍がいることは、旅で会うまで伏せます
    if (d.voidKit || duel || d.bestStage > LAST) out.push({ id: 'last', name: '虚空ノ龍', open: true, goal: '' });
    out.push({ id: 'endless', name: '無限龍戦', open: duel, goal: '旅で宇宙を一度喰い終えると、挑めます' });
    if (duel)
      out.push({
        id: 'truth',
        name: '夢幻大蛇',
        open: this.awake || !!d.truthKit,
        goal: `「むずかしい」の無限龍戦で、長さ${fmtDuel(STIR)}を超える(いま${d.hardLen ? fmtDuel(d.hardLen) : '記録なし'})か、「むずかしい」の旅で、2色目のアナザーカラーの龍を使ってラスボスに勝つと、挑めます`,
      });
    return out;
  }
  /** 題名から裏ボスに挑むときの力です。旅で会っていれば、そのときの力を使います。鱗の数は、いつも決まっています(Hydra.js の LIVES)。@returns {{lv:object,arts:object,scales:number}} */
  get kit() {
    return this.d.truthKit || KIT;
  }
  /** 題名から虚空ノ龍に挑むときの力です。旅で会っていれば、そのときの力を使います。@returns {{lv:object,arts:object,scales:number}} */
  get voidKit() {
    return this.d.voidKit || KIT;
  }
  /** 旅で虚空ノ龍に会ったことと、そのときの力を記録します。@param {{lv:object,arts:object,scales:number}} kit 力の段階・技・鱗 */
  face(kit) {
    this.d.voidKit = kit;
    this.write();
  }
  /** 旅で裏ボスに会ったことと、そのときの力を記録します。@param {{lv:object,arts:object,scales:number}} e 技・力の段階・鱗 */
  meet({ lv, arts, scales }) {
    this.d.truthKit = { lv, arts, scales };
    this.write();
  }
  /** 旅・無限龍戦・夢幻大蛇との戦いを通して、いちばん長かった長さの文です。無限龍戦と夢幻大蛇との戦いは兆光年から始まるため、旅のどの長さよりも長くなります。@returns {string} まだなければ空 */
  get longest() {
    const d = this.d,
      far = Math.max(d.duelLen, d.duelRe, d.truthLen);
    return far ? fmtDuel(far) : d.bestLen ? fmtLen(d.bestLen).join('') : '';
  }
  /** 裏ボスを倒したことを記録します。@param {object} r 結果 @returns {{news:string[],opened:Array<{form:object,hue:number,dream?:boolean}>}} 新しい達成と、選べるようになった色。dream が真のものは、パッシブスキル「夢幻」です */
  conquer(r) {
    this.d.truths++;
    recordDragon(this.d,r,true);
    this.d.truthLen = Math.max(this.d.truthLen, r.span || 0);
    const out = { news: this.check({ ...r, truth: true }), opened: this._totals() };
    // はじめて倒したときは、虚空ノ龍のパッシブスキル「夢幻」も、色と同じように姿つきで知らせます
    if (this.d.truths === 1) out.opened.unshift({ form: FORMS.find((f) => f.trait === 'muhen'), hue: 0, dream: true });
    this.write();
    return out;
  }
  /** 達成を調べます。@param {object} r 結果 @returns {string[]} 新しい達成の説明 */
  check(r) {
    const out = [];
    for (const [k, t, f] of ACHIEVEMENTS)
      if (!this.d.ach[k] && f(r)) {
        this.d.ach[k] = 1;
        out.push(t);
      }
    return out;
  }
  /** ムービーを見たことを記録します。@param {string} id 龍や番人 @returns {boolean} 前にも見ていたら真 */
  film(id) {
    const n = this.d.films[id] || 0;
    this.d.films[id] = n + 1;
    this.write();
    return n > 0;
  }
  /** 界の龍を倒したことを記録します。@param {string} id 龍 @returns {boolean} 初めてなら真 */
  slay(id) {
    this.d.slain[id] = (this.d.slain[id] || 0) + 1;
    if (this.d.slain[id] === 1) this.d.fresh.push(id);
    this.write();
    return this.d.slain[id] === 1;
  }
  /** その龍を選べるかを返します。@param {object} f 龍(FORMS の1つ) @returns {boolean} */
  unlocked(f) {
    if (DEBUG) return true;
    if (f.dragon) return !!this.d.slain[f.dragon.id];
    return !f.unlock || !!this.d.kept[f.id] || this.d[f.unlock[0]] >= f.unlock[1];
  }
  /** 記録の合計が、決めた数に届いたかを返します。@param {[string,number]} need 記録の鍵と数 @returns {boolean} */
  _reached([key, n]) {
    return (this.d[key] || 0) >= n;
  }
  /**
   * 色を選べるようになる条件の文です。隠している条件は「???」とし、合計で数える条件には、いまの数を添えます。
   * @param {object} look 色(FORMS の alt か rare) @returns {string}
   */
  goalOf(look) {
    if (look.total) {
      const now = this.d[look.count || look.total[0]];
      return `${look.text}　いま${now ? fmtDuel(now) : '記録なし'}`;
    }
    return look.duel ? look.text : `この龍の旅1回で、${look.text}`;
  }
  /** その色を選べるかを返します。@param {string} id 龍 @param {number} hue 0 いつもの色・1 アナザーカラー・2 2色目のアナザーカラー @returns {boolean} */
  owns(id, hue) {
    return !hue || !!(hue === 2 ? this.d.rares : this.d.alts)[id];
  }
  /** その龍が着ている色を返します。前の版の記録(真偽)も、そのまま読めます。@param {string} id 龍 @returns {number} 0〜2 */
  worn(id) {
    const w = Number(this.d.wear[id]) || 0;
    return this.owns(id, w) ? w : 0;
  }
}
