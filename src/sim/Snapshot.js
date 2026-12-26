import { Game } from './Game.js';
import { landOf } from './Melee.js';
import { FORMS } from './upgrades.js';

/** 控えの形の版です。形を変えたら増やします。違う版の控えは、読みません。 */
const VERSION = 4;
/** 再開してから、当たっても倒れない秒数です。 */
const GUARD = 1.5;
/** 体の形を写す点の数の上限です。me は自分の龍、foe はほかの龍です。 */
const POINTS = { me: 700, foe: 160 };
/** 数のまま写す、ゲームの状態の名前です。 */
const GAME = 'time,since,stageT,xp,level,pending,heap,rerolls,pickT,score,kills,eaten,loops,bestLoop,tails,bestChain,slain,hitAt,roarT,roarMax,wispT,loop'.split(',');
/** 同じく、自分の龍の状態です。 */
const BODY = 'g,speed,stamina,turn,girth,thick,long,grown'.split(',');
/** 同じく、龍戦の進行の状態です。 */
const DUEL = 't,len,digit,tier,belly,peak,points,felled,minced,lords,hold,held,popT,lordT,smallT,lordN,after,began'.split(',');
/** 同じく、ほかの龍の状態です。 */
const FOE = 't,hp,max,kills,points,keen,len,seem,peak,vigor,soak,tired,chase,wait,rest,ai,passive,kitAt,stagger,markT,huntT,shun,giant'.split(',');

/** 決めた名前の値だけを写します。@param {object} o 元 @param {string[]} keys 名前 @returns {object} */
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

/**
 * 無限龍戦の、ある瞬間の控えです。位置・体の形・長さ・力・ほかの龍・喰われた物・残り時間を写し、同じ状態から、何度でも始められるようにします。
 * 飛んでいる途中の弾と技、小さな敵は写しません。世界の物の並びは、同じ乱数から作り直します。
 */
export class Snapshot {
  /** いま控えを取れるかどうかです。時が止まっている間・力を選ぶ間・終わったあとは、取りません。@param {Game} g ゲーム @returns {boolean} */
  static ready(g) {
    return !!g.melee?.began && !g.over && !g.halt && !g.choices && !g.roused && g.phase === 'feast';
  }
  /** 控えを取ります。@param {Game} g ゲーム @returns {object} そのまま JSON にできる控え */
  static take(g) {
    const M = g.melee,
      at = new Map(g.objs.map((o, i) => [o, i]));
    return {
      v: VERSION,
      run: g.run,
      redo: g.redo,
      form: g.form.id,
      hue: g.hue,
      diff: g.diff,
      meta: { ...g.meta },
      lv: { ...g.lv },
      plot: g.plot,
      rng: g.rng.s,
      game: pick(g, GAME),
      body: { ...pick(g.d, BODY), path: g.d.path.pack(POINTS.me) },
      trait: { eaten: g.trait.eaten },
      stood: g.stand.used,
      // 旅から続けた戦いでは、終わったあとに見せる、旅の結果も残します
      won: g.won,
      duel: pick(M, DUEL),
      boon: M.boon && { t: M.boon.t, arts: [...M.boon.arts] },
      foes: M.list.filter((B) => !B.dead).map((B) => Snapshot._foe(B, M)),
      count: g.objs.length,
      gone: M.gone.map((w) => [at.get(w.o), Math.round((w.at - M.t) * 10) / 10]),
    };
  }
  /** ほかの龍を1体写します。狙う相手は、一覧の番号で残します(自分の龍は -1)。@param {import('./Melee.js').MeleeDragon} B 龍 @param {import('./Melee.js').Melee} M 進行役 @returns {object} */
  static _foe(B, M) {
    const live = M.list.filter((q) => !q.dead);
    return {
      ...pick(B, FOE),
      form: B.def.form,
      hue: B.def.hue,
      lord: B.def.lord ? B.def.at : null,
      speed: B.def.speed,
      pause: B.def.rest,
      born: { ...B.born },
      mark: live.indexOf(B.mark),
      path: B.serpent.pack(POINTS.foe),
    };
  }
  /** 読める控えかどうかを調べます。@param {object} s 控え @returns {boolean} */
  static valid(s) {
    return !!s && s.v === VERSION && Array.isArray(s.foes) && FORMS.some((f) => f.id === s.form);
  }
  /** 控えから、同じ状態のゲームを作ります。@param {object} s 控え @returns {Game} */
  static load(s) {
    const g = new Game({ form: s.form, hue: s.hue, diff: s.diff, meta: s.meta, lv: s.lv, loop: s.game.loop, endless: true, plot: s.plot, run: s.run, redo: s.redo, dreamt: s.dreamt }),
      M = g.melee;
    Object.assign(g, s.game);
    Object.assign(g.d, pick(s.body, BODY));
    g.d.path.unpack(s.body.path);
    Object.assign(M, s.duel);
    g.gMul = landOf(M.tier);
    // 長さの桁による能力値の変化を、すぐに反映します
    g.st = g.d.st = g._stats();
    if (s.trait.eaten !== undefined) g.trait.fit?.(s.trait.eaten);
    g.stand.used = s.stood;
    g.won = s.won || null;
    if (s.boon) {
      M.boon = { t: s.boon.t, arts: [...s.boon.arts] };
      for (const k of M.boon.arts) g.arts.lend(k);
    }
    for (const q of s.foes) Snapshot._wake(M, q);
    M.list.forEach((B, i) => (B.mark = M.list[s.foes[i].mark] || g.d));
    // 物の並びが変わった版の控えでは、喰われた物だけ、元に戻します
    if (s.count === g.objs.length)
      for (const [i, t] of s.gone) {
        const o = g.objs[i];
        if (!o || o.st) continue;
        o.st = 9;
        g.alive--;
        M.gone.push({ o, at: M.t + t });
      }
    g.phase = 'feast';
    g.phaseT = 9;
    g.d.inv = GUARD;
    g.loopFrom = g.d.path.s;
    g._body();
    g.rng.s = s.rng;
    return g;
  }
  /** ほかの龍を1体、控えから戻します。@param {import('./Melee.js').Melee} M 進行役 @param {object} q 写した龍 */
  static _wake(M, q) {
    const def = q.lord !== null ? M.lordDef(q.lord) : q.form === 'minnow' ? M.minnowDef(q.hue) : M.rivalDef(q.form, q.hue),
      B = M.add({ ...def, speed: q.speed, rest: q.pause }, q.path.x, q.path.z, q.len);
    B.born = { ...q.born };
    B._fit();
    Object.assign(B, pick(q, FOE));
    B._fit(0);
    B.serpent.unpack(q.path);
    B.serpent.sample(B.pts.length / 2, B.pts);
    B.x = q.path.x;
    B.z = q.path.z;
    B.dir = q.path.dir;
    B._wither(0);
  }
}
