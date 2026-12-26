/** 無限龍戦を確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, SOULS } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { STAGES, LAST } from '../src/sim/stages.js';
import { BANNED, BOON, EAGER, HOME, LAND, LEN, LORDS, MINNOWS, RIVALS, SCALE, SHAPE, TIDE, WORTH, boostOf, buffOf, edgeOf, riseOf, spanOf, thickOf, tierOf } from '../src/sim/Melee.js';
import { Ago } from '../src/sim/TrueArts.js';
import { FORMS } from '../src/sim/upgrades.js';

test('無限龍戦は、長く続けても壊れません', () => {
  const g = new Game({ seed: 8, endless: true }),
    b = new Bot(0.6, 8);
  let slain = 0;
  g.mortal = false;
  while (g.time < 120) {
    if (g.choices) g.choose(b.pick(g));
    g.step(1 / 60, b.think(g, 1 / 60));
    slain += g.events.filter((e) => e.type === 'slain').length;
    g.events.length = 0;
    assert.ok(g.foes.list.length <= 110 + 14 && g.bullets.length < 1500);
    // それぞれの、いまの上限を超えません
    const M = g.melee;
    if (M.began) assert.ok(M.rivals.length <= M.cap('rival') && M.minnows.length <= M.cap('small') && M.kings.length <= M.cap('lord'));
    assert.ok(Number.isFinite(g.melee.len + g.d.length));
  }
  assert.ok(g.melee.len > LEN.start && g.d.grown > 1);
  assert.ok(slain > 0, 'ほかの龍どうしでも、数が減ります');
});
test('無限龍戦には自分と同じ龍と色は出ず、界の龍は2色目のアナザーカラーで、色が重なるときは1色目のアナザーカラーです', () => {
  for (const f of FORMS)
    for (const hue of [0, 1, 2]) {
      const g = new Game({ seed: 3, form: f.id, hue, endless: true }),
        R = g.melee.roster();
      assert.ok(!R.some((q) => q.form === f && q.hue === hue), f.id);
      // 虚空ノ龍は、龍戦には出ません
      assert.ok(!R.some((q) => q.form.trait === 'muhen'));
      // 界の龍は1色だけで、ふつうはアナザーカラーです。自分か、強化版と重なるときは、いつもの色です
      for (const q of FORMS.filter((w) => w.dragon && w.trait !== 'muhen'))
        assert.deepEqual(
          R.filter((w) => w.form === q).map((w) => w.hue),
          [q === f && hue ? 0 : 1],
          q.id,
        );
      assert.ok(R.length >= 15 && FORMS.filter((q) => q !== f && q.trait !== 'muhen').every((q) => R.some((w) => w.form === q)));
      STAGES.slice(0, LAST + 1).forEach((s, i) => {
        const d = g.melee.lordDef(i),
          me = f.dragon === s.dragon && hue === 2;
        assert.equal(d.hue, me ? 1 : 2);
        assert.ok(d.arts.length > s.dragon.arts.length && d.also.length, s.id);
        assert.notDeepEqual(d.look.body, g.look.body);
      });
    }
});
test('旅の界の龍は、端・影・本体のどれも同じ色で、自分と同じ姿では出ません', () => {
  FORMS.filter((f) => f.dragon).forEach((f, i) => {
    if (i > LAST) return;
    for (const hue of [0, 1, 2]) {
      const g = new Game({ seed: 3, form: f.id, hue, stage: i });
      g._startSight();
      g._summon(g.lord);
      const looks = [g.rim.coil[0].look, g.sight.def.look, g.boss.def.look];
      assert.ok(looks.every((l) => l === (hue ? f : f.alt)), f.id);
      assert.notEqual(looks[0], g.look);
    }
  });
});
test('無限龍戦では、喰われた物が、しばらくすると画面の外で戻ります', () => {
  const g = new Game({ seed: 6, endless: true });
  g.mortal = false;
  const o = g.objs.find((q) => !q.st && Math.hypot(q.x - g.d.x, q.z - g.d.z) > 150);
  o.st = 9;
  g.melee.lost(o);
  // ほかの龍に吸われないように、龍の動きを止めます
  g.melee.open();
  g.melee.add = () => {};
  for (const B of g.melee.list) B.update = () => {};
  for (let i = 0; i < 13 * 60; i++) g.melee.step(1 / 60);
  assert.equal(o.st, 9);
  for (let i = 0; i < 2 * 60; i++) g.melee.step(1 / 60);
  assert.equal(o.st, 0);
});

/** 始まったばかりの龍戦を用意します。@param {number} seed 乱数の種 @param {object} [o] 追加の設定 @returns {Game} */
const opened = (seed, o = {}) => {
  const g = new Game({ seed, endless: true, ...o });
  g.mortal = false;
  g.melee.open();
  g.events.length = 0;
  return g;
};
/** たまっている知らせのうち、その種類だけを取り出します。@param {Game} g ゲーム @param {string} type 種類 @returns {object[]} */
const told = (g, type) => g.events.filter((e) => e.type === type);
/** 龍戦だけを進めます。@param {Game} g ゲーム @param {number} t 秒 */
const pass = (g, t) => {
  for (let i = 0; i < t * 60; i++) g.melee.step(1 / 60);
};

