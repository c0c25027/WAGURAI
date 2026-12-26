/** 世界の端を囲む龍を確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, SCALES, CRASH } from '../src/sim/Game.js';
import { Rim, RIM, FAR, PEN, VAST } from '../src/sim/Rim.js';
import { BULK, RIVAL_N, SHRINK } from '../src/sim/Rival.js';
import { STAGES, LAST, DEEP } from '../src/sim/stages.js';
import { rimNear } from '../src/sim/threats.js';

/** 頭を端のすぐ内側に置き、外へ向けます。@param {Game} g ゲーム @param {number} [gap] 端までの距離 */
function toEdge(g, gap = 1.2) {
  g.phase = 'feast';
  g.d.path.reset(g.rim.r - gap, 0, 0, 70);
  g.d.inv = 0;
}
/** 外へ向けて進めます。@param {Game} g ゲーム @param {number} sec 秒 @param {boolean} [dash] 加速するか @returns {string[]} 起きたことの種類 */
function push(g, sec, dash = false) {
  const out = [];
  for (let t = 0; t < sec; t += 1 / 60) {
    g.foes.list = [];
    g.bullets = [];
    g.choices = null;
    g.step(1 / 60, { dir: 0, dash });
    out.push(...g.events.map((e) => (e.by ? `${e.type}:${e.by}` : e.type)));
    g.events.length = 0;
  }
  return out;
}

