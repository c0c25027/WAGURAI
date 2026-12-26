/** ラスボス戦からのやり直しと、題名からの挑戦、紹介ページの体験版の記録を確かめるテストです。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, SOULS } from '../src/sim/Game.js';
import { LAST, STAGES } from '../src/sim/stages.js';
import { Menus } from '../src/ui/Menus.js';
import { Save } from '../src/ui/Save.js';

const LV = { long: 5, power: 9, horn: 7 },
  ARTS = { okuribi: 1, mu: 1 };
/** 何も記録のない Save です。@param {boolean} [ghost] 体験版なら真 @returns {Save} */
const fresh = (ghost) => {
  globalThis.localStorage = { kept: {}, getItem: (k) => globalThis.localStorage.kept[k] ?? null, setItem: (k, v) => (globalThis.localStorage.kept[k] = v) };
  return new Save(ghost);
};
/** 旅の途中の数を持って、ラスボス戦に着いたゲームです。@param {object} [o] 開始条件 @returns {Game} */
const arrive = (o = {}) => {
  const g = new Game({ seed: 4, stage: LAST, lv: LV, arts: ARTS, ...o });
  g.from = 0;
  Object.assign(g, { time: 600, slain: 6, score: 5000, kills: 40, eaten: 900 });
  g._awaken();
  return g;
};
/** 鱗がなくなるまで当たり、倒れます。@param {Game} g ゲーム */
const fall = (g) => {
  for (let i = 0; i < 20 && !g.over; i++) {
    g.d.inv = 0;
    g.hurt('bullet');
  }
  assert.equal(g.over, 'dead');
};
/** 画面と同じ条件で、控えからやり直します。@param {object} c 控え @returns {Game} */
const again = (c) => new Game({ seed: 9, form: c.form, hue: c.hue, diff: c.diff, lv: c.lv, arts: c.arts, scales: c.scales, loop: c.loop, truth: c.truth, trial: c.trial, stage: LAST, last: c.last, carry: c });

test('ラスボス戦で倒れると、旅で育てた力と数を持ったまま、その戦いの始まりからやり直せます', () => {
  const g = arrive(),
    full = g.scales;
  fall(g);
  const h = again(g.rally);
  assert.equal(h.stage, STAGES[LAST]);
  assert.equal(h.phase, 'omen', '第1の姿が現れる所から始まります');
  assert.deepEqual([h.lv, h.arts.owned], [LV, ARTS]);
  assert.deepEqual([h.scales, h.slain, h.score, h.from, h.time], [full, 6, 5000, 0, 600]);
  assert.equal(h.result().trial, false, '旅の続きなので、倒せばクリアに数えます');
});
test('第2の姿で倒れたときは、第2の姿からやり直します', () => {
  const g = arrive();
  g.phase = 'boss';
  g._summonDragon();
  g.boss.finish();
  g.step(1 / 60, { dir: 0, dash: false });
  assert.ok(g.boss.def.apex);
  fall(g);
  assert.equal(g.rally.last, 'apex');
  const h = again(g.rally);
  h.step(1 / 60, { dir: 0, dash: false });
  assert.ok(h.boss.def.apex && !h.over);
  assert.deepEqual(h.lv, LV);
});
test('やり直しても、魂と喰った数は2度もらえず、そのあと倒した分だけが増えます', () => {
  const save = fresh(),
    g = arrive();
  fall(g);
  save.add(g.result());
  assert.equal(save.d.souls, 6 * SOULS);
  let h = again(g.rally);
  fall(h);
  const r = h.result();
  save.add(r);
  assert.deepEqual([save.d.souls, r.got, save.d.eaten, save.d.runs], [6 * SOULS, 0, 900, 1]);
  h = again(h.rally);
  h.slain++;
  save.add({ ...h.result(), clear: true });
  assert.deepEqual([save.d.souls, save.d.clears], [7 * SOULS, 1]);
});
test('道中では世界の入口に戻れない',()=>{
  for(const diff of ['easy','normal','hard']){
    const g=new Game({seed:4,diff});
    for(let i=0;i<=LAST;i++){g.loadStage(i);assert.equal(g.rally,null)}
  }
});
test('むずかしいの道中と、ラスボス撃破後にはやり直しの控えは残りません', () => {
  const g = new Game({ seed: 4, stage: 2, diff:'hard' });
  fall(g);
  assert.equal(g.rally, null);
  const h = arrive();
  h.step(1 / 60, { dir: 0, dash: false });
  assert.ok(h.rally);
  h._gather({ ready: 1, feed: { got: 1 }, x: 0, z: 0 });
  assert.equal(h.rally, null);
});
test('題名からの挑戦は、旅で会ったときの力で始まり、旅の記録には数えません', () => {
  const save = fresh();
  assert.ok(!save.trials.some((q) => q.id === 'last'));
  save.d.runs = 1;
  save.face({ lv: LV, arts: ARTS, scales: 5 });
  assert.ok(save.trials.some((q) => q.id === 'last' && q.name === '虚空ノ龍' && q.open));
  const g = new Game({ seed: 2, ...save.voidKit, stage: LAST, last: true, trial: true, truth: false });
  assert.deepEqual([g.lv, g.arts.owned, g.staked], [LV, ARTS, true]);
  g._bang(null);
  assert.deepEqual([g.won.clear, g.won.trial], [false, true]);
  save.add(g.won);
  assert.deepEqual([save.d.clears, save.d.bestTime, save.d.bestScore], [0, 0, 0]);
});
test('結果の画面では、やり直しがいちばん先に選ばれます', () => {
  const save = fresh(),
    g = arrive(),
    m = new Menus(null, { save, rally: null, replay: { ready: false } });
  let html = '';
  m._open = (h) => (html = h);
  m._sel = () => {};
  fall(g);
  const r = g.result();
  m.result(r, save, [], false, null, false, {});
  assert.ok(!html.includes('data-a="rally"'));
  m.app.rally = g.rally;
  m.result(r, save, [], false, null, false, {});
  assert.ok(html.includes('第1の姿から、やり直す') && html.indexOf('data-a="rally"') < html.indexOf('data-a="retry"'));
});
test('体験版は、記録を読まず、残しもしません', () => {
  const save = fresh(true);
  globalThis.localStorage.kept['wagurai.save.v1'] = '{"v":3,"souls":7}';
  assert.equal(new Save(true).d.souls, 0);
  save.d.souls = 99;
  save.write();
  assert.equal(new Save().d.souls, 7);
});
