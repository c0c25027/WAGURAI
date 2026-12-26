/** 世界ごとの育ち直し、界の龍の耐久力、龍戦へ持ち越さないもののテストです。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, MID_AT, TOWN } from '../src/sim/Game.js';
import { BLOWS, SOAK } from '../src/sim/Rival.js';
import { LAST, STAGES } from '../src/sim/stages.js';

/** 長躯で伸びた分の長さです。@param {Game} g ゲーム @returns {number} */
const extra = (g) => g.st.length - 1;

test('長躯で伸びた体は、世界が変わると縮み、番人が現れるまで喰うと、もとへ戻ります', () => {
  const g = new Game({ seed: 3, stage: 0, form: 'gold', lv: { long: 4 } });
  const full = extra(g);
  assert.ok(full > 0.2, 'はじめの世界では、縮みません');
  g.stageIndex = 2;
  g.loadStage(2);
  assert.ok(Math.abs(extra(g) - full * TOWN) < 0.02);
  g.gauge = MID_AT;
  g._regrow();
  assert.ok(Math.abs(extra(g) - full) < 1e-9);
});
test('選んだ龍が生まれつき持つ長さは、世界が変わっても縮みません', () => {
  for (const form of ['gold', 'd_tekki']) {
    const a = new Game({ seed: 3, stage: 0, form }),
      b = new Game({ seed: 3, stage: 3, form });
    assert.ok(Math.abs(a.st.length - b.st.length) < 1e-9, form);
  }
});
test('界の龍の体力は、世界が進むほど増えます', () => {
  const hp = STAGES.map((s) => s.dragon.hp);
  for (let i = 1; i <= LAST; i++) assert.ok(hp[i] > hp[i - 1] * 1.1, STAGES[i].id);
});
test('界の龍は、力をどれだけ育てても、輪だけでは、決まった回数を囲むまで倒れません', () => {
  for (const stage of [0, 3, LAST]) {
    const g = new Game({ seed: 3, stage });
    g._summon(g.stage.dragon);
    const B = g.boss,
      least = Math.ceil(BLOWS.base + BLOWS.step * stage - 1e-9);
    let n = 0;
    while (!B.dead && n < 50) {
      B.stagger = 0;
      B.hit(Math.min(1e6, B.most));
      n++;
    }
    assert.equal(n, least);
  }
});
test('燃え跡や雷が続けて当たっても、界の龍の体力は、決まった速さより早く減りません', () => {
  const g = new Game({ seed: 3, stage: 4 });
  g._summon(g.stage.dragon);
  const B = g.boss;
  for (let i = 0; i < 100; i++) B.wound(1);
  assert.ok(Math.abs(B.max - B.hp - B.max * SOAK.pool) < 1e-6);
});
test('旅のあとの龍戦では、強化と継いだ技と鱗を手放し、龍脈は残ります', () => {
  const g = new Game({ seed: 3, stage: LAST, form: 'gold', lv: { power: 5, long: 4 }, arts: { ikazuchi: 2 }, meta: { power: 1 } });
  g.scales = 2;
  assert.ok(Object.keys(g.arts.owned).length > 0);
  const bare = new Game({ seed: 3, form: 'gold', meta: { power: 1 } });
  g._beyond();
  assert.ok(g.endless && g.melee);
  assert.deepEqual([g.lv, g.arts.owned, g.level], [{}, {}, 1]);
  assert.equal(g.st.power, bare.st.power);
  assert.equal(g.st.length, bare.st.length);
  assert.equal(g.scales, 0);
});
