/** 倒れる一撃から1度だけ生き残る力と、ラスボスから夢幻大蛇へ切り替わる演出を確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, TURN } from '../src/sim/Game.js';
import { STAND } from '../src/sim/LastStand.js';
import { STAGES, ABYSS } from '../src/sim/stages.js';
import { Hydra, LIVES } from '../src/sim/Hydra.js';
import { FORMS } from '../src/sim/upgrades.js';

/** 鱗のない状態のゲームを作ります。@param {object} [o] 設定 @returns {Game} */
const bare = (o = {}) => {
  const g = new Game({ seed: 3, form: 'd_void', ...o });
  g.tutorial = 9;
  g.scales = 0;
  g.d.inv = 0;
  return g;
};
/** 時を進めます。@param {Game} g ゲーム @param {number} s 秒 @returns {string[]} 起きたことの名前 */
const go = (g, s) => {
  const E = [];
  for (let i = 0; i < s * 60; i++) {
    g.choices = null;
    g.pending = 0;
    g.step(1 / 60, { dir: i / 40, dash: false });
    E.push(...g.events.map((e) => e.type));
    g.events.length = 0;
  }
  return E;
};

test('無限は、鱗がないときに受けた一撃から生き残り、時を止めて覚醒し、まわりの敵を世界ごと消します', () => {
  const g = bare(),
    { d } = g;
  for (let i = 0; i < 12; i++) g.foes.spawn(['chaser', 'shooter', 'charger'][i % 3], d.x + Math.cos(i) * 40, d.z + Math.sin(i) * 40);
  g.shoot(d.x + 30, d.z, 0, 1);
  const n = g.alive,
    was = { ...g.st };
  g.events.length = 0;
  assert.equal(g.hurt('bullet'), false);
  assert.deepEqual(
    g.events.map((e) => e.type),
    ['defy', 'halt'],
    '傷を受けたあとに、刻止めと同じ波が広がります',
  );
  assert.ok(!g.over && g.halt && g.roused && g.st.power > was.power && g.st.speed > was.speed);
  const E = go(g, STAND.hold + 0.1);
  assert.ok(E.includes('resume') && !g.halt && !g.over);
  assert.ok(g.foes.list.every((e) => Math.hypot(e.x - d.x, e.z - d.z) > 40) && !g.bullets.length);
  assert.ok(g.alive < n * 0.8 && g.arts.list.some((a) => a.kind === 'null'));
  assert.ok(g.trait.eaten < 60, '消した物で、体が一気に育つこともありません');
  assert.ok(g.gauge <= STAND.fill + 0.02, '消した物で、世界が一気に満ちることはありません');
  assert.ok(g.objs.reduce((s, o) => s + (o.st ? 0 : o.mass), 0) + g.eatenMass > g.goal, '残った物で、満たせます');
  assert.ok(g.roused, '時が動いたあとも、しばらく覚醒が続きます');
  g.mortal = false;
  go(g, STAND.awake + 0.1);
  assert.ok(!g.roused);
});
test('生き残れるのは、旅と、そのあとの龍戦を通して1度だけです', () => {
  const g = bare();
  g.hurt('bullet');
  go(g, STAND.hold + 0.1);
  g.loadStage(1);
  assert.ok(g.stand.used && !g.roused);
  g.won = {};
  g._beyond();
  g.loadStage(0);
  assert.ok(g.melee && g.stand.used);
  g.scales = 0;
  g.d.inv = 0;
  const lord = { def: { lord: true } };
  assert.equal(g.hurt('bullet', lord), true);
  assert.equal(g.over, 'dead');
  // 龍戦だけを遊ぶときも、1度だけ使えます
  const h = bare({ endless: true });
  assert.ok(!h.hurt('dragon', lord) && h.stand.used && !h.over);
});
test('生き残りは「無限」だけの力で、選ぶ画面の説明には書きません', () => {
  for (const f of FORMS) if (f.trait !== 'muhen') assert.equal(bare({ form: f.id }).hurt('bullet'), true, f.id);
  assert.doesNotMatch(JSON.stringify(FORMS), /生き残/);
});
test('生き残りの一掃は、番人と界の龍に深い傷を負わせますが、とどめは刺しません', () => {
  STAGES.forEach((s, stage) => {
    for (const def of [s.mid, s.dragon]) {
      const g = bare({ stage });
      g._summon(def);
      go(g, 1.2);
      g.d.inv = 0;
      const B = g.boss,
        hp = B.hp;
      B.x = g.d.x;
      B.z = g.d.z;
      g.scales = 0;
      g.hurt('touch');
      g.stand.burst();
      assert.ok(!B.dead && B.hp > 0 && B.hp < hp, def.name);
    }
  });
});
test('生き残って時が止まっている間に囲んでも、時が動く瞬間に、番人と龍は倒れません', () => {
  const ring = (B, r) => Array.from({ length: 48 }, (_, i) => [B.x + Math.cos(i / 7.64) * r, B.z + Math.sin(i / 7.64) * r]).flat();
  /** 残りわずかの主を、生き残りの最中に囲みます。@param {Game} g ゲーム @param {object} B 主 */
  const settle = (g, B) => {
    B.t = 9;
    B.stagger = 0;
    if (B.nodes) for (const n of B.nodes) Object.assign(n, { hp: 0.3, t: 9 });
    B.hp = B.nodes ? 0.3 * B.nodes.length : 0.3;
    g.d.inv = g.scales = 0;
    g.hurt('touch', { def: { lord: true } });
    assert.ok(g.halt.stand);
    g.halt.loops.push({ poly: ring(B, 200), ratio: 0.9, cx: B.x, cz: B.z, rad: 200 });
    g._resume();
    assert.ok(!B.dead && B.hp > 0, B.def.name);
    // 時が動いたあとに閉じた輪では、いつもどおり倒せます
    if (!B.nodes) {
      B.stagger = 0;
      g.closeLoop(ring(B, 200), 0.9);
      assert.ok(B.dead, B.def.name);
    }
  };
  STAGES.forEach((s, stage) => {
    for (const def of [s.mid, s.dragon]) {
      const g = bare({ stage });
      g._summon(def);
      settle(g, g.boss);
    }
  });
  const g = bare({ endless: true });
  g.d.path.reset(0, 0, 0, 40);
  settle(g, g.melee.add(g.melee._pick(), 60, 0));
});
test('第2の姿を破ると、時が止まって世界ごと消え、傷つかずに、夢幻大蛇のいる場所へ切り替わります', () => {
  const g = bare({ stage: 5, last: 'apex', sequel: true, scales: 2 });
  g.step(1 / 60, { dir: 0, dash: false });
  g.scales = 2;
  g.boss.wrapped = true;
  g.boss.hit(1);
  g._boss(1 / 60);
  // 星が集まり、宇宙を超えてから、時が止まります
  while (g.phase === 'gather') g.step(1 / 60, { dir: 0, dash: false });
  const { x, z } = g.d;
  assert.ok(g.turn && g.ate);
  let E = go(g, TURN.hold - 0.1);
  assert.ok(!E.includes('collapse') && g.d.x === x && g.d.z === z, '止まっている間は、自分の龍も動きません');
  assert.equal(g.hurt('ring'), false);
  E = go(g, 0.2);
  assert.ok(E.includes('collapse') && g.arts.list.some((a) => a.kind === 'null') && g.objs.every((o) => o.st));
  E = go(g, TURN.fall);
  assert.ok(E.includes('stage') && g.stage === ABYSS && g.boss instanceof Hydra && !g.turn && g.scales === LIVES);
});
