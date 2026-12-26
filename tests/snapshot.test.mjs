/** 無限龍戦のセーブと、やり直しを確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { Snapshot } from '../src/sim/Snapshot.js';
import { FORMS } from '../src/sim/upgrades.js';

/** 端末の保存場所の代わりです。 */
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { Save } = await import('../src/ui/Save.js');

/** 自動で遊ばせます。@param {Game} g ゲーム @param {number} sec 秒 @param {number} [seed] 操作の種 */
const play = (g, sec, seed = 1) => {
  const b = new Bot(0.8, seed),
    end = g.time + sec;
  while (g.time < end && !g.over) {
    if (g.choices) g.choose(b.pick(g));
    g.step(1 / 60, b.think(g, 1 / 60));
    g.events.length = 0;
  }
};
/** 倒れない龍戦を、少し進めて返します。@param {object} o 開始条件 @param {number} sec 秒 @returns {Game} */
const fought = (o, sec) => {
  const g = new Game({ endless: true, run: 'r1', ...o });
  g.mortal = false;
  play(g, sec);
  while (!Snapshot.ready(g)) play(g, 0.1);
  return g;
};
/** 文字にしてから読み直した控えです。端末に残すときと同じ形になります。@param {Game} g ゲーム @returns {object} */
const stored = (g) => JSON.parse(JSON.stringify(Snapshot.take(g)));
const near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} ${b}`);

test('セーブから、位置・体の形・長さ・力・ほかの龍・喰われた物が、同じ状態で戻ります', () => {
  for (const form of ['gold', 'd_void', 'd_guren']) {
    const g = fought({ seed: 7, form, hue: 1, diff: 'hard', meta: { power: 3 } }, 75),
      M = g.melee;
    M._grow(4e6);
    M.belly = 7;
    M.points = 9;
    M._lend('koen', g.d);
    M.boon.t = 33;
    M.rivals[0].mark = M.rivals[1];
    M.rivals[1].giant = true;
    g.stand.used = form === 'd_void';
    const h = Snapshot.load(stored(g)),
      N = h.melee;
    assert.deepEqual([h.form.id, h.hue, h.diff, h.meta, h.lv, h.scales, h.stand.used], [form, 1, 'hard', { power: 3 }, g.lv, 0, g.stand.used]);
    for (const k of ['time', 'xp', 'level', 'score', 'eaten', 'slain', 'alive', 'pending']) assert.equal(h[k], g[k], k);
    for (const k of ['t', 'len', 'points', 'belly', 'tier', 'felled', 'popT', 'lordT', 'held']) assert.equal(N[k], M[k], k);
    assert.deepEqual([N.boon, N.quick, h.arts.owned], [M.boon, M.quick, g.arts.owned]);
    assert.deepEqual(h.st, g.st);
    // 体は、頭から尾まで、ほとんど同じ場所を通ります
    near(h.d.length, g.d.length, 1e-6, '長さ');
    near(h.d.size, g.d.size, 1e-6, '太さ');
    assert.equal(h.bodyN, g.bodyN);
    for (let i = 0; i < g.bodyN * 2; i++) near(h.bodyPts[i], g.bodyPts[i], 0.6, '体');
    assert.equal(N.list.length, M.list.length);
    N.list.forEach((B, i) => {
      const A = M.list[i];
      assert.deepEqual([B.def.name, B.def.hue, B.def.speed, B.def.art, !!B.def.lord, !!B.giant], [A.def.name, A.def.hue, A.def.speed, A.def.art, !!A.def.lord, !!A.giant]);
      for (const k of ['x', 'z', 'len', 'hp', 'max', 'points', 'kills']) near(B[k], A[k], 1e-3, `${A.def.name} ${k}`);
      near(B.girth, A.girth, 0.01, `${A.def.name} 太さ`);
      assert.equal(N.list.indexOf(B.mark), M.list.indexOf(A.mark));
    });
    // 世界の物は、並びも、喰われた物も同じです
    assert.equal(h.objs.length, g.objs.length);
    const gone = new Set(M.gone.map((w) => g.objs.indexOf(w.o)));
    assert.ok(gone.size > 5);
    h.objs.forEach((o, i) => assert.ok(o.x === g.objs[i].x && !!o.st === gone.has(i), `${i}`));
    // 飛んでいる弾と技は、戻しません。再開した直後は、当たりません
    assert.ok(!h.bullets.length && !h.arts.list.length && h.d.inv > 1);
  }
});
test('同じセーブから、何度でも始められ、始めたあとも壊れずに進みます', () => {
  const s = stored(fought({ seed: 4, form: 'gold' }, 40)),
    text = JSON.stringify(s),
    run = () => {
      const g = Snapshot.load(JSON.parse(text));
      g.mortal = false;
      play(g, 70, 3);
      return g;
    },
    [a, b] = [run(), run()];
  assert.deepEqual([a.melee.len, a.d.x, a.melee.list.length], [b.melee.len, b.d.x, b.melee.list.length]);
  assert.ok(a.melee.t > s.duel.t + 60 && a.melee.len >= s.duel.len && a.melee.gone.length > 0);
  // 喰われた物は、時間がくると戻ります
  for (let i = 0; i < 60 * 60; i++) a.melee.step(1 / 60);
  assert.ok(s.gone.filter(([i]) => !a.objs[i].st).length > s.gone.length * 0.5);
});
test('旅から続けた無限龍戦も、同じ世界で再開します', () => {
  const g = new Game({ seed: 4, stage: 5, run: 'trip', onward: true });
  g.mortal = false;
  g._bang();
  for (let n = 0; g.stage.id !== 'melee' && n < 1800; n++) g.step(1 / 60, { dir: null, dash: false });
  play(g, 20);
  while (!Snapshot.ready(g)) play(g, 0.1);
  const h = Snapshot.load(stored(g));
  assert.ok(h.melee.after && h.objs.every((o, i) => o.x === g.objs[i].x && o.z === g.objs[i].z));
  near(h.result().time, g.result().time, 1e-9, '時間');
});
test('時が止まっている間・力を選ぶ間・終わったあとと、ふつうの旅では、セーブしません', () => {
  const g = fought({ seed: 3, form: 'd_void' }, 10);
  assert.ok(Snapshot.ready(g));
  g.skill.cast();
  assert.ok(!Snapshot.ready(g));
  g.halt = null;
  g.rouse(false);
  g.choices = [{}];
  assert.ok(!Snapshot.ready(g));
  g.choices = null;
  g.finish();
  assert.ok(!Snapshot.ready(g) && !Snapshot.ready(new Game({ seed: 1 })));
});
test('やり直した遊びの長さは別の記録に残し、魂と撃破の数は、同じ遊びから2度数えません', () => {
  kept.clear();
  const s = new Save(),
    g = fought({ seed: 5, form: 'gold' }, 30),
    snap = stored(g),
    /** 決めた数の結果を作ります。 */
    end = (len, slain, redo) => ({ ...g.result(), run: 'r1', redo, length: len, felled: slain, slain, souls: slain * 2, eaten: slain * 10, kills: slain, tails: slain });
  assert.ok(s.keep('hand', snap) && s.keep('auto', { ...snap, duel: { ...snap.duel, t: snap.duel.t + 60 } }));
  // 中断した所からの再開は、やり直しではありません。もっと先まで進んだあとに、前のセーブへ戻ると、やり直しです
  assert.ok(!s.redone(s.slots.get('auto').snap) && s.redone(s.slots.get('hand').snap));
  s.add(end(250, 4, true));
  assert.deepEqual([s.d.duels, s.d.runs, s.d.felled, s.d.souls, s.d.duelLen, s.d.duelRe, s.d.reBy], [1, 1, 4, 8, 0, 250, { gold: 250 }]);
});
test('終わった戦いのセーブは消え、ほかの戦いのセーブと、壊れたセーブの扱いは変わりません', () => {
  kept.clear();
  const s = new Save(),
    g = fought({ seed: 5, form: 'gold' }, 10),
    snap = { ...stored(g), run: 'r1' },
    other = { ...snap, run: 'r2' };
  s.keep('hand', snap);
  s.keep('auto', snap);
  // 倒れた瞬間に消えます。結果の画面の前に閉じても、残りません
  s.bury('r1');
  assert.deepEqual([s.slots.list.length, new Save().slots.list.length], [0, 0]);
  s.keep('hand', other);
  s.keep('auto', snap);
  // 自分で終えたときも、結果を記録すると消えます
  s.add({ ...g.result(), run: 'r1' });
  assert.deepEqual(new Save().slots.list.map((q) => q.snap.run), ['r2']);
  for (const [k, v] of kept) if (k.endsWith('.hand')) kept.set(k, v.replace('"v":4', '"v":3'));
  assert.equal(new Save().slots.list.length, 0, '違う版のセーブは、ないものとして扱います');
  s.keep('auto', other);
  for (const [k] of kept) if (k.endsWith('.auto')) kept.set(k, '{');
  assert.equal(new Save().slots.list.length, 0, '壊れたセーブも同じです');
});
test('とても長く育っても、セーブは小さく収まります', () => {
  const g = fought({ seed: 2, form: FORMS[0].id }, 5);
  g.melee._grow(1e60);
  for (const B of g.melee.rivals) {
    B.len = 1e60;
    B.update(1 / 60);
  }
  play(g, 8);
  while (!Snapshot.ready(g)) play(g, 0.1);
  const size = JSON.stringify(Snapshot.take(g)).length;
  assert.ok(size < 2.5e5, `${size}`);
});
test('旅から続けた無限龍戦は、セーブから再開しても、旅の結果を持ちつづけます', () => {
  const g = new Game({ seed: 4, stage: 5, onward: true });
  g.mortal = false;
  g._bang();
  for (let i = 0; i < 60 * 40 && !Snapshot.ready(g); i++) g.step(1 / 60, { dir: null, dash: false });
  const q = Snapshot.load(JSON.parse(JSON.stringify(Snapshot.take(g))));
  assert.ok(q.won.clear && q.won.score === g.won.score && q.melee.after);
});