test('物は端の近くに置かれず、端は、その世界の界の龍が囲んでいます', () => {
  STAGES.forEach((s, i) => {
    if (i > LAST) return;
    const g = new Game({ seed: 3, stage: i });
    assert.deepEqual(g.rim.coil, [g.lord]);
    // 虚空ノ龍と戦う広い舞台の分の物(wild)は、端の外に、先に置いてあります
    assert.ok(
      g.objs.filter((o) => !o.wild).every((o) => g.rim.left(o.x, o.z) - o.r > RIM * 0.7),
      s.id,
    );
  });
  // 龍戦の端は、虚空ノ龍を除いた、6体の界の龍です
  assert.equal(new Game({ endless: true }).rim.coil.length, LAST + 1);
});
test('端に触れると鱗が1枚だけ割れ、内側へ押し戻されます。加速していても、すり抜けられません', () => {
  for (const dash of [false, true]) {
    const g = new Game({ seed: 3, stage: 1, scales: SCALES });
    toEdge(g);
    const ev = push(g, 0.6, dash);
    assert.equal(ev.filter((e) => e === 'scale:rim').length, 1);
    assert.equal(g.scales, SCALES - 1);
    assert.ok(g.rim.left(g.d.x, g.d.z) > 8, `端から${g.rim.left(g.d.x, g.d.z)}`);
  }
});
test('鱗がないときに端に触れると、旅が終わります', () => {
  const g = new Game({ seed: 3, stage: 1, scales: 0 });
  toEdge(g);
  push(g, 0.5);
  assert.equal(g.over, 'dead');
  assert.equal(g.killer, 'rim');
});
test('宵町で初めて端に触れたときは、傷を負わずに説明が出て、2度目からは割れます', () => {
  const g = new Game({ seed: 3, scales: SCALES });
  toEdge(g);
  assert.ok(push(g, 0.6).includes('practice:rim'));
  assert.equal(g.scales, SCALES);
  g.rimT = 0;
  toEdge(g);
  push(g, 0.6);
  assert.equal(g.scales, SCALES - 1);
});
test('第2世界の界の龍と戦う間は透明な壁が2倍遠い所にあり、触れても鱗は減らない', () => {
  const g = new Game({ seed: 3, stage: 1, scales: SCALES }),
    r = g.rim.r;
  g.phase = 'feast';
  g.midDone = true;
  g.gauge = 1;
  g.mortal = false;
  g.d.path.reset(-150, 0, 0, 70);
  push(g, 4);
  assert.ok(g.boss?.serpent);
  assert.ok(Math.abs(g.rim.r - r * FAR) < 1e-6 && FAR === 2);
  assert.equal(g.rim.pen, r + PEN, '戦いの舞台の広さは、ほとんど変わりません');
  assert.deepEqual(g.rim.outer, [g.wardrobe.dress(STAGES[2].dragon)]);
  g.mortal = true;
  toEdge(g);
  g.phase = 'boss';
  push(g, 0.4);
  assert.equal(g.over, null);
  assert.equal(g.scales, SCALES); assert.equal(g.rim.name, '外壁');
  assert.equal(new Rim(STAGES[6], 6).outer.length, 6);
});
test('界の龍は、端にぶつかると体力の3分の1を失い、それで倒せます', () => {
  const g = new Game({ seed: 3, stage: 1 });
  g._summon(g.stage.dragon);
  const B = g.boss;
  B.hp = B.max;
  const slam = () => {
    B.crashT = 0;
    B.serpent.x = g.rim.r + 1;
    B.serpent.z = 0;
    g.d.path.reset(g.rim.r - 30, 0, Math.PI, 70);
    B.update(1 / 60);
  };
  slam();
  assert.ok(Math.abs(B.hp - B.max * (1 - CRASH)) < 1e-6);
  B.update(1 / 60);
  assert.ok(B.hp > B.max * 0.6, '続けては傷つきません');
  slam();
  slam();
  assert.ok(B.dead);
});
test('龍戦のふつうの龍は、端にぶつかると倒れ、喰った数に入ります。遠くでぶつかった龍は数えません', () => {
  const g = new Game({ seed: 3, endless: true });
  g.mortal = false;
  const slam = (far) => {
    const B = g.melee.add(g.melee._pick(), 0, 0);
    g.d.path.reset(far ? -300 : g.rim.r - 30, 0, Math.PI, 70);
    B.serpent.x = g.rim.r + 1;
    B.serpent.z = 0;
    B.update(1 / 60);
    return B;
  };
  assert.ok(!slam(true).dead);
  assert.ok(slam(false).dead);
  g.melee.step(1 / 60);
  assert.equal(g.melee.felled, 1);
});
test('端への近さは、外を向いているときだけ増えます', () => {
  const g = new Game({ seed: 3, stage: 1 });
  g.d.path.reset(g.rim.r - 6, 0, 0, 70);
  assert.ok(rimNear(g) > 0.7);
  g.d.path.reset(g.rim.r - 6, 0, Math.PI, 70);
  assert.equal(rimNear(g), 0);
  g.d.path.reset(0, 0, 0, 70);
  assert.equal(rimNear(g), 0);
});
test('旅の界の龍は、大きく始まり、傷を負うほど、決まった大きさまで縮みます', () => {
  for (const [stage, k] of [
    [0, BULK.soft],
    [3, BULK],
  ]) {
    const g = new Game({ seed: 3, stage }),
      D = g.stage.dragon;
    g._summon(D);
    const B = g.boss;
    assert.ok(Math.abs(B.full.len - D.len * k.len * g.d.g) < 1e-6 && Math.abs(B.girth - D.girth * k.girth) < 1e-6);
    B.hp = 0;
    for (let i = 0; i < 600; i++) B._wither(1 / 60);
    assert.ok(Math.abs(B.serpent.length - D.len * SHRINK.len * g.d.g) < 0.1 && Math.abs(B.girth - D.girth * SHRINK.girth) < 0.01);
  }
  const m = new Game({ seed: 3, endless: true }),
    q = STAGES[2].dragon;
  assert.equal(m.melee.add({ ...q }, 0, 0).full.girth, q.girth, '龍戦の龍は、変わりません');
});
/**
 * 戦いの舞台の外へ逃げた界の龍を、すぐ後ろから追いつづけます。
 * @param {boolean} dash 加速しつづけるなら真(偽なら、はじめだけ加速します) @returns {boolean} 端にぶつかったかどうか
 */
