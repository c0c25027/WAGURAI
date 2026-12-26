/** 保存・表示・同梱物のテストです。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { Save, ACHIEVEMENTS } from '../src/ui/Save.js';
import { fmtDuel, fmtLen, fmtTime } from '../src/ui/format.js';
import { Game } from '../src/sim/Game.js';
import { LAST, STAGES } from '../src/sim/stages.js';
import { FORMS, MARKS, META, metaFrom } from '../src/sim/upgrades.js';

import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('..', import.meta.url));
/** 記録の入れ物を用意します。@param {string|null} v 初めの値 */
const store = (v = null) => {
  const m = { v };
  globalThis.localStorage = {
    getItem: () => m.v,
    setItem: (_k, x) => {
      m.v = x;
    },
  };
  return m;
};
const RES = {
  souls: 2,
  clear: true,
  time: 600,
  stage: 6,
  bestLoop: 120,
  bestChain: 12,
  score: 999,
  length: 1e24,
  tails: 3,
  eaten: 6000,
  loops: 50,
  evos: 1,
  from: 0,
};
test('結果を保存し、読み直せます', () => {
  const m = store();
  const s = new Save(),
    got = s.add(RES);
  assert.ok(got.news.length > 5);
  assert.ok(m.v);
  const t = new Save();
  assert.equal(t.d.souls, 2);
  assert.equal(t.d.clears, 1);
  assert.deepEqual(t.add(RES), { news: [], opened: [] });
});
test('壊れた記録でも、始められます', () => {
  store('{broken');
  const s = new Save();
  assert.equal(s.d.souls, 0);
  assert.equal(s.d.set.quality, 'auto');
});
test('保存できない端末でも、止まりません', () => {
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('x');
    },
  };
  assert.doesNotThrow(() => new Save().add(RES));
});
test('途中の世界から始めた旅は、最短の記録と、早さの達成に数えません', () => {
  store();
  const s = new Save(),
    got = s.add({ ...RES, from: 4, time: 60 });
  assert.equal(s.d.bestTime, 0);
  assert.ok(!s.d.ach.fast && got.news.length);
});
test('前の版の記録は、龍脈を残したまま魂を換算し、なくなった仕組みを消します', () => {
  const m = store(
    JSON.stringify({
      souls: 110,
      meta: { life: 1, len: 2, none: 3 },
      runs: 3,
      tutorial: true,
      rebirth: { deaths: 9, lessons: {} },
      gate: { stage: 3 },
      ach: { first: 1, born: 1, one: 1 },
      set: { rebirth: false, bgm: 0.2 },
    }),
  );
  const s = new Save();
  assert.equal(s.d.souls, Math.round((110 + 300) / 60));
  assert.deepEqual(s.d.meta, { len: metaFrom('len', 2) });
  assert.deepEqual(s.d.ach, { first: 1 });
  for (const k of ['rebirth', 'gate']) assert.ok(!(k in s.d), k);
  assert.ok(!('rebirth' in s.d.set) && s.d.set.bgm === 0.2);
  assert.ok(!s.d.practiced && s.d.tutorial);
  s.write();
  assert.ok(m.v);
  // 2度目からは換算しません
  assert.equal(new Save().d.souls, s.d.souls);
  assert.deepEqual(new Save().d.meta, s.d.meta);
});
test('説明と練習は、もう一度はじめから出せます', () => {
  store();
  const s = new Save();
  s.d.seen = { ring: 4 };
  s.d.practiced = true;
  assert.equal(s.film('hyakuto'), false);
  assert.equal(new Save().film('hyakuto'), true);
  s.relearn();
  assert.deepEqual(new Save().d.seen, {});
  assert.equal(new Save().d.practiced, false);
  assert.equal(new Save().film('hyakuto'), false, 'ムービーも、初めての長さに戻ります');
});
test('界の龍は、倒すと選べるようになり、前の版の記録も引き継ぎます', () => {
  store();
  const s = new Save(),
    D = FORMS.filter((f) => f.dragon);
  assert.ok(D.every((f) => !s.unlocked(f)));
  assert.ok(s.slay('uminari'));
  assert.ok(!s.slay('uminari'));
  assert.deepEqual(
    D.filter((f) => new Save().unlocked(f)).map((f) => f.dragon.id),
    ['uminari'],
  );
  // 倒した龍の記録がない版では、着いた世界の1つ前までを倒したことにします
  const old = { ...s.d, bestStage: 3 };
  delete old.slain;
  store(JSON.stringify(old));
  assert.equal(D.filter((f) => new Save().unlocked(f)).length, 3);
});
test('はじめの龍は、違う遊び方の、ゆるい条件で選べます', () => {
  const F = FORMS.filter((f) => f.unlock);
  assert.equal(new Set(F.map((f) => f.unlock[0])).size, F.length);
  assert.ok(F.every((f) => !['bestStage', 'clears'].includes(f.unlock[0])));
  store();
  const s = new Save(),
    news = s.add({ ...RES, stage: 0, clear: false, kills: 100, bestLoop: 30, bestChain: 5, tails: 3, form: 'gold', hitAt: 0 });
  for (const f of F) assert.ok(s.unlocked(f) && news.opened.some((q) => q.form === f && !q.hue), f.id);
  // 前の版で選べた龍は、条件が変わっても選べます
  store(JSON.stringify({ v: 2, bestStage: 5 }));
  assert.deepEqual(
    F.filter((f) => new Save().unlocked(f)).map((f) => f.id),
    ['jade', 'crimson'],
  );
});
test('2つのアナザーカラーは、その龍で厳しい条件を満たしたときだけ選べます', () => {
  const base = { ...RES, kills: 0, hitAt: 0, bestLoop: 50, topLv: 9, scales: 3, diff: 'normal' },
    hard = { diff: 'hard' };
  /** 色ごとの、条件を満たす結果と、わずかに届かない結果です。 */
  const T = {
    alts: {
      hue: 1,
      ok: {
        gold: { hitAt: 4, clear: false, stage: 4 },
        jade: { time: 479 },
        white: { bestLoop: 200 },
        crimson: { bestChain: 30 },
        void: { hitAt: null },
        d_hyakuto: { kills: 500 },
        d_tekki: { tails: 40 },
        d_uminari: { bestLoop: 150 },
        d_hoshikuzu: { topLv: 42 },
        d_guren: { scales: 5 },
        d_tokoyami: { evos: 4 },
        d_void: {},
      },
      ng: {
        gold: { hitAt: 3 },
        jade: { time: 481 },
        white: { bestLoop: 199 },
        crimson: { bestChain: 29 },
        void: { hitAt: 6 },
        d_hyakuto: { kills: 499 },
        d_tekki: { tails: 39 },
        d_uminari: { bestLoop: 149 },
        d_hoshikuzu: { topLv: 41 },
        d_guren: { scales: 4 },
        d_tokoyami: { evos: 3 },
        d_void: {},
      },
    },
    rares: {
      hue: 2,
      ok: {
        gold: { ...hard, hitAt: 6 },
        jade: { time: 419 },
        white: { bestLoop: 350 },
        crimson: { bestChain: 60 },
        void: { ...hard, scales: 5 },
        d_hyakuto: { length: MARKS.rare[0] },
        d_tekki: { length: MARKS.rare[1] },
        d_uminari: { length: MARKS.rare[2] },
        d_hoshikuzu: { length: MARKS.rare[3] },
        d_guren: { length: MARKS.rare[4] },
        d_tokoyami: { length: MARKS.rare[5] },
      },
      ng: {
        gold: { hitAt: 6 },
        jade: { time: 421 },
        white: { bestLoop: 349 },
        crimson: { bestChain: 59 },
        void: { ...hard, scales: 4 },
        d_hyakuto: { length: MARKS.rare[0] * 0.99, felled: 999, kills: 9999 },
        d_tekki: { length: MARKS.rare[1] * 0.99, felled: 999, kills: 9999 },
        d_uminari: { length: MARKS.rare[2] * 0.99, felled: 999, kills: 9999 },
        d_hoshikuzu: { length: MARKS.rare[3] * 0.99, felled: 999, kills: 9999 },
        d_guren: { length: MARKS.rare[4] * 0.99, felled: 999, kills: 9999 },
        d_tokoyami: { length: MARKS.rare[5] * 0.99, felled: 999, kills: 9999 },
      },
    },
  };
  const text = FORMS.flatMap((f) => [f.alt.text, f.rare.text]);
  assert.equal(new Set(text).size, text.length);
  // 界の龍の2色目のアナザーカラーは、すべて龍戦の条件です。虚空ノ龍の2色は、下の別のテストで確かめます
  assert.ok(FORMS.every((f) => !f.dragon || f.rare.duel || f.id === 'd_void'));
  for (const [key, { hue, ok, ng }] of Object.entries(T))
    for (const f of FORMS) {
      if (f.id === 'd_void') continue;
      store();
      const s = new Save(),
        // 龍戦の条件は龍戦だけで、旅の条件は旅だけで、満たせます
        endless = !!(hue === 2 && f.rare.duel);
      s.add({ ...base, endless, ...ng[f.id], form: f.id });
      s.add({ ...base, endless: !endless, ...ok[f.id], form: f.id });
      s.add({ ...base, endless, ...ok[f.id], form: f.id === 'gold' ? 'jade' : 'gold' });
      s.add({ ...base, endless, ...ok[f.id], form: f.id, diff: 'easy' });
      assert.ok(!s.d[key][f.id], `${key} ${f.id}`);
      s.d.wear[f.id] = hue;
      assert.equal(s.worn(f.id), 0);
      assert.ok(
        s.add({ ...base, endless, ...ok[f.id], form: f.id }).opened.some((q) => q.form === f && q.hue === hue),
        `${key} ${f.id}`,
      );
      assert.equal(new Save().worn(f.id), hue, f.id);
    }
});
test('虚空ノ龍の色は、無限龍戦の長さだけで決まり、2色目の条件は、はじめから見られます', () => {
  store();
  const s = new Save(),
    f = FORMS.find((q) => q.id === 'd_void'),
    /** 金龍で龍戦を1回終えます。@param {number} length 長さ @param {string} [diff] 難しさ */
    duel = (length, diff = 'normal') => s.add({ ...RES, clear: false, endless: true, form: 'gold', felled: 500, length, diff }).opened;
  assert.ok(!duel(9.9e7).some((q) => q.form === f), '何体喰っても、長さが足りなければ選べません');
  assert.match(s.goalOf(f.alt), /いま9,900京光年/);
  assert.match(s.goalOf(f.rare), /夢幻大蛇を倒す/);
  assert.ok(duel(MARKS.glow).some((q) => q.form === f && q.hue === 1));
  assert.ok(s.owns('d_void', 1));
  duel(5e7, 'hard');
  assert.match(s.goalOf(f.rare), /夢幻大蛇を倒す.*1極光年.*いま5,000京光年/);
  assert.ok(!s.owns('d_void', 2) && !s.stirred);
});
test('前の版で、龍を100体喰って開いた裏ボスは、開いたままです', () => {
  store(JSON.stringify({ runs: 3, clears: 1, diff: 'hard', felledHard: 100 }));
  assert.ok(new Save().stirred);
  store(JSON.stringify({ runs: 3, clears: 1, diff: 'hard', felledHard: 99 }));
  assert.ok(!new Save().stirred);
});
test('「むずかしい」の無限龍戦で1極光年を超えると夢幻大蛇が目を覚まし、倒すと虚空ノ龍の2色目を選べます', () => {
  store();
  const s = new Save(),
    kit = { lv: { fang: 3 }, arts: { mu: 1 }, scales: 1 };
  s.add({ ...RES, clear: false, endless: true, form: 'gold', length: MARKS.stir, diff: 'hard' });
  assert.ok(s.awake && !s.stirred && !s.d.truthKit, 'ふつうの旅には現れません');
  s.d.diff = 'hard';
  assert.ok(s.stirred);
  s.meet(kit);
  assert.deepEqual(new Save().d.truthKit, kit, '次に起動しても、同じ力で挑めます');
  const got = s.conquer({ ...RES });
  assert.ok(got.opened.length === 2 && got.opened[0].dream && got.opened[1].hue === 2 && got.opened[1].form.id === 'd_void');
  assert.ok(got.news.some((t) => /夢幻大蛇/.test(t)) && s.owns('d_void', 2));
  assert.equal(s.conquer({ ...RES }).opened.length, 0);
});
test('「むずかしい」で2色目の龍を選んだ旅は、ラスボスのあとに夢幻大蛇へ続きます', () => {
  store();
  const s = new Save(),
    ids = FORMS.map((f) => f.id);
  s.owns = () => true;
  for (const [diff, hue, want] of [
    ['hard', 2, true],
    ['hard', 1, false],
    ['hard', 0, false],
    ['normal', 2, false],
    ['easy', 2, false],
  ])
    for (const id of ids) {
      Object.assign(s.d, { diff, form: id, wear: { [id]: hue }, hardLen: MARKS.stir });
      assert.equal(s.chained, want);
      assert.equal(s.stirred, diff === 'hard' && !want, '1極光年の条件は、入れ替わりの旅として残ります');
    }
});
test('旅から無限龍戦へ続くのは、はじめて喰い終える旅だけで、裏ボスに会う旅は除きます', () => {
  store();
  const s = new Save();
  s.owns = () => true;
  assert.ok(s.onward);
  Object.assign(s.d, { diff: 'hard', wear: { gold: 2 }, form: 'gold' });
  assert.ok(!s.onward && s.chained);
  s.d.wear = {};
  assert.ok(s.onward);
  s.d.hardLen = MARKS.stir;
  assert.ok(!s.onward && s.stirred);
  s.d.hardLen = 0;
  s.add({ ...RES, clear: true });
  assert.ok(!s.onward);
});
test('虚空ノ龍に勝って夢幻大蛇へ続いた旅は、倒れても、喰い終えた回数と魂を2度は数えません', () => {
  store();
  const s = new Save(),
    g = new Game({ seed: 5, stage: LAST, last: 'apex', sequel: true, diff: 'hard' });
  g.from = 0;
  g.slain = 3;
  g._feasted(g.boss);
  s.add(g.events.find((e) => e.type === 'clear').r);
  const { souls, runs, clears } = s.d;
  assert.ok(souls > 0 && runs === 1 && clears === 1);
  g.over = 'dead';
  g.span = 1e20;
  s.add(g.result());
  assert.deepEqual([s.d.souls, s.d.runs, s.d.clears, s.d.truthLen], [souls, 1, 1, 1e20]);
});
test('これまでの全長は、旅・無限龍戦・夢幻大蛇のいちばん長い記録で、無限龍戦の記録に夢幻大蛇の長さは入りません', () => {
  store();
  const s = new Save();
  assert.equal(s.longest, '');
  s.add({ ...RES, length: 5e9 });
  assert.match(s.longest, /光年|km|m/);
  s.add({ ...RES, clear: false, endless: true, form: 'gold', length: 5e8 });
  assert.equal(s.longest, '5垓光年');
  s.add({ ...RES, clear: false, trial: true, form: 'gold', span: 1e40 });
  assert.equal(s.longest, fmtDuel(1e40));
  assert.ok(s.d.truthLen === 1e40 && s.d.duelLen === 5e8 && !(s.d.lenBy.gold > 5e8) && s.d.hardLen <= 5e8);
});
test('題名から夢幻大蛇に挑んだ結果は、得点・全長・色の条件に数えません', () => {
  store();
  const s = new Save(),
    was = s.d.clears;
  const { opened } = s.add({ ...RES, clear: false, trial: true, score: 9e9, length: 9e40, form: 'gold', evos: 9, bestLoop: 999, topLv: 99 });
  assert.ok(!s.d.bestScore && !s.d.bestLen && s.d.clears === was);
  assert.ok(!opened.some((q) => q.form.id === 'gold'));
});
test('無限龍戦の記録は長さで残し、旅から続けた分は、旅の回数を増やさずに同じ記録へ入れます', () => {
  store();
  const s = new Save(),
    duel = { ...RES, clear: false, endless: true, form: 'gold', felled: 3, lordsFelled: 0, points: 5, held: 20, length: 300 };
  s.add({ ...RES, form: 'gold' });
  const { runs, bestLen, bestScore } = s.d;
  s.add({ ...duel, after: true, score: 9e9 });
  assert.deepEqual([s.d.runs, s.d.duelLen, s.d.duelFelled, s.d.duelPoints, s.d.duelHeld], [runs, 300, 3, 5, 20]);
  // 旅の全長と得点には、入れません
  assert.deepEqual([s.d.bestLen, s.d.bestScore], [bestLen, bestScore]);
  const { news } = s.add({ ...duel, form: 'jade', length: 1.2e4, felled: 9, held: 180 });
  assert.equal(s.d.runs, runs + 1);
  assert.ok(news.some((q) => q.includes('1京光年を超える')) && !news.some((q) => /体喰う|守る/.test(q)));
  // 短い長さでは下がらず、龍ごとにも残ります
  s.add({ ...duel, length: 10 });
  const d = new Save().d;
  assert.deepEqual([d.duelLen, d.duelFelled, d.duelHeld, d.lenBy], [1.2e4, 9, 180, { gold: 300, jade: 1.2e4 }]);
});
test('宇宙を喰い終えた回数を、龍ごとに数えます', () => {
  store();
  const s = new Save();
  s.add({ ...RES, form: 'jade', clear: true });
  s.add({ ...RES, form: 'jade', clear: true });
  s.add({ ...RES, form: 'gold', clear: false });
  assert.deepEqual(new Save().d.wonBy, { jade: 2 });
});
test('前の版で選んでいたアナザーカラーは、そのまま選ばれています', () => {
  store(JSON.stringify({ v: 3, alts: { jade: 1 }, wear: { jade: true } }));
  assert.equal(new Save().worn('jade'), 1);
});
test('0.1.2 の龍脈は同じ効果を維持し、差し替えた枠には従来の換算段数を引き継ぐ', () => {
  const max = { calm: 3, len: 5, pow: 5, spd: 5, grab: 3, mag: 4, dash: 4, xp: 5, luck: 3 },
    one = { calm: 0.075, len: 0.05, pow: 0.08, spd: 0.033, grab: 0.21, mag: 0.4, dash: 0.08, xp: 0.04, luck: 1 };
  store(JSON.stringify({ v: 2, souls: 3, clears: 2, meta: { ...max } }));
  const s = new Save();
  assert.equal(s.d.souls, 3);
  assert.deepEqual(s.d.won, { normal: 2 });
  for(const k of ['xp','pow','spd']){
    const expected=10*Math.ceil(5**(1/(k==='spd'?.42:.6)));
    assert.equal(s.d.meta[k],expected);
    assert.ok(META[k].v(expected)>0);
  }
  for (const k in max) if(!['xp','pow','spd'].includes(k)) assert.ok(META[k].v(s.d.meta[k]) >= one[k] * max[k] - 1e-9 && s.d.meta[k] <= META[k].max, k);
});
test('旅の途中で倒した界の龍も、旅の終わりに1度だけ知らせます', () => {
  store();
  const s = new Save();
  s.slay('hyakuto');
  s.slay('hyakuto');
  const r = { ...RES, clear: false, bestLoop: 1, bestChain: 0, tails: 0, kills: 0 };
  assert.deepEqual(
    new Save().add(r).opened.map((q) => q.form.id),
    ['d_hyakuto'],
  );
  assert.deepEqual(new Save().add(r).opened, []);
});
test('選んだ難しさを覚え、知らない値は「ふつう」にします', () => {
  store(JSON.stringify({ v: 3, diff: 'hard' }));
  assert.equal(new Save().d.diff, 'hard');
  store(JSON.stringify({ v: 3, diff: 'x' }));
  const s = new Save();
  assert.equal(s.d.diff, 'normal');
  s.add({ ...RES, diff: 'hard' });
  assert.deepEqual([s.d.clears, s.d.won], [1, { hard: 1 }]);
});
test('達成の鍵は重なりません', () => assert.equal(new Set(ACHIEVEMENTS.map((a) => a[0])).size, ACHIEVEMENTS.length));
test('長さと時間を、読める形にします', () => {
  for (const s of STAGES)
    for (const v of s.len) {
      const t = JSON.stringify(fmtLen(v));
      assert.ok(!/NaN|undefined|null|e\+/.test(t), t);
    }
  assert.equal(fmtTime(65), '1:05');
});
test('世界の長さは、前の世界から途切れずに続きます', () => {
  for (let i = 1; i < STAGES.length; i++) assert.ok(STAGES[i].len[0] >= STAGES[i - 1].len[1] * 0.5 && STAGES[i].len[1] > STAGES[i].len[0]);
});
test('鳴らす音のファイルが、すべてあります', () => {
  const src = readFileSync(R + 'src/App.js', 'utf8');
  const names = new Set([...src.matchAll(/A\.play\('([a-zA-Z0-9]+)'/g)].map((m) => m[1]));
  for (const s of STAGES) names.add(`art_${s.dragon.art}`).add(`arthit_${s.dragon.art}`);
  assert.ok(names.size > 24);
  for (const n of names) assert.ok(existsSync(`${R}public/audio/sfx/${n}.ogg`), n);
  for (const s of STAGES) assert.ok(statSync(`${R}public/audio/bgm/${s.bgm}.ogg`).size > 50000, s.bgm);
});

test('版番号は、公開するまで 0. で始まり、変更履歴のいちばん新しい版と同じです', () => {
  const v = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version,
    log = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.match(v, /^0\.\d+\.\d+$/);
  assert.equal(log.match(/^## \[(\d+\.\d+\.\d+)\]/m)[1], v);
});
test('上限が下がった「長さ」の使いすぎた魂を返します', () => {
  store(JSON.stringify({ v: 3, souls: 1, meta: { len: 400, pow: 10 } }));
  const s = new Save();
  assert.equal(s.d.meta.len, META.len.max);
  assert.equal(s.d.souls, 1 + 26);
  assert.equal(s.d.meta.pow, 10);
  s.write();
  assert.equal(new Save().d.souls, 27, '返すのは1度だけです');
});
test('全長が超えていく節目は、小さい順に並び、無限龍戦の始まりは、旅の終わりより大きくなります', async () => {
  const { MILES, DUEL_MILES } = await import('../src/ui/format.js');
  for (const L of [MILES, DUEL_MILES]) assert.ok(L.every((m, i) => m[1] && (!i || m[0] > L[i - 1][0])));
  assert.ok(DUEL_MILES[0][0] > 1, '始まりの長さでは、まだ出ません');
  // 世界を1つ進む間に、3つ以上の節目があります
  for (const s of STAGES.slice(0, 6)) assert.ok(MILES.filter((m) => m[0] > s.len[0] && m[0] <= s.len[1]).length >= 3, s.id);
  assert.ok(MILES.at(-1)[0] < STAGES[6].len[1], 'どの節目も、宇宙を喰い終えるまでに超えます');
});
test('無限龍戦の長さは、いつも「兆光年」の単位で示します', async () => {
  const { fmtDuel } = await import('../src/ui/format.js');
  assert.deepEqual([1, 2.56, 100, 349.9, 9999.9, 12345, 1e8, 3.2e9, 1e57].map(fmtDuel), ['1兆光年', '2.5兆光年', '100兆光年', '349兆光年', '9,999兆光年', '1.2京光年', '1垓光年', '32垓光年', '10無量大数光年']);
});