test('無限龍戦は、15匹の龍と中央の2体のボスで始まり、自分は中央から離れた所で、5秒は倒れません', () => {
  const g = opened(5),
    M = g.melee,
    A = g.stage.arena,
    far = (B) => Math.hypot(B.x, B.z) / A;
  assert.deepEqual([M.rivals.length, M.minnows.length, M.kings.length], [RIVALS, MINNOWS, LORDS]);
  assert.ok(M.list.filter((B) => B.def.lord).every((B) => far(B) < 0.25));
  assert.ok(M.rivals.every((B) => far(B) > 0.3 && Math.hypot(B.x - g.d.x, B.z - g.d.z) > 60));
  assert.ok(Math.abs(far(g.d) - HOME) < 0.02 && g.d.inv >= 5);
  // 自分は1兆光年、ほかの龍は1〜100兆光年のどこかから始まります
  assert.equal(M.len, 1);
  const L = M.rivals.map((B) => B.len);
  assert.ok(L.every((v) => v >= 1 && v <= 100) && Math.max(...L) > 30 && Math.min(...L) < 10, `${L}`);
  assert.equal(M.board.length, 16);
});
test('倒れた龍は決まった間隔で戻り、大きさは残った龍の平均に幅を持たせます', () => {
  const g = opened(7),
    M = g.melee;
  // ほかの龍どうしの争いを止めて、数の決まりだけを確かめます
  for (const B of M.list) B.update = () => {};
  const keep = M.rivals.slice(9);
  for (const B of M.list.filter((q) => !keep.includes(q))) B.dead = B.by = keep[0];
  M.len = 400;
  M.step(1 / 60);
  const top = Math.max(400, ...M.rivals.map((B) => B.len)),
    old = new Set(M.list);
  assert.equal(M.list.length, 6);
  pass(g, .2);
  assert.equal(M.list.length, 6);
  M.smallT=.05;
  pass(g, .1);
  assert.equal(M.minnows.length, 2, '小龍は、短い間隔で少しずつ戻ります');
  assert.ok(M.popT>0 && M.popT<.2);
  const swell = M.swell;
  pass(g,M.popT);
  M.step(1 / 60);
  assert.equal(M.rivals.length, RIVALS);
  for (const B of M.rivals.filter((q) => !old.has(q))) assert.ok(B.giant ? B.len > top : B.len > swell * 0.95 && B.len < swell * 105, `${B.len} ${swell}`);
  for (const B of M.minnows) assert.ok(B.len < swell * 3);
  M.lordT = 0;
  M.step(1 / 60);
  assert.equal(M.kings.length, 2);
});
test('時間がたつほど、現れる龍は指数的に長くなり、数が増え、間隔が縮みます', () => {
  const g = opened(7),
    M = g.melee,
    at = (n) => {
      M.t = TIDE.double * n;
      return [M.base, M.cap('rival'), M.cap('small'), M.cap('lord'), -M.gap('rival'), -M.gap('small'), -M.gap('lord')];
    },
    rows = [1, 4, 9].map(at);
  for (let i = 0; i < 7; i++) assert.ok(rows[0][i] <= rows[1][i] && rows[1][i] < rows[2][i] + (i ? 1e-9 : 0) && rows[0][i] < rows[2][i], `${i} ${rows.map((r) => r[i])}`);
  // 倍になる間隔そのものも縮み、後半ほど急に長くなります
  const up = [1, 3, 5, 7, 9].map((n) => at(n + 1)[0] / at(n)[0]);
  assert.ok(up.every((v, i) => v > 2 && (!i || v > up[i - 1] * 1.3)), `${up}`);
  // 数には上限があり、どれだけたっても、重くなりすぎません
  assert.deepEqual(at(99).slice(1, 4), [TIDE.most.rival, TIDE.most.small, TIDE.most.lord]);
});
test('小龍は、技もパッシブスキルも使わず、頭を囲むだけで倒せ、撃破ポイントは1で、龍の数と魂には数えません', () => {
  const g = opened(5),
    M = g.melee,
    [a, b] = M.minnows;
  a.t = 5;
  a.stagger = 0;
  a.tgt = g.d;
  a.rest = 0;
  a.serpent.x = g.d.x + 20;
  a.serpent.z = g.d.z;
  for (let i = 0; i < 300; i++) a.update(1 / 60);
  assert.ok(!a.art && !a.kit.length && !g.arts.list.length);
  a.stagger = 0;
  assert.ok(a.caught((x, z) => Math.hypot(x - a.x, z - a.z) < 1, 'loop') > 0);
  a.hit(1e-3);
  assert.ok(a.dead);
  M.step(1 / 60);
  assert.deepEqual([M.felled, M.minced, M.points, g.slain, told(g, 'felled')[0].small], [0, 1, WORTH.small, 0, true]);
  // ほかの龍も、小龍を喰って伸びます
  const r = M.rivals[0],
    was = r.len;
  b.coiled(r, [0, 0, 1, 0, 0, 1]);
  assert.ok(b.dead && r.len > was && r.points === 1);
  assert.ok(!M.board.some((q) => q.name === '小龍'));
});
test('ほかの龍とボスも、頭のまわりの星を吸いこんで大きくなります', () => {
  const g = opened(5),
    M = g.melee;
  for (const B of [M.rivals[0], M.kings[0]]) {
    const near = g.objs.filter((o) => !o.st && o.tier < 3).slice(0, 4);
    for (const o of near) {
      B.x = o.x;
      B.z = o.z;
      B._sip();
      assert.ok(o.st, '吸われた星は、なくなります');
    }
    const was = B.len;
    B.x = near[0].x;
    B.z = near[0].z;
    for (const o of g.objs) if (o.st) o.st = 0;
    B._sip();
    assert.ok(B.len > was);
    const len = B.len;
    B.x = B.z = 1e6;
    B._sip();
    assert.equal(B.len, len, '星のない所では、伸びません');
  }
});
test('ボスは、体も技の範囲も約3倍で、広い技ほどゆっくり進んで、逃げる時間を残します', () => {
  const g = opened(6),
    M = g.melee,
    B = M.kings[0],
    d = STAGES[B.def.at].dragon;
  assert.ok(Math.abs(B.born.len / d.len / 1.15 - 3) < 0.01 && Math.abs(B.born.girth / d.girth / 1.12 - 3) < 0.01);
  /** その龍が出した攻撃の、広さと予告の長さです。 */
  const made = (who) => {
    g.actor = who;
    g.zones = [];
    g.rings = [];
    g.arts.clear(true);
    g.zone(0, 0, 5 * g.foeG, 1.5);
    g.ringWave(0, 0, 20);
    g.arts.foe('koen', who);
    const a = g.arts.list[0],
      out = [g.zones[0].r, g.zones[0].dur, g.rings[0].max, 1 / a.tempo];
    g.actor = null;
    return out;
  };
  const [small, big] = [made(M.rivals[0]), made(B)].map((q) => q);
  [3, Math.sqrt(3), 3, Math.sqrt(3)].forEach((k, i) => assert.ok(Math.abs(big[i] / small[i] - k) < 1e-9, `${i}`));
});
test('たまに、1位より大きな大物が現れます', () => {
  const g = opened(3),
    M = g.melee;
  let n = 0;
  for (let i = 0; i < 40; i++) {
    M.list = M.list.filter((B) => B.def.lord);
    M._fill();
    n += told(g, 'giant').length;
    for (const e of told(g, 'giant')) assert.ok(e.B.giant && e.len > M.len * 1.09);
    g.events.length = 0;
  }
  // 600匹のうち、4%ほどです
  assert.ok(n > 8 && n < 44, `${n}`);
});
test('倒した龍の撃破ポイントは、とどめを刺した龍がすべて奪い、ポイントが多いほど早く伸びます', () => {
  const g = opened(5),
    M = g.melee,
    [a, b, c] = M.rivals;
  b.points = 400;
  const len = a.len;
  b.maul(0.1, a, true);
  assert.deepEqual([a.kills, a.points], [1, 500]);
  assert.ok(b.dead && a.len > len);
  // 自分がとどめを刺すと、奪った分も入ります。撃破の数は、実際に倒した数だけです
  a.dead = true;
  a.by = undefined;
  M.step(1 / 60);
  assert.deepEqual([M.felled, M.points], [1, 600]);
  assert.equal(told(g, 'slain').length, 1);
  assert.equal(told(g, 'felled')[0].pts, 600);
  assert.ok(!M.list.includes(a) && !M.list.includes(b) && M.list.includes(c));
  assert.deepEqual([0, 200, 600, 3000].map((p) => +buffOf(p).toFixed(2)), [1, 2, 3, 5]);
  const h = opened(5),
    grew = (G) => {
      const was = G.melee.len;
      G.melee.belly = 30;
      G.melee._digest(1);
      return Math.log(G.melee.len / was);
    };
  h.melee.t = g.melee.t;
  assert.ok(Math.abs(grew(g) / grew(h) - buffOf(600)) < 1e-9);
  // ポイントの少ない龍は、深く傷つき、多い龍には、ほとんど傷を負わせられません
  assert.ok(edgeOf(3000, 0) === 4 && edgeOf(0, 3000) === 0.25 && edgeOf(500, 500) === 1);
  const [x, y] = M.rivals.filter((B) => B !== c);
  x.len = x.peak = y.len = y.peak = 1000;
  x.points = 1000;
  y.points = 0;
  x.maul(0.1, y);
  assert.ok(x.dead && x.by===y && y.points>=1000);
});
test('喰うたびに掛け算で伸び、後半ほど急になり、体と太さは上限へなめらかに近づきます', () => {
  assert.ok(riseOf(0, 0) === 1 && riseOf(-5, 0) === 1);
  // 同じ量を喰っても、時間がたつほど、大きく伸びます
  const gain = [0, 60, 120, 240, 480].map((t) => riseOf(400, t));
  assert.ok(gain.every((v, i) => v > 2 && (!i || v > gain[i - 1] * 1.5)), `${gain}`);
  // 体は、どの桁でも前の桁より大きく、急に止まりません。長さが落ち着いたあとも、太さは増え続けます
  const D = Array.from({ length: 30 }, (_, i) => 10 ** i);
  for (const f of [spanOf, thickOf]) assert.ok(D.every((v, i) => !i || f(v) > f(D[i - 1])));
  assert.ok(spanOf(1) === 1 && spanOf(1e30) <= SHAPE.vast && thickOf(1e30) <= SHAPE.fat);
  assert.ok(thickOf(1e20) / thickOf(1e10) > 1.15 && spanOf(1e20) / spanOf(1e10) < 1.05);
  // 1度に喰った量には、上限があります
  const g = opened(4),
    M = g.melee;
  M.eat(1e9);
  for (let i = 0; i < 600; i++) M._digest(1 / 60);
  assert.ok(M.len > 1 && M.len < 2, `${M.len}`);
  // どれだけ長くても、数は壊れず、道筋と体の点が足ります
  for (const B of M.rivals) B.len = 1e270;
  M._grow(1e279);
  M._grow(1e280);
  for (let i = 0; i < 900; i++) {
    g.choices = null;
    g.d.inv = 9;
    M.belly = 30;
    g.step(1 / 60, { dir: i / 60, dash: false });
  }
  assert.ok(M.len <= LEN.most && Number.isFinite(M.swell) && M.list.every((B) => Number.isFinite(B.len + B.x + B.full.len)));
  assert.ok(g.d.length > 76 * 5 && [...g.bodyPts.subarray(0, g.bodyN * 2)].every(Number.isFinite), `${g.d.length}`);
});
test('桁が上がるたびに、世界が1段ずつ縮んで見え、まわりの龍も自分と同じ割合で大きくなります', () => {
  assert.deepEqual([1, 9.9, 10, 1e3, 1e4, 1e5, 1e30].map(tierOf), [0, 0, 1, 3, 3, 4, LAND.at.length]);
  const g = opened(5),
    M = g.melee,
    B = M.rivals[0];
  for (const q of M.list) q.update = () => {};
  B._fit();
  const was = B.full.len / g.d.g;
  M._grow(1e5);
  g.mortal = false;
  const size = g.d.g;
  for (let i = 0; i < 300; i++) {
    g.choices = null;
    g.step(1 / 60, { dir: i / 60, dash: false });
  }
  assert.ok(Math.abs(g.d.g / size - (1 + LAND.step * 4)) < 0.05, `${g.d.g}`);
  assert.equal(told(g, 'widen').length, 1, '1度に何段上がっても、知らせは1度です');
  B._fit();
  assert.ok(Math.abs(B.full.len / g.d.g / was - 1) < 1e-6);
});
test('遠くで閉じた輪は知らせず、自分に届いた輪だけを、当たったものとして知らせます', () => {
  const g = opened(5),
    M = g.melee,
    B = M.rivals[0],
    box = (x, z, r) => [x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r];
  g.enemyLoop(box(g.d.x + 300, g.d.z, 10), B);
  assert.equal(told(g, 'enemyLoop').length, 0);
  g.enemyLoop(box(g.d.x + 50, g.d.z, 10), B);
  assert.ok(told(g, 'enemyLoop').length === 1 && !told(g, 'enemyLoop')[0].hit && Math.abs(told(g, 'enemyLoop')[0].far - 40) < 0.1);
  g.d.inv = 9;
  g.enemyLoop(box(g.d.x, g.d.z, 10), B);
  assert.ok(told(g, 'enemyLoop')[1].hit);
});
test('虚空ノ龍も、体の長さと太さはほかの龍と同じ決まりで変わり、伸びる速さだけが少し上です', () => {
  const g = opened(5, { form: 'd_void' }),
    h = opened(5);
  g.mortal = h.mortal = false;
  for (const G of [g, h]) for (const B of G.melee.list) B.update = () => {};
  /** 2体を同じだけ進めて、体の長さと太さを比べます。 */
  const same = (say) => {
    for (const G of [g, h])
      for (let i = 0; i < 300; i++) {
        G.choices = null;
        G.d.inv = 9;
        // 喰った分では伸びないようにして、同じ長さのまま比べます
        G.melee.belly = 0;
        G.step(1 / 60, { dir: i / 60, dash: false });
      }
    assert.ok(Math.abs(g.d.full / g.d.st.length / (h.d.full / h.d.st.length) - 1) < 0.02 && Math.abs(g.d.size / h.d.size - 1) < 0.02, `${say} ${g.d.full} ${h.d.full} ${g.d.size} ${h.d.size}`);
  };
  assert.ok(Math.abs(g.d.st.length / h.d.st.length - 1 / (h.form.mod.length || 1)) < 1e-9 && g.d.size === h.d.size);
  for (const len of [1, 1e3, 1e8]) {
    g.melee.len = h.melee.len = len;
    same(len);
  }
  // 喰ったときも、龍を倒したときも、伸びは少しだけ大きくなります
  g.melee.belly = h.melee.belly = 0;
  g.melee.eat(500);
  h.melee.eat(500);
  assert.ok(EAGER.pace > 1.1 && EAGER.pace < 1.4 && Math.abs(g.melee.belly / h.melee.belly - EAGER.pace) < 1e-9, '伸びる速さの上限は、少しだけ上です');
  const up = [g, h].map(({ melee: M }) => {
    M.len = M.peak = 100;
    M.points = 0;
    const B = M.rivals[0];
    B.len = 100;
    B.points = 0;
    M._fell(B);
    return M.len - 100;
  });
  assert.ok(Math.abs(up[0] / up[1] - EAGER.pace) < 1e-9, `${up}`);
});
test('虚空ノ龍は、一撃で終わる無限龍戦でも、どの攻撃からも1度だけ生き残り、2度目で倒れます', () => {
  for (const by of ['fang', 'coil', 'bullet', 'rim', 'koen']) {
    const g = opened(5, { form: 'd_void' }),
      { melee: M } = g;
    g.mortal = true;
    M._grow(1e6);
    const len = M.len;
    g.d.inv = 0;
    assert.ok(!g.hurt(by) && !g.over && g.stand.used && g.halt?.stand, by);
    // 時が動き、まわりを消したあとも、長さは減らず、しばらく守られます
    for (let i = 0; i < 60 * 8 && g.halt; i++) {
      g.choices = null;
      g.step(1 / 60, { dir: 0, dash: false });
    }
    assert.ok(!g.halt && !g.over && M.len >= len && g.d.inv > 0, by);
    g.d.inv = 0;
    assert.ok(g.hurt(by) && g.over === 'dead', `${by} 2度目`);
  }
});
test('龍は近い相手を狙い、自分だけが狙われ続けることはなく、ボスは長い龍ほど狙いやすくします', () => {
  const g = opened(9),
    M = g.melee;
  M.t = 100;
  M.list = [...M.rivals.slice(0, 3), ...M.kings];
  for (const B of M.rivals) B.len = 100;
  M.rivals.forEach((B, i) => {
    B.markT = 0;
    B.x = g.d.x + Math.cos(i * 2.0944) * 30;
    B.z = g.d.z + Math.sin(i * 2.0944) * 30;
  });
  for (const B of M.rivals) B._prey();
  // 始まって少したつと2匹まで、そのあと、時間とともに増えます
  assert.equal(M.rivals.filter((B) => B.mark === g.d).length, 2);
  M.t = 400;
  const lord = M.list.find((B) => B.def.lord),
    odds = (len) => {
      M.len = len;
      let n = 0;
      for (let i = 0; i < 400; i++) n += M.preyOf(lord) === g.d;
      return n / 400;
    },
    low = odds(100),
    high = odds(800);
  assert.ok(high > low * 1.8 && high < 0.95, `${low} ${high}`);
  const [a, b] = M.rivals;
  a.mark = b;
  a.markT = 1e9;
  a.serpent.x = b.x + 5;
  a.serpent.z = b.z;
  a.tired = false;
  a.stagger = 0;
  const len = b.len;
  a.update(1 / 60);
  assert.ok(!b.dead && b.len>=len);
});
test('敵の技は、狙った相手へ出しますが、範囲にいれば、自分にもほかの龍にも当たります', () => {
  const g = opened(11),
    M = g.melee,
    [a, b, c] = M.rivals,
    lord = M.list.find((B) => B.def.lord);
  a.tgt = b;
  g.actor = a;
  // 狙う相手の行く手に出ます
  const T = g.arts.ahead(0, b);
  assert.deepEqual([T.x, T.z], [b.x, b.z]);
  for (const B of [a, b, c, lord]) {
    B.t = 5;
    B.x = g.d.x + 2;
    B.z = g.d.z;
  }
  const len = [a, b, c, lord].map((B) => B.len);
  b.len = c.len = len[1] = len[2] = 100;
  let hurt = 0;
  g.hurt = () => hurt++;
  g.arts.clear(true);
  g.arts.add(new Ago(g, false, 1, { x: g.d.x, z: g.d.z, r: 10, warn: 0.1 }));
  g.actor = null;
  for (let i = 0; i < 30; i++) g.arts.update(1 / 60);
  // 出した龍と、ボスは傷つきません。ほかの龍には、同じ技は1度だけ当たります
  assert.equal(hurt, 1);
  assert.deepEqual([a,b,c,lord].map(B=>!!B.dead),[false,true,true,false]);
});
test('ボスは、ほかの龍からは傷を受けず、倒すと60秒だけ、その技と攻撃の速さを借ります', () => {
  const g = opened(6),
    M = g.melee,
    [p, q] = M.list.filter((B) => B.def.lord);
  p.maul(99, M.rivals[0]);
  p.coiled(M.rivals[0], [0, 0, 1, 0, 0, 1]);
  assert.equal(p.hp, p.max);
  p.dead = true;
  M.step(1 / 60);
  assert.deepEqual([M.lords, M.points, M.boon.arts], [1, WORTH.lord, [p.def.art]]);
  assert.ok(g.arts.owned[p.def.art] === 1 && Math.abs(M.quick - 1 / BOON.pace) < 1e-9 && g.scales === 0);
  pass(g, 30);
  M.points = 0;
  q.dead = true;
  M.step(1 / 60);
  assert.deepEqual(M.boon.arts, [...new Set([p.def.art, q.def.art])]);
  assert.ok(M.boon.t > 59 && M.quick === 1 / BOON.pace);
  pass(g, 61);
  assert.ok(!M.boon && M.quick === 1 && !Object.keys(g.arts.owned).length);
  assert.equal(told(g, 'ebb').length, 1);
});
test('自分は、どんな攻撃でも1度当たると終わり、通常の龍も一撃で倒れます', () => {
  for (const by of ['fang', 'coil', 'bullet', 'rim', 'touch', 'koen']) {
    const g = opened(4);
    g.mortal = true;
    g.melee._grow(1e6);
    g.d.inv = 0;
    assert.ok(g.hurt(by) && g.over === 'dead', by);
    assert.ok(g.result().length > 1e6);
  }
  const g = opened(4),
    M = g.melee,
    [a, b, c, e] = M.rivals,
    lord = M.list.find((B) => B.def.lord);
  // 相手も、輪の一部に入っただけなら縮み、丸ごと囲まれると倒れます
  const far = [b.x, b.z],
    box = (r) => (x, z) => Math.hypot(x - far[0], z - far[1]) < r;
  b.t = 5;
  b.stagger = 0;
  assert.ok(b.caught(box(8), 'loop') > 0);
  b.hit(.001);
  assert.ok(b.dead && b.hp===0);
  c.maul(.1,a);e.maul(.1,lord);
  assert.ok(c.dead && c.by===a && e.dead && e.by===lord);
});
test('無限龍戦には鱗がなく、鱗に関わる力は選択肢に出ません', () => {
  const g = new Game({ seed: 2, endless: true, scales: 3, lv: { scale: 2, edge: 2, power: 1 } });
  assert.equal(g.scales, 0);
  assert.equal(g._mend(), false);
  for (let i = 0; i < 300; i++) assert.ok(g._roll().every((c) => !BANNED.has(c.id)));
  g.d.inv = 0;
  assert.ok(g.hurt('bullet') && g.over === 'dead');
  // 虚空ノ龍だけは、1度だけ生き残ります
  const h = new Game({ seed: 2, endless: true, form: 'd_void' });
  h.d.inv = 0;
  assert.ok(!h.hurt('bullet') && h.stand.used && !h.over);
});
test('長さの桁が上がるほど、輪の力・速さ・技の広さが上がり、曲がりは鈍くなり、縮むと元に戻ります', () => {
  const g = opened(5),
    M = g.melee,
    was = { ...g.st };
  for (const B of M.list) B.update = () => {};
  M._grow(999);
  M.step(1 / 60);
  for (const k in SCALE) assert.ok(Math.abs(g.st[k] / was[k] - boostOf(k, 1000)) < 0.02 * Math.abs(SCALE[k]) + 1e-9, `${k} ${g.st[k] / was[k]}`);
  assert.ok(g.st.power > was.power * 1.8 && g.st.turn < was.turn && g.d.st === g.st);
  M.len = 1;
  M.step(1 / 60);
  for (const k in SCALE) assert.ok(Math.abs(g.st[k] - was[k]) < 1e-9, k);
});
test('無限龍戦にも、龍ではない敵が群れで出て、時間がたつほど増えます', () => {
  const g = opened(5),
    M = g.melee;
  for (const B of M.list) B.update = () => {};
  const count = (t) => {
    M.t = t;
    g.foes.list.length = 0;
    let most = 0;
    for (let i = 0; i < 60 * 40; i++) {
      g.foes.spawn(1 / 60);
      most = Math.max(most, g.foes.list.length);
    }
    return most;
  };
  const early = count(0),
    late = count(600);
  assert.ok(early >= 10 && late > early, `${early} ${late}`);
});
test('長さ1位を続けた秒数を数え、結果には長さと撃破の数が入ります', () => {
  const g = opened(5),
    M = g.melee;
  for (const B of M.list) B.update = () => {};
  M._grow(1e4);
  pass(g, 5);
  assert.ok(M.place === 1 && Math.abs(M.held - 5) < 0.1);
  M.rivals[0].len = 1e9;
  M.step(1 / 60);
  assert.ok(M.hold === 0 && M.held > 4.9 && M.place === 2);
  const r = g.result();
  assert.ok(r.length === M.len && r.place === 2 && r.of === 16 && r.held === M.held && r.felled === 0);
});
test('はじめて喰い終えると、旅の結果がその場で決まり、画面を切り替えずに果ての無限龍戦へ続き、いつでも終えられます', () => {
  const g = new Game({ seed: 4, stage: 5, onward: true });
  g.mortal = false;
  g.score = 5000;
  g.time = 700;
  g._bang();
  assert.ok(g.won.clear && g.won.score === 5000 && !g.won.endless);
  const sum = { score: g.won.score, souls: g.won.souls },
    seen = new Set();
  let n = 0;
  while (g.stage.id !== 'melee' && n++ < 60 * 30) {
    g.step(1 / 60, { dir: null, dash: false });
    for (const e of g.events) seen.add(e.type);
    g.events.length = 0;
    assert.equal(g.over, null);
  }
  assert.ok(seen.has('finale') && seen.has('beyond'));
  assert.equal(g.stage.id, 'melee');
  assert.ok(g.endless && g.melee.after && g.phase === 'intro');
  for (let i = 0; i < 60 * 5; i++) g.step(1 / 60, { dir: null, dash: false });
  assert.ok(g.melee.rivals.length > 9 && g.scales === 0);
  g.finish();
  const r = g.result();
  assert.equal(g.over, 'end');
  assert.ok(r.endless && r.after && !r.clear && r.time < 60);
  assert.equal(r.souls, 0);
  // 龍戦で喰った分だけを、旅の分とは別に数えます
  g.melee._fell(g.melee.list[0]);
  assert.equal(g.result().souls, SOULS);
  assert.deepEqual({ score: g.won.score, souls: g.won.souls }, sum);
});
test('2回目からは、喰い終えると、無限龍戦へ続かずに終わります', () => {
  const g = new Game({ seed: 4, stage: 5 });
  g._bang();
  for (let i = 0; i < 60 * 9 && !g.over; i++) g.step(1 / 60, { dir: null, dash: false });
  assert.ok(g.over === 'end' && !g.endless && g.won.clear && g.phaseT > 6.9);
});
test('敵の龍の輪が閉じかけると時がゆるみ、抜けると戻り、間を置かずに続けては起きません', () => {
  const g = new Game({ seed: 3, stage: 1 }),
    d = g.d,
    box = [d.x - 20, d.z - 20, d.x + 20, d.z - 20, d.x + 20, d.z + 20, d.x - 20, d.z + 20],
    B = { threat: { near: 0.1, poly: box } };
  Object.defineProperty(g, 'lords', { get: () => [B] });
  d.inv = 0;
  g._senseRing(1 / 60);
  assert.ok(!g.ringed, '輪がまだ開いている間は、ゆるみません');
  B.threat.near = 0.9;
  g._senseRing(1 / 60);
  assert.ok(g.ringed > 0 && g.slow);
  B.threat = null;
  g._senseRing(1 / 60);
  assert.equal(g.ringed, 0);
  B.threat = { near: 0.9, poly: box };
  g._senseRing(1 / 60);
  assert.equal(g.ringed, 0);
  for (let i = 0; i < 60 * 5; i++) g._senseRing(1 / 60);
  assert.ok(told(g, 'peril').length >= 2);
});