const drive = (dash) => {
  const g = new Game({ seed: 3, stage: 1 });
  g.rim.unwind();
  for (let i = 0; i < 200; i++) g.rim.step(1 / 60);
  g._summon(g.stage.dragon);
  const B = g.boss;
  B.serpent.reset(g.rim.pen - 20, 0, 0, 60);
  let crashed = false;
  for (let i = 0; i < 60 * 14 && !crashed; i++) {
    g.d.path.reset(B.serpent.x - 30, B.serpent.z, B.serpent.dir, 60);
    g.d.dashing = dash || i < 20;
    B.chase = 0;
    B.update(1 / 60);
    crashed = g.events.some((e) => e.type === 'crash');
    g.events.length = 0;
  }
  return crashed;
};
test('戦いの舞台の外へ逃げた界の龍は、加速して追いつづけると、端にぶつかります。近くにいるだけでは、ぶつかりません', () => {
  assert.ok(drive(true));
  assert.ok(!drive(false));
});
test('界の龍と龍戦の龍は、突進の途中でも、迫られていなければ端の龍を避けます', () => {
  for (const opt of [{ seed: 3, stage: 1 }, { seed: 3, endless: true }])
    for (const a of [-0.6, 0, 0.6]) {
      const g = new Game(opt);
      g.mortal = false;
      const B = g.melee ? g.melee.add(g.melee._pick(), 0, 0) : (g._summon(g.stage.dragon), g.boss);
      B.serpent.reset(g.rim.r - 60, 0, a, 60);
      g.d.path.reset(g.rim.r - 8, 0, Math.PI / 2, 40);
      for (let i = 0; i < 240; i++) {
        Object.assign(B, { art: 'rush', artT: 1.1, chase: 0 });
        B.update(1 / 60);
      }
      assert.ok(!B.dead && !g.events.some((e) => e.type === 'crash'), `向き${a}`);
    }
});

test('虚空ノ龍と戦う間は、どの姿でも、虚空ノ龍の巨大な体が囲みます', () => {
  for (const [stage, last] of [
    [LAST, true],
    [LAST, 'apex'],
  ]) {
    const g = new Game({ seed: 3, stage, last, form: 'gold' });
    assert.equal(g.rim.coil.length, 1);
    assert.equal(g.rim.name, '虚空ノ龍');
    assert.equal(g.rim.giant, true);
    assert.equal(g.rim.outer.length, 0);
  }
  assert.equal(new Game({ endless: true }).rim.giant, false);
  assert.equal(new Game({ seed: 3, stage: 1 }).rim.giant, false);
});
test('虚空ノ龍が囲むと、端は、無限龍戦のおよそ2倍まで広がり、その先にも、先に物が置いてあります', () => {
  const g = new Game({ seed: 3, stage: LAST, scales: SCALES }),
    wild = g.objs.filter((o) => o.wild);
  assert.ok(wild.length > 1000 && wild.every((o) => g.rim.left(o.x, o.z) < 0 && Math.hypot(o.x, o.z) < VAST));
  assert.equal(g.stock, g.objs.length - wild.length, '端の外の物は、満ち具合に数えません');
  g._awaken();
  let last = g.rim.r;
  for (let t = 0; t < 8 && g.rim.spreading; t += 1 / 60) {
    g.foes.list = [];
    g.choices = null;
    g.step(1 / 60, { dir: Math.PI, dash: false });
    assert.ok(g.rim.r >= last);
    last = g.rim.r;
  }
  assert.equal(g.rim.r, VAST);
  const duel = new Game({ endless: true }).rim.r;
  assert.ok(VAST / duel > 1.8 && VAST / duel < 2.2, `${VAST / duel}倍`);
  assert.equal(g.scales, SCALES);
});
test('夢幻大蛇の場所は、龍に囲まれていない虚無で、外へ出ても傷つきません', () => {
  const g = new Game({ seed: 3, stage: DEEP, truth: true, form: 'gold' });
  assert.ok(g.rim.gone && g.rim.r >= 1e5);
  g.boss.heads = [];
  g.d.path.reset(g.stage.arena * 1.2, 0, 0, 30);
  g.d.inv = 0;
  const left = g.scales;
  for (let i = 0; i < 30; i++) g._edge?.(1 / 60);
  assert.equal(g.scales, left);
});
