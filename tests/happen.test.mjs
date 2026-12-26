/** 小さな出来事・まとめて選ぶ力・難しさの差・操作の切りかえを確かめます。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { DIFFS } from '../src/sim/difficulty.js';

/** 喰い進めている途中のゲームを作ります。@param {number} seed 乱数の種 @returns {Game} */
const feast = (seed = 3) => {
  const g = new Game({ seed });
  g.pending = 0;
  for (let i = 0; i < 200; i++) g.step(1 / 60, { dir: null, dash: false });
  g.phase = 'feast';
  g.events.length = 0;
  return g;
};
/** 円の多角形を作ります。@returns {number[]} */
const ring = (x, z, r) =>
  Array.from({ length: 80 }, (_, i) => (i % 2 ? z + Math.sin(((i >> 1) / 40) * 6.2832) * r : x + Math.cos(((i >> 1) / 40) * 6.2832) * r));
/** 決めた種類の出来事を起こします。@param {Game} g ゲーム @param {'parade'|'treat'} kind 種類 */
const begin = (g, kind) => {
  g.happen.now = null;
  g.happen.n = kind === 'treat' ? 1 : 0;
  g.happen._begin();
  assert.equal(g.happen.now.kind, kind);
};

test('行列を半分より多く囲むと、割れた鱗が戻ります', () => {
  const g = feast();
  g.scales = 1;
  begin(g, 'parade');
  const L = g.happen.now.list;
  L.forEach((e, i) => ((e.x = 10 + i), (e.z = 0)));
  g.devour(ring(14, 0, 12), 1, 1, 'loop');
  assert.equal(g.scales, 2);
  assert.equal(g.happen.now, null);
});
test('鱗が割れていないときは、鱗は増えず、力を1つ選べます', () => {
  const g = feast(),
    had = g.scales;
  begin(g, 'parade');
  const n = g.pending;
  g.happen.now.list.forEach((e, i) => ((e.x = 10 + i), (e.z = 0)));
  const lv = g.level;
  g.devour(ring(14, 0, 12), 1, 1, 'loop');
  assert.equal(g.pending - (g.level - lv), n + 1);
  assert.equal(g.scales, had);
});
test('行列の一部だけを囲んでも、褒美はなく、列は続きます', () => {
  const g = feast();
  g.scales = 1;
  begin(g, 'parade');
  g.happen.now.list.forEach((e, i) => ((e.x = i * 10), (e.z = 0)));
  g.devour(ring(5, 0, 9), 1, 1, 'loop');
  assert.equal(g.scales, 1);
  assert.ok(g.happen.now);
});
test('灯に触れても傷つかず、技でも弱りません', () => {
  const g = feast();
  begin(g, 'parade');
  const e = g.happen.now.list[0];
  assert.equal(g.hitFoe(e, 9, 'bolt'), false);
  assert.equal(e.weak, false);
  g.scales = 1;
  Object.assign(e, { x: g.d.x, z: g.d.z, born: 2 });
  g.step(1 / 60, { dir: null, dash: false });
  assert.equal(g.scales, 1);
});
test('光の輪を囲むと、輪の中の物から3倍を得ます。囲む前に消えることもあります', () => {
  const g = feast();
  begin(g, 'treat');
  const E = g.happen.now,
    left = g.objs.filter((o) => !o.st);
  g.foes.list = [];
  g.devour(ring(E.x, E.z, E.r), 1, 99, 'loop');
  const sum = left.filter((o) => o.st).reduce((s, o) => s + o.mass, 0);
  const e = g.events.find((q) => q.type === 'loop');
  assert.ok(sum > 0 && Math.abs(e.mass - sum * 3) < 1e-6, `${e.mass} ${sum}`);
  assert.equal(g.happen.won, 1);
  begin(g, 'treat');
  g.happen.now.t = 99;
  g.happen.step(0.02);
  assert.equal(g.happen.now, null);
  assert.equal(g.happen.won, 1);
});
test('番人や龍が現れたら、出来事は終わります', () => {
  const g = feast();
  begin(g, 'parade');
  g.phase = 'omen';
  g.happen.step(0.02);
  assert.equal(g.happen.now, null);
});
test('旅の間に、出来事が何度も起き、続けて育っても、力選びは9秒より短い間では出ません', () => {
  const g = new Game({ seed: 11 }),
    b = new Bot(0.5, 11),
    at = [];
  let n = 0;
  while (g.time < 100 && !g.over) {
    if (g.choices) {
      at.push(g.time);
      g.choose(b.pick(g));
    }
    g.step(1 / 60, b.think(g, 1 / 60));
    n += g.events.filter((e) => e.type === 'happen' && e.step === 'begin').length;
    g.events.length = 0;
  }
  assert.ok(n >= 2, `出来事 ${n}回`);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 8.9, `${at[i - 1]} → ${at[i]}`);
});
test('まとめて選ぶと、その回数だけ段階が上がります', () => {
  const g = feast();
  g.pending = 3;
  g.offer();
  const c = g.choices.find((q) => !q.evo),
    want = g.raised(c.id);
  assert.equal(g.heap, 3);
  g.choose(g.choices.indexOf(c));
  assert.equal(g.lv[c.id], want);
  assert.ok(want >= 3);
  assert.equal(g.pending, 0);
});
test('はじめての旅の光の輪は、進む先に置かれます', () => {
  for (let seed = 1; seed < 20; seed++) {
    const g = new Game({ seed, tutorial: true, practice: true }),
      q = Math.hypot(g.guide.x - g.d.x, g.guide.z - g.d.z),
      f = ((g.guide.x - g.d.x) * Math.cos(g.d.dir) + (g.guide.z - g.d.z) * Math.sin(g.d.dir)) / q;
    assert.ok(q < 24 && f > 0.7, `${seed}: ${q} ${f}`);
  }
});
test('難しさは、どの項目も「やさしい」「ふつう」「むずかしい」の順にきびしくなります', () => {
  const { easy: a, normal: b, hard: c } = DIFFS;
  for (const k of ['foes', 'shot', 'hp', 'pace', 'sp']) assert.ok(a[k] < b[k] && b[k] < c[k], k);
  assert.ok(a.warn > b.warn && b.warn > c.warn);
});
test('育った分がないときに選んでも、1段は上がります', () => {
  const g = feast();
  g.pending = 0;
  g.offer();
  const c = g.choices[0];
  g.choose(0);
  assert.ok(g.lv[c.id] > 0);
  assert.equal(g.pending, 0);
});
