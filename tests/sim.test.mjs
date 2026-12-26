/** 輪・物・敵・地図など、計算の中核を確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorldMap, CELLS } from '../src/sim/WorldMap.js';
import { Game, FULL, SOULS, SCALES, SCALES_AT } from '../src/sim/Game.js';
import { STAGES, buildLayout } from '../src/sim/stages.js';
import { UPGRADES, EVOLVE, META, META_STEP, FORMS, computeStats, rollChoices, metaCost } from '../src/sim/upgrades.js';
import { DRAGON_ARTS } from '../src/sim/DragonArts.js';
import { THREATS, HOW, PAT, RIVAL_PAT, movesOf, threatOf, present } from '../src/sim/threats.js';
import { Rng, inPoly, polyArea, angDiff } from '../src/sim/math.js';
import { run } from './run.mjs';

test('多角形の内側と面積を正しく判定します', () => {
  const p = [0, 0, 10, 0, 10, 10, 0, 10];
  assert.ok(inPoly(5, 5, p));
  assert.ok(!inPoly(11, 5, p));
  assert.equal(Math.abs(polyArea(p)), 100);
  assert.ok(Math.abs(angDiff(3.1, -3.1) - (Math.PI * 2 - 6.2)) < 1e-9);
});
test('円を描くと、輪が閉じて物が喰われます', () => {
  const g = new Game({ seed: 3 });
  let loops = 0;
  for (let i = 0; i < 1500 && !loops; i++) {
    g.d.inv = 9;
    g.step(1 / 60, { dir: g.d.dir + 0.6, dash: false });
    loops = g.events.filter((e) => e.type === 'loop').length;
  }
  assert.ok(loops > 0);
  assert.ok(g.eaten > 0);
  assert.ok(g.alive < g.objs.length);
});
test('まっすぐ進むだけでは、輪になりません', () => {
  const g = new Game({ seed: 3 });
  for (let i = 0; i < 240; i++) g.step(1 / 60, { dir: -Math.PI / 2, dash: false });
  assert.equal(g.loops, 0);
});
test('同じ種と入力なら、同じ結果になります', () => {
  const a = run({ seed: 11 }, 0.6, 40),
    b = run({ seed: 11 }, 0.6, 40);
  assert.deepEqual([a.score, a.eaten, a.loops, a.d.x], [b.score, b.eaten, b.loops, b.d.x]);
});
test('どの世界も、十分な数の物が範囲の中に置かれます', () => {
  for (const s of STAGES)
    for (const seed of [1, 5, 9]) {
      const l = buildLayout(s, new Rng(seed));
      assert.ok(l.objs.length > 500, s.id);
      assert.ok(
        l.objs.every((o) => Number.isFinite(o.x + o.z) && Math.hypot(o.x, o.z) <= s.arena * 1.05),
        s.id,
      );
    }
});
test('強化は上限を超えず、神化は条件を満たすと現れます', () => {
  const lv = {},
    rng = new Rng(4);
  for (let i = 0; i < 300; i++) {
    const c = rollChoices(lv, rng);
    if (!c.length) break;
    assert.equal(new Set(c.map((q) => q.id)).size, c.length);
    lv[c[0].id] = (lv[c[0].id] || 0) + 1;
  }
  for (const k in lv) assert.ok(lv[k] <= (UPGRADES[k]?.max ?? 1), k);
  for (const [k, e] of Object.entries(EVOLVE)) {
    const need = Object.fromEntries(e.need);
    let seen = false;
    for (let s = 0; s < 40 && !seen; s++) seen = rollChoices({ ...need }, new Rng(s)).some((q) => q.id === k);
    assert.ok(seen, k);
  }
});
test('能力値は、どの龍と龍脈でも有限です', () => {
  for (const f of FORMS)
    for (const m of [{}, Object.fromEntries(Object.entries(META).map(([k, v]) => [k, v.max]))])
      for (const v of Object.values(computeStats({}, m, f))) if (typeof v === 'number') assert.ok(Number.isFinite(v));
  for (const [k, m] of Object.entries(META)) {
    // 上限まで、効き目が減ることなく増えつづけます
    let old = 0;
    for (let l = META_STEP; l <= m.max; l += META_STEP) {
      assert.ok(m.v(l) >= old && Number.isFinite(m.v(l)), k);
      old = m.v(l);
    }
    assert.ok(m.say(m.v(META_STEP)).length > 3 && m.v(m.max) > m.v(m.max / 2), k);
  }
});
test('鱗がないときに当たると終わり、無敵の間と、操作を覚える間は当たりません', () => {
  const g = new Game({ seed: 2, scales: 0 });
  assert.ok(g.d.inv > 0);
  assert.ok(!g.hurt('bullet'));
  g.d.inv = 0;
  assert.ok(g.hurt('bullet'));
  assert.equal(g.over, 'dead');
  assert.equal(g.result().by, 'bullet');
  const t = new Game({ seed: 2, tutorial: true });
  t.d.inv = 0;
  assert.ok(!t.hurt('bullet'));
});
test('旅の終わりに得る魂は、喰った龍の数で決まり、1体も喰わなければ0です', () => {
  const g = new Game({ seed: 2, stage: 1, scales: 0 });
  g.score = 1e6;
  g.time = 500;
  // 番人は龍ではないため、数えません
  g.phase = 'feast';
  g._summon(g.stage.mid);
  g.boss.dead = true;
  g._boss(0);
  assert.ok(g.midDone);
  assert.equal(g.result().souls, 0);
  g._summonDragon();
  g.boss.dead = true;
  g._boss(0);
  assert.equal(g.result().slain, 1);
  assert.equal(g.result().souls, SOULS);
  g.over = 'end';
  assert.equal(g.result().souls, SOULS, '自分で終えても同じです');
  assert.ok(Object.keys(META).every((k) => metaCost(k, 0) <= SOULS), '1体喰えば、どの龍脈も1度育てられます');
});
test('練習の間は、最初の世界だけ、当たっても終わりません', () => {
  const g = new Game({ seed: 2, practice: true, scales: 0 });
  g.d.inv = 0;
  assert.ok(!g.hurt('ring'));
  assert.equal(g.over, null);
  assert.ok(g.events.some((e) => e.type === 'practice' && e.by === 'ring'));
  g.loadStage(1);
  assert.ok(g.events.at(-1).taught);
  g.d.inv = 0;
  assert.ok(g.hurt('ring'));
});
test('頭に当たると鱗が割れて耐え、なくなってから当たると終わります', () => {
  assert.deepEqual(['easy', 'normal', 'hard'].map((diff) => new Game({ seed: 2, diff }).scales), [4, 3, 2]);
  const g = new Game({ seed: 2, scales: SCALES });
  for (let i = SCALES - 1; i >= 0; i--) {
    g.d.inv = 0;
    g.bullets.push({ x: g.d.x + 3, z: g.d.z, vx: 0, vz: 0, t: 0 });
    assert.ok(!g.hurt('bullet'));
    assert.ok(g.d.inv > 1 && g.bullets.length === 0);
    assert.deepEqual([g.scales, g.over], [i, null]);
    // 無敵の間は、続けて割れません
    assert.ok(!g.hurt('bullet') && g.scales === i);
  }
  g.d.inv = 0;
  assert.ok(g.hurt('bullet'));
});
test('界の龍を倒すと鱗が1枚増え、上限は超えません', () => {
  for (const [have, want] of [
    [0, 1],
    [SCALES, SCALES],
  ]) {
    const g = new Game({ seed: 5, scales: have });
    g._summon(STAGES[0].dragon);
    g.boss.dead = true;
    g._boss(1 / 60);
    assert.equal(g.scales, want);
  }
});
test('地図は、喰った場所を空にし、行き先に残りの多い場所か主を選びます', () => {
  const g = new Game({ seed: 3 }),
    m = new WorldMap();
  g.phase = 'feast';
  m.update(g, 1);
  const all = m.now.reduce((a, b) => a + b, 0);
  assert.ok(all > 0 && m.target.kind === 'food');
  // 右半分を喰い終えると、右は空になり、左を指します
  for (const o of g.objs) if (o.x > 0) o.st = 1;
  m.update(g, 5);
  for (let j = 0; j < CELLS; j++) assert.equal(m.now[j * CELLS + CELLS - 3], 0);
  assert.ok(m.full.reduce((a, b) => a + b, 0) >= all - 1);
  assert.ok(m.target.x <= g.stage.arena / CELLS);
  g._summon(STAGES[0].mid);
  m.update(g, 1);
  assert.deepEqual([m.target.kind, m.target.x], ['mid', g.boss.x]);
});
test('加速している間は、弾をすり抜けます', () => {
  const g = new Game({ seed: 2, scales: 0 });
  g.d.inv = 0;
  g.d.dashing = true;
  g.bullets.push({ x: g.d.x, z: g.d.z, vx: 0, vz: 0, t: 0 });
  g._bullets(1 / 60);
  assert.equal(g.over, null);
  assert.equal(g.bullets.length, 1);
  g.d.dashing = false;
  g._bullets(1 / 60);
  assert.equal(g.over, 'dead');
});
test('番人と龍のすべての攻撃に、扱い方の説明があります', () => {
  for (const t of Object.values(THREATS)) assert.ok(HOW[t.how] && t.name && t.short && t.text);
  for (const s of STAGES) {
    for (const p of s.mid.pat) assert.ok(THREATS[PAT[p]], p);
    for (const a of s.dragon.arts) assert.ok(THREATS[RIVAL_PAT[a]], a);
    assert.ok(THREATS[s.dragon.art]);
    for (const k of [...movesOf(s.mid), ...movesOf(s.dragon)]) assert.ok(THREATS[k], k);
  }
  for (const by of ['bullet', 'ring', 'beam', 'mortar', 'boss', 'fang', 'coil', ...Object.keys(DRAGON_ARTS).filter((k) => !DRAGON_ARTS[k].heir)]) assert.equal(threatOf(by), by);
  assert.equal(threatOf('charger'), 'foe');
});
test('場にある攻撃を、場所つきで調べられます', () => {
  const g = new Game({ seed: 2 });
  assert.equal(present(g).length, 0);
  g.zone(g.d.x + 5, g.d.z, 4, 1);
  g.ringWave(g.d.x + 9, g.d.z, 10);
  assert.deepEqual(
    present(g).map((e) => e.key),
    ['mortar', 'ring'],
  );
});
test('番人を喰うまで、世界は満ちきりません', () => {
  const g = new Game({ seed: 4 });
  g.phase = 'feast';
  g.gain(1e6);
  assert.equal(g.gauge, 0, '得点や育ちだけでは、満ちません');
  const eat = (to) => {
    for (const o of g.objs) if (!o.st && g.eatenMass < g.goal * to) g._hitObj(o, 1e9, 0, 0);
  };
  eat(0.4);
  assert.ok(Math.abs(g.gauge - 0.4) < 0.02, '喰った量のとおりに満ちます');
  eat(1.01);
  assert.ok(g.gauge < 1);
  g.midDone = true;
  eat(1.02);
  assert.equal(g.gauge, 1);
  const all = g.objs.reduce((s, o) => s + o.mass, 0);
  assert.ok(g.eatenMass / all >= STAGES[0].full && FULL >= STAGES[0].full, '満ちたときは、決めた割合だけ喰っています');
});
