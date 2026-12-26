/** 旅の最後の戦い(虚空ノ龍の、立体の第1の姿と、外壁をほどいて平面で戦う第2の姿)のテストです。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/Game.js';
import { CALM, FIELD, VoidApex } from '../src/sim/Apex.js';
import { Feed } from '../src/sim/Feed.js';
import { fmtLen } from '../src/ui/format.js';
import { Rift } from '../src/sim/DragonArts.js';
import { Spinner } from '../src/sim/Spinner.js';
import { BODY } from '../src/sim/Pillar.js';
import { VoidTitan } from '../src/sim/Titan.js';
import { VAST } from '../src/sim/Rim.js';
import { LAST, STAGES } from '../src/sim/stages.js';
import { movesOf, present, THREATS } from '../src/sim/threats.js';
import { inPoly } from '../src/sim/math.js';

/** 力を選ばずに、決めた数だけ進めます。@param {Game} g ゲーム @param {number} n 回数 @returns {string[]} 起きた出来事の種類 */
const go = (g, n) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    g.choices = null;
    g.d.inv = 9;
    g.step(1 / 60, { dir: i / 30, dash: false });
    out.push(...g.events.splice(0).map((e) => e.type));
  }
  return out;
};
/** 銀漢で、常闇ノ龍を倒したところから始めます。@returns {Game} */
const awaken = () => {
  const g = new Game({ seed: 5, stage: LAST, form: 'gold' });
  g.tutorial = 9;
  g.midDone = true;
  g._summonDragon();
  g.boss.dead = true;
  return g;
};

/** 柱のまわりの、正多角形の輪です。@param {{x:number,z:number}} c 中心 @param {number} r 半径 @returns {number[]} 点の並び */
const loopAt = (c, r) => Array.from({ length: 48 }, (_, i) => [c.x + Math.cos((i / 48) * 6.2832) * r, c.z + Math.sin((i / 48) * 6.2832) * r]).flat();
/** 円の内側かを調べる関数を作ります。@param {{x:number,z:number}} c 中心 @param {number} r 半径 @returns {(x:number,z:number)=>boolean} */
const within = (c, r) => (x, z) => Math.hypot(x - c.x, z - c.z) < r;
/** 柱が立つところまで進めた、第1の姿との戦いです。@returns {Game} */
const pierced = () => {
  const g = awaken();
  go(g, 330);
  for (let i = 0; i < 900 && !g.boss.cols.length; i++) go(g, 1);
  assert.ok(g.boss.cols.length);
  return g;
};