test('争う龍の長さと速さは、選べる龍の能力値と同じ割合で変わり、技も、その龍の技と同じ種類です', () => {
  const g = new Game({ seed: 2, endless: true }),
    M = g.melee,
    seen = new Map();
  for (let i = 0; i < 60 && seen.size < FORMS.length - 1; i++) {
    const d = M._pick();
    seen.set(d.form, d);
  }
  const base = seen.get('gold');
  for (const f of FORMS.filter((q) => q.trait !== 'muhen')) {
    const d = seen.get(f.id);
    assert.ok(Math.abs(d.len / base.len - (f.mod.length ?? 1)) < 1e-9, f.id);
    assert.ok(Math.abs(d.speed / base.speed - (f.mod.speed ?? 1)) < 1e-9, f.id);
  }
  for (const [id, kind] of [['jade', 'kaze'], ['white', 'kori'], ['crimson', 'ago'], ['void', 'kage']]) {
    const B = M.add(seen.get(id), g.d.x + 40, g.d.z);
    g.arts.clear(true);
    B.artT = B.fire = B.n = 0;
    B[`_${B.moves[0]}`](0, 1, 1 / 60);
    const own = g.arts.list.filter((a) => a.kind === kind);
    assert.ok(own.length, id);
    // 自分の頭のある所は、出た瞬間には危なくありません
    assert.ok(own.every((a) => a.rgb === B.def.look.glow && !a.danger(g.d.x, g.d.z, 0, 1)), id);
    for (let i = 0; i < 60 * 8; i++) g.arts.update(1 / 60);
    assert.ok(!g.arts.list.some((a) => a.kind === kind), id);
  }
  // 幻龍が2体いても、影の国は重なりません。逃げこめる輪が食い違うと、避けられないためです
  const two = [M.add(seen.get('void'), 40, 0), M.add(seen.get('void'), -40, 0)];
  g.arts.clear(true);
  for (const B of two) {
    B.artT = B.fire = B.n = 0;
    B._shade();
  }
  assert.equal(g.arts.list.filter((a) => a.kind === 'kage').length, 1);
  // 紅蓮ノ龍は、燃える体の跡に火柱を上げます
  const G = M.add(seen.get('d_guren'), 40, 0);
  g.arts.clear(true);
  G.artT = G.fire = G.n = 0;
  G._ember();
  assert.ok(g.arts.list.some((a) => a.kind === 'koen'));
});

