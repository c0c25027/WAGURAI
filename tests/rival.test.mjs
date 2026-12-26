/** 番人と界の龍と、その技を確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, SCALES_AT } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { LAST, STAGES } from '../src/sim/stages.js';
import { FORMS } from '../src/sim/upgrades.js';
import { DRAGON_ARTS, ART_MAX } from '../src/sim/DragonArts.js';
import { run } from './run.mjs';

test('どの界の龍も、名前と技が違い、囲めば倒せます', () => {
  const D = STAGES.map((s) => s.dragon);
  assert.equal(new Set(D.map((d) => d.name)).size, STAGES.length);
  assert.equal(new Set(D.map((d) => d.arts.join())).size, STAGES.length);
  assert.equal(new Set(STAGES.map((s) => s.mid.id)).size, STAGES.length);
  D.forEach((d, stage) => {
    const g = new Game({ seed: 5, stage });
    g._summon(d);
    for (const a of d.arts) assert.equal(typeof g.boss[`_${a}`], 'function', a);
    for (let i = 0; i < 120; i++) g.boss.update(1 / 60);
    assert.ok(Number.isFinite(g.boss.x + g.boss.r));
    for (let i = 0; i < 20 && !g.boss.dead; i++) g.boss.hit(1);
    assert.ok(g.boss.dead, d.name);
  });
});
test('界の龍は、それぞれ違う固有の技を持ち、時間がたつと自動で出します', () => {
  // 囲んだときに出る技(ring)は、固有の技とは別に数えます
  const list = Object.entries(DRAGON_ARTS).filter(([, a]) => !a.ring);
  assert.deepEqual(new Set(STAGES.map((s) => s.dragon.art)), new Set(list.map(([k]) => k)));
  assert.equal(new Set(list.map(([, a]) => a.el)).size, STAGES.length);
  STAGES.forEach((s, stage) => {
    const g = new Game({ seed: 5, stage });
    g._summon(s.dragon);
    let n = 0;
    for (let i = 0; i < 60 * 14; i++) {
      g.d.inv = 9;
      g.d.path.x = g.boss.x + 20;
      g.d.path.z = g.boss.z;
      g.boss.update(1 / 60);
      g.arts.update(1 / 60);
      n += g.events.filter((e) => e.type === 'art' && !e.own && e.id === s.dragon.art).length;
      g.events.length = 0;
      for (const a of g.arts.list) assert.ok(Number.isFinite(a.x + a.z), a.kind);
    }
    assert.ok(n > 0, s.dragon.name);
  });
});
for (const id of Object.keys(DRAGON_ARTS))
  test(`龍を倒して得た技「${DRAGON_ARTS[id].name}」は、自動で出て、物か敵に効きます`, () => {
    const g = new Game({ seed: 7 });
    g.phase = 'feast';
    assert.equal(g.arts.learn(id), 1);
    let n = 0,
      most = 0;
    for (let i = 0; i < 60 * 16; i++) {
      g.d.inv = 9;
      for (let k = 0; k < 6 && i % 200 === 0; k++) g.foes.add('chaser', g.d.x + Math.cos(k) * 14, g.d.z + Math.sin(k) * 14);
      const a = g.eaten + g.kills;
      if (i % 60 === 0) g.arts.looped({ cx: g.d.x, cz: g.d.z, rad: 12 });
      g.arts.update(1 / 60);
      most += g.eaten + g.kills - a;
      n += g.events.filter((e) => e.type === 'art' && e.own).length;
      g.events.length = 0;
    }
    assert.ok(n >= 1 && most > 0, `${n} ${most}`);
    assert.equal(g.over, null);
  });
test('界の龍を喰うと技が手に入り、重ねると上限まで育ちます', () => {
  const g = new Game({ seed: 5 });
  g._summon(STAGES[0].dragon);
  g.boss.dead = true;
  g._boss(1 / 60);
  assert.deepEqual(g.arts.owned, { okuribi: 1 });
  assert.ok(g.events.some((e) => e.type === 'learn' && e.id === 'okuribi'));
  for (let i = 0; i < 5; i++) g.arts.learn('okuribi');
  assert.equal(g.arts.owned.okuribi, ART_MAX);
  assert.deepEqual(new Game({ seed: 1, arts: { mu: 9, none: 1 } }).arts.owned, { mu: ART_MAX });
});
test('敵の技は、予告の間は当たらず、範囲の外にいれば当たりません', () => {
  for (const s of STAGES) {
    const g = new Game({ seed: 9 });
    g._summon(s.dragon);
    g.d.inv = 0;
    g.arts.foe(s.dragon.art, g.boss);
    for (const a of g.arts.list) assert.ok(!a.danger(g.d.x, g.d.z, 0, 1), a.kind);
    // 遠く離れた場所では、終わりまで一度も危なくなりません
    for (let i = 0; i < 400 && g.arts.list.length; i++) {
      for (const a of g.arts.list) assert.ok(!a.danger(1e4, 1e4, 0.2, 1), a.kind);
      g.d.inv = 9;
      g.arts.update(1 / 60);
    }
    assert.equal(g.arts.list.length, 0, s.dragon.art);
  }
});
test('刹那は、弾が目の前に来たときに発動し、続けては発動しません', () => {
  const g = new Game({ seed: 6 });
  g.d.inv = 0;
  g.d.speed = 25;
  g.bullets.push({ x: g.d.x + Math.cos(g.d.dir) * 8, z: g.d.z + Math.sin(g.d.dir) * 8, vx: 0, vz: 0, t: 0 });
  g._sense(1 / 60);
  assert.ok(g.peril > 0);
  const cd = g.perilCd;
  g._sense(1 / 60);
  assert.ok(g.perilCd < cd);
});
test('スローの最中に界の龍を倒しても、次の世界へ昇る演出は、普通の速さです', () => {
  for (const [stage, phase] of [
    [1, 'ascend'],
    [LAST, 'omen'],
  ]) {
    const g = new Game({ seed: 6, stage });
    g.midDone = true;
    g._summonDragon();
    g.d.inv = 0;
    g.peril = 0.2;
    g.ringed = 1.2;
    assert.ok(g.slow, '戦いの間は、ゆるみます');
    g.boss.hit(1e9);
    for (let i = 0; i < 60 && g.phase === 'boss'; i++) {
      g.peril = 0.2;
      g.step(1 / 60, { dir: null, dash: false });
    }
    assert.equal(g.phase, phase);
    const to = g.stageIndex;
    for (let i = 0; i < 60 * 20 && g.phase === phase; i++) {
      assert.ok(!g.slow, '演出の間は、ゆるみません');
      g.step(1 / 60, { dir: null, dash: false });
    }
    if (phase === 'ascend') assert.equal(g.stageIndex, to + 1);
    assert.ok(!g.slow, '演出が終わっても、前のスローは残りません');
  }
});
test('演出・時止め・倒れたあとは、危険の直前のスローが、どれも解けています', () => {
  for (const phase of ['omen', 'ascend', 'bigbang']) {
    const g = new Game({ seed: 6 });
    g.peril = g.ringed = 1;
    assert.ok(g.slow);
    g.phase = phase;
    assert.ok(!g.slow, phase);
  }
  const g = new Game({ seed: 6 });
  g.peril = 1;
  g.over = 'dead';
  assert.ok(!g.slow);
  g.over = null;
  g.halt = { t: 0, dur: 2, loops: [] };
  assert.ok(!g.slow);
  g.step(1 / 60, { dir: null, dash: false });
  assert.equal(g.peril, 0);
});
test('番人と界の龍を順に喰うと、次の世界へ続きます', () => {
  const seen = [],
    g = run({ seed: 21, safe: true }, 0.6, 400, (q) => {
      if (q.boss && seen.at(-1) !== q.boss.def.id) seen.push(q.boss.def.id);
      return q.stageIndex === 1 && q.phase === 'feast';
    });
  assert.deepEqual(seen, [STAGES[0].mid.id, STAGES[0].dragon.id]);
  assert.equal(g.stageIndex, 1);
  assert.ok(Math.abs(g.d.g - 1) < 0.3);
  assert.ok(Math.hypot(g.d.x, g.d.z) <= g.stage.arena);
});
for (let i = 1; i <= LAST; i++)
  test(`第${i + 1}の界を、当たらない条件で最後まで抜けられます`, () => {
    const o = { seed: 40 + i, stage: i },
      g = new Game(o),
      b = new Bot(0.6, 3);
    g.mortal = false;
    // 虚空ノ龍の第2の姿は体力が多く、ほかの世界より長くかかります
    while (!g.over && !g.won && g.time < (i === LAST ? 900 : 600) && g.stageIndex === i) {
      if (g.choices) g.choose(b.pick(g));
      g.step(1 / 60, b.think(g, 1 / 60));
      g.events.length = 0;
    }
    assert.ok(i === LAST ? g.won?.clear : g.stageIndex === i + 1, `${g.phase} ${g.time}`);
  });
test('輪廻の旅では、敵が強くなります', () => {
  const a = new Game({ seed: 1 }),
    b = new Game({ seed: 1, loop: 2 });
  assert.ok(b.foes.add('chaser', 0, 0).hp > a.foes.add('chaser', 0, 0).hp);
});
test('固有の力の光は、選んだ龍の色で光り、敵の龍の技と違う色になります', () => {
  for (const [form, kind] of [
    ['d_uminari', 'michi'],
    ['d_hyakuto', 'okuribi'],
  ]) {
    const g = new Game({ seed: 2, form });
    g.trait.loop({ n: 5, cx: 0, cz: 0, rad: 8 }, [0, 0, 9, 0, 9, 9, 0, 9, 4, 4, 2, 2], true);
    const a = g.arts.list.find((q) => q.kind === kind);
    assert.ok(a.rgb.every((v, i) => Math.abs(v - g.look.glow[i] * 1.15) < 1e-9));
    const foe = DRAGON_ARTS[g.form.dragon.art].rgb;
    assert.ok(Math.hypot(...a.rgb.map((v, i) => v - foe[i])) > 0.5);
  }
  const a = new Game({ seed: 2, form: 'gold', hue: 1 }),
    b = new Game({ seed: 2, form: 'gold' });
  assert.notDeepEqual(a.look.glow, b.look.glow);
  assert.deepEqual(a.st, b.st);
});
test('はじめて当たった世界を覚えます', () => {
  const g = new Game({ seed: 2, practice: true });
  assert.equal(g.result().hitAt, null);
  g.d.inv = 0;
  g.hurt('foe');
  assert.equal(g.result().hitAt, 0);
});
for (const f of FORMS)
  test(`${f.name}の力で、しばらく遊んでも壊れません`, () => {
    const g = run({ seed: 5, form: f.id, stage: 2, safe: true }, 0.6, 45);
    // 満ちるには世界の7割を喰う必要があるため、45秒では少しだけ満ちます。虚空ノ龍は、どの世界でも生まれたときの小さな体で始まるため、はじめは満ち方がゆっくりです
    assert.ok(g.gauge > (f.trait === 'muhen' ? 0.025 : 0.05) || g.stageIndex > 2);
    assert.ok(g.arts.list.length < 60);
    if (g.trait.meter !== null) assert.ok(g.trait.meter >= 0 && g.trait.meter <= 1);
  });
test('三つ星は、3つ目の輪で星を結びます', () => {
  const g = new Game({ seed: 2, form: 'd_hoshikuzu' });
  for (const [x, z] of [
    [0, 0],
    [30, 0],
    [0, 30],
  ])
    g.trait.loop({ n: 5, cx: x, cz: z, rad: 8 }, [], true);
  const s = g.arts.list.filter((a) => a.kind === 'seiza');
  assert.equal(s.length, 1);
  assert.equal(s[0].poly.length, 6);
  assert.equal(g.trait.meter, 0);
});
test('とどめは、自分の体で囲んだときだけ刺せます', () => {
  const g = new Game({ seed: 3 });
  g.phase = 'feast';
  const e = g.foes.add('chaser', g.d.x + 20, g.d.z);
  for (const src of ['bolt', 'fire', 'orb', 'art', 'meteor', 'echo', 'shadow', 'bite', 'dash', 'thorn']) assert.ok(!g.hitFoe(e, 99, src), src);
  assert.ok(e.weak && e.hp > 0 && g.foes.list.includes(e));
  // 弱った敵は、頭に触れても鱗を割りません
  e.x = g.d.x;
  e.z = g.d.z;
  e.born = 9;
  g.d.inv = 0;
  g.foes.update(1 / 60);
  assert.equal(g.scales, SCALES_AT + g.hard.scales);
  assert.ok(g.hitFoe(e, 0.1, 'loop'));
  assert.equal(g.kills, 1);
  // 金の宝珠は敵ではないため、触れて取れます
  assert.ok(g.hitFoe(g.foes.add('gold', 0, 0), 9, 'bite'));
  for (const def of [STAGES[1].mid, STAGES[1].dragon]) {
    g._summon(def);
    for (let i = 0; i < 200; i++) g.boss.wound(1);
    g.boss.hit(9, false);
    assert.ok(!g.boss.dead && g.boss.hp > 0, def.id);
    g.boss.stagger = 0;
    g.boss.hp = 0.3;
    g.boss.hit(0.5);
    assert.ok(g.boss.dead, def.id);
  }
});
test('界の龍は、傷を負うほど短く細くなり、番人は輪に収まる大きさです', () => {
  for (const s of STAGES) {
    const g = new Game({ seed: 3 });
    g._summon(s.dragon);
    const B = g.boss,
      len = B.serpent.length,
      girth = B.girth,
      r = B.r;
    B.hp = B.max * 0.1;
    for (let i = 0; i < 240; i++) B.update(1 / 60);
    assert.ok(B.serpent.length < len * 0.55 && B.girth < girth * 0.7 && B.r < r * 0.7, s.dragon.id);
    assert.ok(s.mid.r <= 5.2, s.mid.id);
  }
});
test('自分の技は、継いだ技もふくめて、いつも自分の龍の色で光ります', () => {
  for (const id of Object.keys(DRAGON_ARTS))
    for (const hue of [0, 1, 2]) {
      const g = new Game({ seed: 7, form: 'jade', hue });
      g.phase = 'feast';
      g.arts.learn(id);
      for (let i = 0; i < 900 && !g.arts.list.some((a) => a.own); i++) {
        g.arts.update(1 / 60);
        g.arts.looped({ cx: g.d.x, cz: g.d.z, rad: 8 });
      }
      const own = g.arts.list.filter((a) => a.own);
      assert.ok(own.length && own.every((a) => a.rgb.every((v, i) => Math.abs(v - g.look.glow[i] * 1.15) < 1e-9)), id);
      g._summon(STAGES[0].dragon);
      g.arts.foe(id, g.boss);
      assert.ok(
        g.arts.list.filter((a) => !a.own).every((a) => !a.rgb),
        id,
      );
    }
});
test('界の龍の技は、自分が使う同じ技より、数か広さで必ず上回ります', () => {
  /** 技を1回出し、印の広さの合計と数を返します。 */
  const cast = (id, own, lv) => {
    const g = new Game({ seed: 7, stage: 1 });
    for (let i = 0; i < 90; i++) g.step(1 / 60, { dir: 0, dash: false });
    g.arts.clear(true);
    g.phase = 'play';
    const d = g.d,
      B = { x: d.x + 20, z: d.z, dir: 0, pts: new Float32Array(64), def: { lord: true } };
    if (own) {
      g.arts.owned = { [id]: lv };
      g.arts.cd = { [id]: 0 };
      g.arts._own(1 / 60);
      g.arts.looped({ cx: d.x, cz: d.z, rad: 0 });
    } else g.arts.foe(id, B);
    const L = g.arts.list.filter((a) => a.own === own);
    return { n: L.length, size: L.reduce((s, a) => s + Math.pow((id === 'okuribi' ? 1 : id === 'oshio' ? a.wide : a.R || a.r) / d.g, 2), 0) };
  };
  // 夢幻大蛇の頭だけから継げる技(heir)は、界の龍が使いません
  for (const id of Object.keys(DRAGON_ARTS).filter((k) => !DRAGON_ARTS[k].heir)) {
    const foe = cast(id, false, 1),
      own = cast(id, true, 3);
    assert.ok(own.n > 0, `${id}: 自分の技が出ます`);
    assert.ok(foe.n >= own.n, `${id}: 数 ${foe.n} ≥ ${own.n}`);
    assert.ok(foe.size > own.size * 1.4, `${id}: 広さ ${foe.size.toFixed(0)} > ${own.size.toFixed(0)}`);
  }
});
test('帯電は、長く加速したあとにだけ、雷を落とします', () => {
  const g = new Game({ seed: 3, form: 'd_tekki' });
  g.mortal = false;
  g.arts.clear(true);
  const bolts = () => g.arts.list.filter((a) => a.kind === 'ikazuchi').length;
  g.d.dashing = true;
  g.trait.step(0.2);
  g.d.dashing = false;
  g.trait.step(0.01);
  assert.equal(bolts(), 0);
  g.d.dashing = true;
  g.trait.step(1);
  assert.ok(g.trait.meter > 0.6);
  g.d.dashing = false;
  g.trait.step(0.01);
  assert.equal(bolts(), 1);
  assert.equal(g.trait.meter, 0);
});