test('常闇ノ龍を倒すと、昇らずに、囲めないほど太い虚空ノ龍が現れます', () => {
  const g = awaken();
  assert.ok(go(g, 1).includes('awaken'));
  assert.ok(g.phase === 'omen' && g.reached === 6 && g.result().stage === 6 && !g.rim.gone && g.rim.giant);
  go(g, 290);
  const B = g.boss;
  assert.ok(B instanceof VoidTitan && !B.nodes && !B.serpent);
  assert.ok(B.r > 85 * g.d.g && B.fit < 0.3, '始まりは、体がまるで届きません');
  assert.equal(g.rim.r, VAST);
});
test('虚空ノ龍の体当たりは、必ず先に予告し、貫いた跡に欠片が散ります', () => {
  const g = awaken();
  go(g, 300);
  const B = g.boss;
  let seen = [],
    n = 0;
  for (let i = 0; i < 60 * 40; i++) {
    g.choices = null;
    g.d.inv = 9;
    const told = B.strikes.map((q) => ({ ...q }));
    g.step(1 / 60, { dir: i / 30, dash: false });
    for (const e of g.events.splice(0)) {
      if (e.type !== 'pierce') continue;
      n++;
      // 貫く場所は、少なくとも1秒は動かずに見えています
      const from = seen.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 1e-6);
      assert.ok(from && g.time - from.at > 0.95, `${B.act} ${from ? g.time - from.at : 'なし'}`);
      assert.ok(Math.hypot(e.x, e.z) < g.rim.pen - e.r, '端に重なりません');
    }
    for (const q of told) if (!seen.some((o) => o.x === q.x && o.z === q.z)) seen.push({ ...q, at: g.time });
  }
  assert.ok(n > 8 && B.shards.length + B.feed.got > 20, `${n} ${B.shards.length} ${B.feed.got}`);
});
test('第1の姿は、欠片を集めるほど細くなり、自分は段ごとに一気に大きく太くなって、全長の表示も伸びます', () => {
  const g = pierced(),
    B = g.boss,
    wide = B.r,
    fit = B.fit,
    long = g.realLength;
  // 1つの段の途中では少しだけ、段が上がると大きく育ちます
  B.feed.add(1);
  const a = B.feed.grown;
  B.feed.add(Math.ceil(B.feed.need / B.feed.steps));
  assert.ok(B.feed.level === 1 && B.feed.grown - a > 0.06);
  assert.ok(g.events.splice(0).some((e) => e.type === 'swell' && e.n === 1));
  B.feed.add(B.feed.need);
  go(g, 240);
  assert.ok(g.gMul > 3 && B.r < wide * 0.4 && B.fit >= 1 && B.fit > fit * 3, `${B.r} ${B.fit}`);
  assert.ok(g.d.bulk > 1.45, '見た目の太さも増えます');
  assert.ok(g.realLength > long * 100, '全長の表示も伸びます');
  assert.ok(g.dwarf < 0.6 && g.rim.slim < 0.9, 'まわりの物と、外壁の龍も小さくなります');
});
test('第1の姿は体力制で、輪がかかるほど減り、柱を1周囲むと大きく減り、技だけでは倒れません', () => {
  const g = pierced(),
    B = g.boss,
    c = B.cols[0],
    lost = (fn) => {
      const was = B.hp;
      fn();
      return was - B.hp;
    },
    R = B.r,
    edge = { x: c.x + R, z: c.z },
    art = lost(() => B.caught(within(edge, R * 0.6), 'echo', loopAt(edge, R * 0.6))),
    part = lost(() => B.caught(within(edge, R * 0.6), 'loop', loopAt(edge, R * 0.6))),
    whole = lost(() => B.caught(within(c, R * 1.2), 'loop', loopAt(c, R * 1.2)));
  assert.ok(art > 0 && part > art * 2 && whole > part * 2, `${art} ${part} ${whole}`);
  assert.ok(!B.dead && whole < B.max * 0.1, '1度囲んだだけでは倒れません');
  // 小さな輪でも、体の縁にかかれば、必ず手ごたえがあります
  for (let i = 0; i < 8; i++) {
    const q = { x: c.x + Math.cos(i * 0.785) * R, z: c.z + Math.sin(i * 0.785) * R };
    assert.ok(lost(() => B.caught(within(q, 6 * g.d.g), 'loop', loopAt(q, 6 * g.d.g))) > 0, `${i}`);
  }
  for (let i = 0; i < 500; i++) B.wound(1);
  assert.ok(!B.dead && B.hp > 0 && B.slim > 0.7, '技だけでは倒れません');
  B.hit(1e9);
  assert.ok(!B.dead);
  for (let i = 0; i < 20 && !B.dead; i++) B.caught(within(c, R * 1.2), 'loop', loopAt(c, R * 1.2));
  assert.ok(B.dead, '自分の体の輪で、とどめを刺します');
});
test('第1の姿を倒すと、昇る演出も世界の切り替えもなしに、外壁がほどけ、倍ほど広い黒い虚無の舞台で、第2の姿が続きます', () => {
  const g = pierced(),
    { stage, objs } = g;
  g.boss.dead = true;
  const ev = go(g, 1);
  assert.ok(ev.includes('shed') && !['ascend', 'stage', 'boss', 'awaken', 'devoured'].some((k) => ev.includes(k)), ev.join());
  assert.ok(g.phase === 'boss' && g.stage === stage && g.objs === objs && g.boss instanceof VoidApex);
  assert.ok(g.rim.gone && g.boss.hub.r === FIELD.r);
  assert.ok(Math.abs(g.d.g - FIELD.g) < 0.1, '自分の龍も、決まった大きさにそろいます');
  assert.ok(objs.every((o) => o.st || Math.hypot(o.x, o.z) < FIELD.r));
  // 外側は黒い虚無です。触れても傷つかず、手前で止まります
  let hurt = 0;
  g.hurt = () => hurt++;
  g.boss.ghost = 1e9;
  g.d.path.x = FIELD.r + 50;
  g.d.path.z = 0;
  g.step(1 / 60, { dir: 0, dash: true });
  assert.ok(Math.hypot(g.d.x, g.d.z) < FIELD.r && hurt === 0);
});
test('第1の姿の体と外壁とで囲まれると傷つきますが、その前に予告があり、抜け道が残ります', () => {
  const g = pierced(),
    B = g.boss;
  let near = 0,
    shut = null;
  g.snap = (poly, by) => (shut = { poly, by, near });
  for (let i = 0; i < 60 * 90 && !shut; i++) {
    go(g, 1);
    if (B.threat) near = Math.max(near, B.threat.near);
  }
  assert.ok(shut && shut.by === B && shut.near > 0.5, `${near}`);
  assert.ok(shut.poly.length >= 8 && shut.poly.every(Number.isFinite));
  // 閉じた範囲の中にいるときだけ、傷つきます
  delete g.snap;
  const why = [];
  g.hurt = (k) => why.push(k);
  const { x, z } = g.d;
  g.snap(loopAt({ x, z }, 30), B);
  g.snap(loopAt({ x: x + 200, z }, 30), B);
  assert.deepEqual(why, ['bind']);
});
test('第1の姿と自分の太さの比は、10段でなめらかに縮み、ふつうの龍戦と同じ比まで近づきます', () => {
  for (const form of ['gold', 'jade', 'd_void', 'd_uminari']) {
    const g = new Game({ seed: 5, stage: LAST, last: true, form }),
      mine = () => BODY * g.d.bulk * g.d.size * g.d.g,
      ratio = [];
    g.mortal = false;
    g.tutorial = 9;
    for (let i = 0; i < 600 && !g.boss; i++) go(g, 1);
    const B = g.boss;
    // 泳ぐうちに輪がかかって細くなる分と、欠片を拾う分を除いて、育ちだけを見ます
    B._lose = B.feed.add = B.feed.graze = () => {};
    assert.equal(B.feed.steps, 10);
    for (let l = 0; l <= 10; l++) {
      B.feed.got = Math.ceil((B.feed.need * l) / 10);
      B.feed.apply();
      g.d.inv = 99;
      go(g, 150);
      ratio.push(B.r / mine());
    }
    const step = ratio.slice(1).map((v, i) => v / ratio[i]);
    assert.ok(Math.min(...step) > 0.55 && Math.max(...step) < 0.85, `${form} ${step.map((v) => v.toFixed(2))}`);
    const goal = 1.68 / g.d.size;
    assert.ok(Math.abs(ratio[10] / goal - 1) < 0.1, `${form} ${ratio[10]} ${goal}`);
  }
});
test('欠片のほかに、まわりの星を喰っても育ちますが、一度に喰いすぎても、1秒に1つずつしか数えません', () => {
  const g = new Game({ seed: 3 }),
    F = new Feed(g, { need: 100, steps: 10, grow: 2, bulk: [1, 2], saga: [0, 1] });
  for (let i = 0; i < 400; i++) F.graze();
  assert.equal(F.got, 0);
  for (let i = 0; i < 300; i++) F.step(1 / 60);
  assert.ok(F.got >= 4 && F.got <= 6, `${F.got}`);
  // ためておける数にも、上限があります
  for (let i = 0; i < 60 * 60; i++) F.step(1 / 60);
  assert.ok(F.got <= 14, `${F.got}`);
});
/** 第2の姿と戦うところから始めます。@returns {Game} */
const apex = () => {
  const g = new Game({ seed: 5, stage: LAST, last: 'apex', form: 'gold' });
  g.tutorial = 9;
  go(g, CALM * 60 + 10);
  assert.ok(g.boss instanceof VoidApex);
  return g;
};
test('第2の姿は、6体の界の龍の技を順に使い、時を止めて移る技も使います', () => {
  const g = apex(),
    B = g.boss,
    ev = [],
    acts = new Set([B.act?.id]);
  // 傷は、6分の1ずつ進むように、こちらで決めます
  B.wound = B.hit = () => {};
  for (let i = 0; i <= 6; i++) {
    ev.push(...go(g, 700));
    acts.add(B.act?.id);
    B.hp = B.max * Math.max(0.03, 1 - (i + 1) / 6);
  }
  acts.delete(undefined);
  assert.ok(acts.size === 7, [...acts].join());
  assert.ok(ev.includes('leapt') && ev.filter((k) => k === 'act').length >= 6, [...new Set(ev)].join());
  assert.ok(Number.isFinite(g.d.x + B.x + B.hub.r));
});
test('第2の姿は、舞台を埋めるほどの大きさで始まり、傷で縮み、尾まで見えたあとは、残りの体力によらず、全身を囲むと倒れます', () => {
  const g = apex(),
    B = g.boss,
    all = () => true,
    wide = B.girth,
    len = B.serpent.length,
    normal = STAGES.slice(0, 6).reduce((n, q) => n + q.dragon.len / 6, 0);
  assert.ok(B.full.len / g.d.g / normal > 1.8 && B.root < 0.85 && B.seen < 62, '尾は、地の底にもぐっていて見えません');
  // どれだけ強い輪でも、1度に減るのは決まった割合までです
  B.stagger = 0;
  B.caught(all, 'loop');
  B.hit(1e9);
  assert.ok(!B.dead && !B.ripe && B.along < 0.13, `${B.along}`);
  for (let i = 0; i < 40 && !B.ripe; i++) {
    B.stagger = 0;
    B.hit(1e9);
  }
  assert.ok(B.ripe && !B.dead && B.hp > 0, '縮みきっても、囲むまでは倒れません');
  B.stagger = 0;
  B.caught(all, 'loop');
  assert.ok(!B.wrapped, '尾が抜けるまでは、決着しません');
  // 泳いでいるうちに、たまたま囲んで終わらないようにします
  B.caught = () => 0;
  go(g, 300);
  delete B.caught;
  assert.ok(B.root === 1 && B.reach === 1, '尾が抜けて、全身が見えます');
  assert.ok(B.girth < wide * 0.75 && B.serpent.length < len * 0.75, `${B.girth} ${wide}`);
  const tail = [B.pts.at(-2), B.pts.at(-1)];
  B.stagger = 0;
  B.caught((x, z) => x !== tail[0] || z !== tail[1], 'loop');
  assert.ok(!B.wrapped, '尾の先だけでも輪の外なら、倒れません');
  B.stagger = 0;
  B.caught(all, 'echo');
  assert.ok(!B.wrapped, '技の輪では決着しません');
  B.stagger = 0;
  assert.equal(B.caught(all, 'loop'), 1);
  B.hit(1);
  // 倒した瞬間に星が集まり、宇宙を超えてから、終わりの演出へ進みます
  const small = g.d.g,
    ev = go(g, 1);
  assert.ok(ev.includes('gather') && g.phase === 'gather' && !g.won && g.objs.every((o) => o.st));
  assert.equal(g.hurt('mu'), false);
  ev.push(...go(g, 60 * 4));
  assert.ok(ev.indexOf('surpass') > 0 && ev.indexOf('bigbang') > ev.indexOf('surpass') && g.phase === 'bigbang' && g.won.clear);
  assert.ok(g.d.g > small * 2.1, `${small} から ${g.d.g} へ育ちます`);
  assert.deepEqual(fmtLen(g.won.length), ['930', '億光年'], '育ちきる前に倒しても、宇宙を喰い終えた全長は同じです');
  assert.ok(g.dome && g.field === g.dome && !g.arts.list.length, '敵の技は残りません');
});
test('育つほど、すべての能力が上がり、相手は縮み、技の範囲も狭くなります', () => {
  const g = apex(),
    B = g.boss,
    d = g.d,
    f = B.feed,
    keys = ['power', 'speed', 'turn', 'stamina', 'staminaRegen', 'artPow', 'roar'],
    see = () => ({ g: d.g, bulk: d.bulkTo, st: { ...g.st }, len: B.serpent.length / d.g, girth: B.girth, art: (g.actor = B) && g.foeG / d.g, real: g.realLength });
  g.hurt = B.caught = () => 0;
  let was = see();
  g.actor = null;
  for (const k of [0.3, 0.6, 0.8]) {
    f.got = f.need * k;
    f.apply();
    B.hp = B.max;
    go(g, 240);
    const now = see();
    g.actor = null;
    assert.ok(now.g > was.g && now.bulk > was.bulk && now.real > was.real, `${k}: 大きさ`);
    for (const q of keys) assert.ok(now.st[q] > was.st[q], `${k}: ${q}`);
    assert.ok(now.st.artPace < was.st.artPace);
    assert.ok(now.len < was.len && now.girth < was.girth && now.art < was.art, `${k}: 相手`);
    was = now;
  }
  assert.ok(!B.bare && !B.ripe, '800億光年までは、尾を見せません');
  // 800億光年を超えると、体力が残っていても、尾が抜けて全身が見えます
  f.got = f.need * 0.88;
  f.apply();
  B.hp = B.max;
  const ev = go(g, 60 * 4);
  assert.ok(g.realLength > 8e10 * 9.46e15 && ev.includes('bared') && B.root === 1 && !B.tame);
  assert.ok(d.full > B.serpent.length * 2.4, `${d.full} ${B.serpent.length}`);
  // 900億光年で、すべての能力が最大になります。そのあとは、全長だけが920億光年まで伸びます
  f.got = f.need * f.peak.k;
  f.apply();
  const max = { ...g.st },
    size = [g.gMul, d.bulkTo];
  assert.deepEqual(fmtLen(g.realLength), ['900', '億光年']);
  assert.ok(max.power > was.st.power && f.level === f.steps && !B.tame);
  f.got = f.need * 3;
  f.apply();
  assert.deepEqual(fmtLen(g.realLength), ['920', '億光年'], '倒すまで、920億光年を超えません');
  assert.deepEqual([{ ...g.st }, [g.gMul, d.bulkTo]], [max, size]);
});
test('920億光年に届くと、残りの体力によらず無力になり、何を受けても傷つかず、全身を囲むと一撃で倒れます', () => {
  const g = apex(),
    B = g.boss;
  g.mortal = true;
  B.caught = () => 0;
  B.feed.add(B.feed.need);
  assert.deepEqual(fmtLen(g.realLength), ['920', '億光年']);
  const ev = go(g, 60 * 20);
  delete B.caught;
  assert.ok(B.tame && B.ripe && ev.includes('ripe') && !ev.includes('freeze'), '時を止める技は、もう使いません');
  assert.ok(!g.arts.list.some((a) => a.kind === 'tsui') && B.scope < 0.3 && !B.threat);
  const n = g.scales;
  g.d.inv = 0;
  for (const by of ['tsui', 'mu', 'fang', 'coil', 'bullet']) assert.equal(g.hurt(by), false);
  assert.ok(g.scales === n && !g.over && g.d.inv === 0);
  B.stagger = 0;
  assert.equal(B.caught(() => true, 'loop'), 1);
  B.hit(1);
  assert.ok(B.dead);
  // 倒した瞬間に930億光年に届き、宇宙を超えます
  const size = g.d.g,
    at = [g.d.x, g.d.z];
  g.d.path.x += FIELD.r * 0.6;
  go(g, 1);
  assert.ok(Math.hypot(g.d.x - at[0] - FIELD.r * 0.6, g.d.z - at[1]) < 3 * size, '舞台の端で倒しても、体は飛びません');
  const end = go(g, 75);
  assert.ok(end.includes('surpass') && g.d.g > size * 1.1);
  assert.deepEqual(fmtLen(g.realLength), ['930', '億光年']);
  assert.ok(go(g, 60 * 2).includes('bigbang'));
});
test('第2の姿は、縁の近くで追いつめられても、中へ戻ってから丸まります', () => {
  const g = apex(),
    B = g.boss,
    p = B.serpent;
  g.hurt = B.caught = () => 0;
  p.transform(p.x - FIELD.r * 0.86, p.z, 1);
  B._lose(1e9);
  // 自分の龍は、遠くで泳がせておきます
  go(g, 60 * 14);
  assert.ok(B.ripe && B.home && Math.hypot(p.x, p.z) < FIELD.r * 0.8, `${Math.hypot(p.x, p.z)}`);
  let wide = 0;
  for (let i = 0; i < B.pts.length; i += 2) wide = Math.max(wide, Math.hypot(B.pts[i] - p.x, B.pts[i + 1] - p.z));
  assert.ok(wide < p.length * 0.45, `体を丸めています ${wide} ${p.length}`);
});
test('虚空ノ龍の、第1の姿と第2の姿の攻撃には、すべて説明があります', () => {
  const g = pierced();
  for (const G of [g, apex()]) {
    const l = movesOf(G.boss.def);
    assert.ok(l.includes('shard') && l.every((k) => THREATS[k]), l.join());
    for (const p of present(G)) assert.ok(THREATS[p.key] && Number.isFinite(p.x + p.z), p.key);
  }
  assert.ok(movesOf(apex().boss.def).includes('saki') && movesOf(STAGES[6].dragon).includes('saki'));
});
/** 頭が円を描く動きを、見張りに渡します。@param {Spinner} S 見張り @param {number} turns 回る数 @param {(t:number)=>number} [way] 向きの変え方 */
const swim = (S, turns, way = (a) => a) => {
  for (let i = 0; i < turns * 120; i++) {
    const a = (i / 120) * 6.2832;
    S.step({ x: 100 + Math.sin(a) * 15, z: 50 - Math.cos(a) * 15, dir: way(a) }, 1 / 60);
  }
};
test('空裂きは、体で輪を描いて1周したときだけ、描いた輪の中心から広がります', () => {
  const g = apex(),
    B = g.boss,
    S = new Spinner(g, B);
  g.arts.clear(true);
  S.wait = 0;
  swim(S, 3, (a) => Math.sin(a * 2));
  assert.ok(!g.arts.list.length, '左右に蛇行しただけでは出ません');
  S.reset();
  S.wait = 0;
  swim(S, 1.25);
  const a = g.arts.list[0];
  assert.ok(g.arts.list.length === 1 && a instanceof Rift && !a.own);
  assert.ok(Math.hypot(a.x - 100, a.z - 50) < 5, `${a.x} ${a.z}`);
  swim(S, 2);
  assert.equal(g.arts.list.length, 1, '続けては出ません');
});
test('空裂きの形は、丸でなく大きくうねり、広がりきった瞬間にだけ、内側を切り離します', () => {
  const g = apex();
  g.arts.clear(true);
  g.arts.foe('saki', g.boss, { x: g.d.x, z: g.d.z, r: 15 * g.d.g });
  const a = g.arts.list[0],
    R = a.poly.filter((_, i) => i % 2 === 0).map((x, i) => Math.hypot(x - a.x, a.poly[i * 2 + 1] - a.z));
  assert.ok(Math.max(...R) / Math.min(...R) > 1.3, '丸くありません');
  assert.ok(inPoly(a.x, a.z, a.poly) && a.warn > 1.2);
  let hurt = 0;
  g.hurt = () => hurt++;
  a.x = g.d.x;
  while (a.t < a.warn - 0.05) a.update(1 / 60);
  assert.equal(hurt, 0, '広がりきるまでは、当たりません');
  for (let i = 0; i < 5 && !a.done; i++) a.update(1 / 60);
  assert.ok(a.done && hurt === 1);
});
test('空裂きを継ぐと、囲んだときに出ます。選んだ虚空ノ龍は、回っただけで出せます', () => {
  const g = new Game({ seed: 7, form: 'gold' });
  g.phase = 'feast';
  g.arts.learn('saki');
  for (let i = 0; i < 600; i++) g.arts.update(1 / 60);
  assert.ok(!g.arts.list.length, '時間では出ません');
  g.arts.looped({ cx: 3, cz: 4, rad: 12 });
  assert.ok(g.arts.list[0].own && g.arts.list[0].x === 3);
  g.arts.looped({ cx: 3, cz: 4, rad: 12 });
  assert.equal(g.arts.list.length, 1, '続けては出ません');
  const v = new Game({ seed: 7, form: 'd_void' });
  v.arts.clear(true);
  v.trait.spinner.wait = 0;
  swim(v.trait.spinner, 1.25);
  assert.ok(v.arts.list.some((a) => a instanceof Rift && a.own));
});
test('体が太くなるほど、自分の技は広く強くなり、第2の姿は、傷の分だけ体が縮みます', () => {
  const g = new Game({ seed: 4 }),
    d = g.d,
    make = () => new Rift(g, true, 1, { x: 0, z: 0, r: 9 });
  const [thin, foe] = [make(), new Rift(g, false, 1, { x: 0, z: 0, r: 9 })];
  d.bulk = 2.25;
  const thick = make();
  assert.ok(Math.abs(thick.g / thin.g - 1.5) < 1e-9 && Math.abs(thick.power(1) / thin.power(1) - 2.25) < 1e-9);
  assert.equal(new Rift(g, false, 1, { x: 0, z: 0, r: 9 }).g, foe.g, '敵の技は変わりません');
  // 傷で短く、細くなりますが、倒れはしません
  const [h, c] = [apex(), apex()];
  for (let i = 0; i < 8; i++) h.boss.hit(1e6);
  for (const G of [h, c]) for (let i = 0; i < 240; i++) G.boss._wither(1 / 60);
  assert.ok(!h.boss.dead && h.boss.girth < c.boss.girth * 0.9);
  assert.ok(h.boss.serpent.length - h.boss.trail < (c.boss.serpent.length - c.boss.trail) * 0.85);
});
