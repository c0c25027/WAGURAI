/** 選べる龍・強化・世界のデータを確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, SCALES_AT } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { STAGES, buildLayout } from '../src/sim/stages.js';
import { UPGRADES, EVOLVE, META, KINDS, FORMS, rollChoices, nextLv, computeStats, lookOf } from '../src/sim/upgrades.js';
import { Wardrobe } from '../src/sim/Wardrobe.js';
import { VOID_TITAN } from '../src/sim/Titan.js';
import { VOID_APEX } from '../src/sim/Apex.js';
import { HYDRA } from '../src/sim/Hydra.js';
import { DIFFS } from '../src/sim/difficulty.js';
import { DREAM, MUHEN, TRAITS, needOf, traitOf } from '../src/sim/DragonTraits.js';
import { SIGNS } from '../src/sim/DragonArts.js';
import { SKILLS } from '../src/sim/Skills.js';
import { MELEE } from '../src/sim/stages.js';
import { WARDS, WardMap } from '../src/sim/wards.js';
import { ObjGrid } from '../src/sim/ObjGrid.js';
import { Rng } from '../src/sim/math.js';

/** 色の離れ具合を、赤・緑・青の差で測ります。@param {number} a 色 @param {number} b 色 @returns {number} */
const colorGap = (a, b) => Math.hypot(...[16, 8, 0].map((s) => ((a >> s) & 255) - ((b >> s) & 255)));
test('界の龍は7体とも選べて、力・主の技・継げる技が、すべて違います', () => {
  const D = FORMS.filter((f) => f.dragon);
  assert.deepEqual(
    D.map((f) => f.dragon),
    STAGES.map((s) => s.dragon),
  );
  assert.equal(new Set(FORMS.map((f) => f.id)).size, FORMS.length);
  assert.equal(new Set(FORMS.map((f) => f.trait)).size, FORMS.length);
  assert.equal(new Set(D.map((f) => f.dragon.art)).size, 7);
  for (const f of FORMS) assert.ok(TRAITS[f.trait].name && TRAITS[f.trait].text, f.id);
  for (const { dragon: d } of STAGES) {
    const own = SIGNS[d.id].art;
    // 主の技は、その龍だけが使います
    assert.deepEqual(
      STAGES.filter((s) => s.dragon.arts.includes(own)).map((s) => s.dragon.id),
      [d.id],
    );
  }
});
test('どの色で遊んでいても、敵として出る同じ龍とは、体かひれの色がはっきり違います', () => {
  for (const f of FORMS.filter((q) => q.dragon))
    for (const hue of [0, 1, 2]) {
      const w = new Wardrobe(f, hue),
        own = lookOf(f, hue);
      for (const l of [w.dress(f.dragon).look, w.dress(f.dragon, true).look, lookOf(f, w.pick(f, 2))]) {
        assert.notEqual(l, own, f.id);
        assert.ok(Math.max(colorGap(own.body, l.body), colorGap(own.fin, l.fin)) > 110, `${f.id} ${hue} ${colorGap(own.body, l.body)} ${colorGap(own.fin, l.fin)}`);
      }
    }
});
test('界の龍が着る色は、旅ではいつもの色、龍戦ではアナザーカラーで、自分と重なるときだけ入れ替わります', () => {
  const D = FORMS.filter((f) => f.dragon);
  for (const me of FORMS)
    for (const hue of [0, 1, 2]) {
      const w = new Wardrobe(me, hue);
      for (const f of D) {
        assert.equal(w.dress(f.dragon).look, me === f && hue === 0 ? f.alt : f, `旅 ${f.id}`);
        assert.equal(w.dress(f.dragon, true).look, me === f && hue === 1 ? f : f.alt, `龍戦 ${f.id}`);
        assert.equal(w.dress(f.dragon), w.dress(f.dragon));
      }
    }
});
test('虚空ノ龍は、第1の姿がいつもの色、第2の姿がその覚醒した色、夢幻大蛇の虚空ノ龍の頭が2つ目のアナザーカラーです', () => {
  const f = FORMS.find((q) => q.id === 'd_void'),
    gold = FORMS[0],
    of = (me, hue, def) => new Wardrobe(me, hue).dress(def).look;
  assert.equal(of(gold, 0, VOID_TITAN), f);
  assert.equal(of(gold, 0, HYDRA), f.rare);
  assert.equal(of(f, 0, VOID_TITAN), f.alt);
  assert.equal(of(f, 1, VOID_TITAN), f);
  assert.equal(of(f, 2, HYDRA), f.alt);
  assert.equal(of(f, 0, HYDRA), f.rare);
  for (const [me, hue, l] of [
    [gold, 0, f],
    [f, 0, f.alt],
    [f, 2, f],
  ]) {
    const r = of(me, hue, VOID_APEX);
    assert.equal(r.body, l.body);
    assert.equal(r.fin, l.awake.fin);
    assert.deepEqual(r.glow, l.awake.glow);
  }
  // 覚醒しても、体の色は同じで、ひれと光だけが、はっきり変わります
  for (const l of [f, f.alt, f.rare]) assert.ok(colorGap(l.fin, l.awake.fin) > 150 && !l.awake.body);
});
test('咆哮は、加速の出だしに出て、弾を消し、続けては出ません', () => {
  const g = new Game({ seed: 2 }),
    go = (dash, n) => {
      let c = 0;
      for (let i = 0; i < n; i++) {
        g.choices = null;
        g.step(1 / 60, { dir: null, dash });
        c += g.events.filter((e) => e.type === 'roar').length;
        g.events = [];
      }
      return c;
    };
  g.mortal = false;
  g.d.inv = 99;
  g.shoot(g.d.x + 9, g.d.z, Math.PI / 2, 0.01);
  assert.equal(go(true, 30), 1);
  assert.equal(g.bullets.length, 0);
  assert.ok(g.d.stamina < 0.95 - 0.1);
  // 離してすぐ押し直しても、間があくまでは出ません
  assert.equal(go(false, 5) + go(true, 5) + go(false, 5) + go(true, 5), 0);
  go(false, 200);
  g.d.stamina = 0.2;
  assert.equal(go(true, 1), 0);
  go(false, 200);
  assert.equal(go(true, 1), 1);
});
test('刻止めは、敵・弾・主をマップ全体で止め、囲んだものを、解けた瞬間にまとめて喰います', () => {
  const g = new Game({ seed: 2, form: 'd_void' }),
    d = g.d,
    go = (n, dash = false, dir = null) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        g.choices = null;
        g.step(1 / 60, { dir, dash });
        out.push(...g.events.splice(0));
      }
      return out;
    };
  g.tutorial = 9;
  d.inv = 0;
  g._summon(STAGES[2].dragon);
  g.foes.add('chaser', d.x + 60, d.z);
  g.shoot(d.x + 80, d.z, 0, 9);
  const at = () => [g.foes.list[0].x, g.bullets[0].x, g.boss.x, g.boss.t],
    v = d.speed;
  assert.ok(go(1, true).some((e) => e.type === 'halt'));
  assert.ok(!d.dashing && g.halt);
  const p = at();
  go(20, true);
  assert.deepEqual(at(), p);
  assert.ok(d.speed <= Math.max(v, 25 * g.st.speed * d.g) + 0.01, '加速しません');
  assert.ok(!g.hurt('beam') && g.scales === SCALES_AT + g.hard.scales, '止めている間は無敵です');
  // 止まった敵を囲んでも、解けるまでは消えません
  const e = g.foes.list[0],
    ring = Array.from({ length: 24 }, (_, i) => [e.x + Math.cos(i / 3.82) * 9, e.z + Math.sin(i / 3.82) * 9]).flat();
  g.closeLoop(ring, 0.5);
  assert.ok(g.halt.loops.length === 1 && g.foes.list.includes(e));
  const T = g.halt.dur,
    ev = go(Math.ceil(T * 60));
  assert.ok(ev.some((q) => q.type === 'resume' && q.n === 1) && !g.foes.list.includes(e));
  assert.ok(g.arts.list.some((a) => a.kind === 'null') && !g.halt);
  // どれだけ育てても、止めていられるのは全体の5分の1までです
  assert.ok(g.roarMax >= T * 4 - 1e-6);
  assert.ok(
    !go(30, true)
      .concat(go(2), go(2, true))
      .some((q) => q.type === 'halt'),
  );
});
test('刻止めの間も、ほかの龍の体と世界の端は越えられません', () => {
  const g = new Game({ seed: 2, form: 'd_void' });
  g.tutorial = 9;
  g._summon(STAGES[1].dragon);
  for (let i = 0; i < 90; i++) g.boss.update(1 / 60);
  g.events.length = 0;
  g.halt = { t: 0, dur: 9, loops: [] };
  const B = g.boss,
    i = 40,
    X = B.pts[i * 2],
    Z = B.pts[i * 2 + 1],
    a = Math.atan2(B.pts[i * 2 + 3] - Z, B.pts[i * 2 + 2] - X) + Math.PI / 2;
  g.d.path.reset(X - Math.cos(a) * 14, Z - Math.sin(a) * 14, a, 40);
  let near = 1e9;
  for (let k = 0; k < 120; k++) {
    g._halted(1 / 60, { dir: a, dash: false });
    for (let j = 0; j < B.pts.length; j += 2) near = Math.min(near, Math.hypot(B.pts[j] - g.d.x, B.pts[j + 1] - g.d.z));
  }
  assert.ok(near > 0.75 * B.girth * g.d.g, `${near}`);
  const s = g.scales;
  g.d.path.reset(g.rim.r - 3, 0, 0, 40);
  for (let k = 0; k < 60; k++) g._halted(1 / 60, { dir: 0, dash: false });
  assert.ok(Math.hypot(g.d.x, g.d.z) <= g.rim.r && g.scales === s);
});
test('無限は、どの龍よりも短く小さく始まり、長さは伸びつづけ、体の大きさは3段階だけで変わります', () => {
  const g = new Game({ seed: 2, form: 'd_void' }),
    grow = (m) => {
      g.trait.fed(m);
      for (let i = 0; i < 300; i++) g.trait.step(1 / 60);
      return [g.d.size, g.d.long];
    },
    S = [[g.d.size, g.d.long]];
  // 小回りの円(半径 = 速さ÷曲がる速さ)を、体で囲めるぎりぎりの短さです。これより短いと、輪を閉じられません
  assert.equal(g.form.mod.length, 0.46);
  const { speed, turn } = g.form.mod;
  assert.ok((76 * g.form.mod.length) / ((2 * Math.PI * 25 * speed) / (3.5 * turn)) > 0.95);
  for (const f of FORMS) if (f !== g.form) assert.ok((f.mod.length || 1) > g.form.mod.length * 1.5, f.id);
  assert.ok(Math.abs(g.d.length / 76 - g.form.mod.length) < 0.01, `${g.d.length / 76}`);
  for (const m of [9.5e4, 9.5e5, 9.5e6, 9.5e7]) S.push(grow(m));
  assert.ok(S.every((v, i) => !i || v[1] > S[i - 1][1]));
  assert.ok(S[4][1] > S[3][1] * 1.5, '長さは、どこまでも伸びます');
  // はじめは等しい間隔より少しずつ重く、育つほど、次の段が急に遠くなります
  const need = (n) => needOf(n + 1) - needOf(n);
  assert.ok(need(4) / need(3) < 1.4 && need(12) / need(4) > 30);
  assert.ok(S[4][0] === S[3][0] || Math.abs(S[4][0] - 1.32) < 0.01, '太さは、3段階目で止まります');
  // 大きさは3つだけで、変わったときだけ知らせます
  const seen = new Set(),
    h = new Game({ seed: 2, form: 'd_void' });
  let told = 0;
  for (let i = 0; i < 100; i++) {
    h.events.length = 0;
    h.trait.fed(3170);
    seen.add(h.trait.size);
    told += h.events.filter((e) => e.type === 'grow' && e.say).length;
  }
  assert.deepEqual([...seen], [0.7, 1, 1.32]);
  assert.equal(told, 2);
  // とても長くなっても、道筋と体の点が足ります
  g.d.long = 60;
  g.mortal = false;
  for (let i = 0; i < 1200; i++) {
    g.choices = null;
    g.d.inv = 9;
    g.step(1 / 60, { dir: i / 40, dash: false });
  }
  assert.ok([...g.bodyPts.subarray(0, g.bodyN * 2)].every(Number.isFinite) && g.bodyN > 72);
});
test('刻止めの間は、尾がその場に残り、進んだ分だけ体が伸びつづけ、時が動くともとの長さへ戻ります', () => {
  const g = new Game({ seed: 2, form: 'd_void' }),
    { d } = g,
    /** 尾の先の位置です。 */
    tail = () => {
      const o = new Float32Array(400);
      d.path.sample(200, o);
      return [o[398], o[399]];
    },
    /** 広い8の字を描いて進めます。 */
    run = (n) => {
      for (let i = 0; i < n; i++) {
        g.choices = null;
        g.d.inv = 9;
        g.step(1 / 60, { dir: d.dir + 0.06, dash: false });
      }
    };
  g.tutorial = 9;
  g.mortal = false;
  run(90);
  const L = d.length;
  g.skill.cast();
  const at = tail(),
    len = [];
  for (let k = 0; k < 4; k++) {
    run(27);
    len.push(d.length);
    const q = tail();
    assert.ok(g.halt && Math.hypot(q[0] - at[0], q[1] - at[1]) < 0.6, `尾が動きました ${k}`);
  }
  assert.ok(len.every((v, i) => v > (i ? len[i - 1] : L) + 10) && len[3] > L * 2.3, `${L} ${len}`);
  g.halt.t = g.halt.dur;
  run(150);
  assert.ok(!g.halt && d.length < L * 1.5);
});
test('刻止めの間だけ、覚醒して能力が大きく上がります', () => {
  const g = new Game({ seed: 2, form: 'd_void' }),
    was = { ...g.st },
    run = (n) => {
      for (let i = 0; i < n; i++) {
        g.choices = null;
        g.d.inv = 9;
        g.step(1 / 60, { dir: i / 14, dash: false });
      }
    };
  g.tutorial = 9;
  g.skill.cast();
  assert.ok(Math.abs(g.st.speed / was.speed - 2) < 1e-9 && Math.abs(was.speed - 0.56) < 1e-9 && Math.abs(was.power - 0.61) < 1e-9);
  assert.ok(g.st.turn > was.turn * 1.3 && Math.abs(g.st.power / was.power - 3) < 1e-9 && g.d.st === g.st);
  assert.ok(Math.abs(g.st.length / was.length - 2) < 1e-6);
  run(90);
  assert.ok(g.d.path.length > 76 * was.length * g.d.g * 1.8, '止めている間に、体が伸びます');
  // 強化を選びなおしても、覚醒は重なりません
  const now = { ...g.st };
  g.st = g.d.st = g._stats();
  assert.deepEqual(g.st, now);
  g.halt.t = g.halt.dur;
  run(1);
  assert.ok(!g.halt && !g.roused);
  assert.deepEqual(g.st, computeStats(g.lv, g.meta, g.form));
  // 長く育ったあとは、伸びる割合が小さくなります
  g.d.long = 5;
  g.skill.cast();
  assert.ok(Math.abs(g.st.length / was.length - 1.2) < 1e-6);
  g.loadStage(1);
  assert.ok(!g.halt && !g.roused && g.d.st.speed === was.speed);
});
test('虚空ノ龍の息は、どの龍よりも短く、止めていられる時間は短く、次に止めるまでの間は長くなります', () => {
  const g = new Game({ seed: 2, form: 'd_void' });
  for (const f of FORMS) if (f !== g.form) assert.ok((f.mod.stamina || 1) >= g.form.mod.stamina * 2, f.id);
  assert.ok(FORMS.every((f) => f === g.form || (f.mod.skill || 1) < g.form.mod.skill), '技の冴えだけは、12体でいちばんです');
  g.skill.cast();
  assert.ok(g.halt.dur > 1.75 && g.halt.dur < 1.95, `${g.halt.dur}`);
  assert.ok(g.roarMax > 10.5 && g.roarMax < 12, `${g.roarMax}`);
  // 息と技を大きく育てても、時を止めていられるのは、もとの上限(8秒)の半分までです
  Object.assign(g.st, { stamina: 9, staminaRegen: 9, roar: 9 });
  g.skill.cast();
  assert.ok(g.halt.dur <= 4 && g.roarMax >= g.halt.dur * 4 - 1e-6);
});
test('無限は、どの世界でも生まれたときの長さと大きさで始まり、世界が変わるたびに、もとへ戻ります', () => {
  for (const o of [{}, { stage: 1 }, { stage: 5 }, { stage: 6 }]) {
    const { d, trait } = new Game({ seed: 2, form: 'd_void', ...o });
    assert.deepEqual([trait.n, d.size, d.long], [0, 0.7, 1]);
  }
  const g = new Game({ seed: 2, form: 'd_void', lv: { long: 2 } });
  g.tutorial = 9;
  g.trait.fed(2.5e5);
  for (let i = 0; i < 300; i++) g.trait.step(1 / 60);
  const long = g.d.long;
  assert.ok(long > 2.5 && g.d.size > 1.3);
  g.loadStage(1);
  assert.deepEqual([g.trait.n, g.trait.eaten, g.trait.long, g.trait.size], [0, 0, 1, 0.7]);
  // 着いた瞬間に短くなるのではなく、着いてから、すばやく縮みます
  assert.equal(g.d.long, long);
  for (let i = 0; i < 180; i++) g.trait.step(1 / 60);
  assert.ok(Math.abs(g.d.long - 1) < 0.02 && Math.abs(g.d.size - 0.7) < 0.01);
  assert.equal(g.lv.long, 2, '選んだ力は残ります');
});
test('氷鱗は、体に近づいた敵を凍らせ、凍った敵を囲むと、まわりも凍ります', () => {
  const g = new Game({ seed: 2, form: 'white' });
  g.tutorial = 9;
  g.d.inv = 99;
  const a = g.foes.add('chaser', g.bodyPts[60] + 2.6, g.bodyPts[61]),
    b = g.foes.add('chaser', a.x + 9, a.z);
  a.born = b.born = 1;
  b.x = a.x + 9;
  b.z = a.z;
  g.step(1 / 60, { dir: null, dash: false });
  g.step(1 / 60, { dir: null, dash: false });
  assert.ok(a.ice > 0);
  b.ice = 0;
  g.hitFoe(a, 99, 'loop');
  assert.ok(b.ice > 0);
});
test('熾火は、4連で体じゅうが燃え上がり、触れた物を焼きます', () => {
  const g = new Game({ seed: 2, form: 'd_guren' });
  g.chain = 4;
  g.trait.loop({ n: 4, cx: 0, cz: 0, rad: 5 }, [], true);
  assert.equal(g.trait.heat, 1);
  const n = g.eaten;
  for (let i = 0; i < 300; i++) g.trait.step(1 / 60);
  assert.ok(g.eaten > n);
  for (let i = 0; i < 90; i++) g.trait.step(1 / 60);
  assert.ok(g.trait.heat < 1);
});
test('難しさで、始めの鱗・弾の速さ・主の体力・敵の数が変わります', () => {
  const at = (diff) => {
    const g = new Game({ seed: 3, diff });
    g._summon(STAGES[1].mid);
    g.shoot(0, 0, 0, 10);
    return { s: g.scales, v: g.bullets.at(-1).vx, hp: g.boss.max, n: g.hard.foes, d: g.result().diff };
  };
  const [e, n, h] = Object.keys(DIFFS).map(at);
  assert.ok(e.s > n.s && n.s > h.s && h.s === SCALES_AT);
  for (const k of ['v', 'hp', 'n']) assert.ok(e[k] < n[k] && n[k] < h[k], k);
  assert.deepEqual([e.d, n.d, h.d, at('?').d], ['easy', 'normal', 'hard', 'normal']);
});
test('強化は36種あり、選ぶほど1度に上がる段が増え、最後の世界でも尽きません', () => {
  assert.equal(Object.keys(UPGRADES).length, 36);
  for (const id in UPGRADES) {
    let l = 0,
      n = 0;
    while (l < UPGRADES[id].max) {
      assert.ok(nextLv(id, l) > l);
      l = nextLv(id, l);
      n++;
    }
    // 長躯だけは、虚空ノ龍のほかの龍が際限なく伸びないように、早く極まります
    if (id === 'long') assert.ok(n === 5 && UPGRADES[id].max === 6);
    else assert.ok(n >= 12 && UPGRADES[id].max >= 150, id);
    assert.ok(UPGRADES[id].text(l).length > 5);
  }
  const lv = {},
    rng = new Rng(4);
  for (let i = 0; i < 120; i++) {
    const c = rollChoices(lv, rng);
    assert.equal(c.length, 3, `${i}`);
    lv[c[0].id] = c[0].evo ? 1 : nextLv(c[0].id, lv[c[0].id] || 0);
  }
  assert.ok(Object.keys(lv).filter((k) => UPGRADES[k]).length <= KINDS);
});
test('虚空ノ龍のほかの龍は、力と龍脈を育てきっても、体の長さが始まりの2倍で止まります', () => {
  const lv = Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 999])),
    meta = Object.fromEntries(Object.entries(META).map(([k, m]) => [k, m.max]));
  for (const f of FORMS) {
    const a = computeStats({}, {}, f).length,
      b = computeStats(lv, meta, f).length;
    assert.ok(b > a * 1.9 && b <= a * 2 + 1e-9, `${f.id} ${b / a}`);
    if (f.trait !== 'muhen') assert.equal(new Game({ seed: 1, form: f.id }).d.size, 1);
  }
  assert.ok(MELEE.swell < 0.5, '龍戦では、体がふくらんだまま戻らないため、ふくらみを抑えます');
});
test('すべての力を育てきっても、遊びは壊れません', () => {
  const g = new Game({ seed: 5, stage: 3 }),
    b = new Bot(0.6, 5);
  g.mortal = false;
  for (const k in UPGRADES) g.lv[k] = UPGRADES[k].max;
  for (const k in EVOLVE) g.lv[k] = 1;
  g.meta = Object.fromEntries(Object.entries(META).map(([k, m]) => [k, m.max]));
  g.st = g._stats();
  g.d.st = g.st;
  for (let i = 0; i < 60 * 40 && !g.over; i++) {
    if (g.choices) g.choose(0);
    g.step(1 / 60, b.think(g, 1 / 60));
    g.events.length = 0;
    assert.ok(g.bolts.length <= 140 && g.arts.list.length < 90 && g.foes.list.length < 130, `${g.bolts.length} ${g.arts.list.length}`);
    assert.ok(Number.isFinite(g.d.x + g.d.length));
  }
  assert.ok(g.gauge > 0.1 || g.stageIndex > 3);
});
test('宵町の番人は手加減し、輪廻の旅では手加減しません', () => {
  const shots = (loop) => {
    const g = new Game({ seed: 3, loop });
    g._summon(STAGES[0].mid);
    const B = g.boss;
    g.bullets = [];
    B._run('fan', 1 / 60, 0, 40, 1);
    B.fire = 0;
    B._run('fan', 1 / 60, 0, 40, 1);
    return { n: g.bullets.length, v: Math.hypot(g.bullets[0].vx, g.bullets[0].vz) };
  };
  const a = shots(0),
    b = shots(1);
  assert.ok(a.n < b.n && a.v < b.v * 0.7);
  assert.ok(STAGES.slice(1).every((s) => !s.mid.gentle));
});
test('アナザーカラーと界の龍は、豪華な演出の印を持ち、アナザーカラーは、体・ひれ・光の色がもとと違う', () => {
  for (const f of FORMS) {
    assert.ok(f.alt.grand, f.id);
    assert.equal(!!f.grand, !!f.dragon, f.id);
    for (const k of ['body', 'fin', 'glow']) assert.notDeepEqual(f.alt[k], f[k], `${f.id} ${k}`);
    assert.equal(new Game({ seed: 1, form: f.id, hue: 1 }).look, f.alt);
  }
});
test('スペースの技は12体で違い、どれも発動して、敵か物か自分に効きます', () => {
  assert.equal(new Set(FORMS.map((f) => f.skill)).size, FORMS.length);
  assert.equal(new Set(FORMS.map((f) => SKILLS[f.skill].text)).size, FORMS.length);
  for (const f of FORMS) {
    const g = new Game({ seed: 4, form: f.id });
    g.phase = 'feast';
    g.tutorial = 9;
    for (let i = 0; i < 24; i++) g.foes.add('chaser', g.d.x + Math.cos(i) * (3 + i * 0.6), g.d.z + Math.sin(i) * (3 + i * 0.6));
    const at = g.arts.list.length;
    let cast = 0;
    for (let i = 0; i < 90; i++) {
      g.step(1 / 60, { dir: null, dash: true });
      cast += g.events.filter((e) => e.type === 'roar').length;
      g.events.length = 0;
    }
    assert.ok(cast >= 1, `${f.id} 発動`);
    assert.ok(g.arts.list.length > at || g.halt || g.foes.list.some((e) => e.weak || e.st || e.hp < e.max) || g.foes.list.length < 24, `${f.id} 効き目`);
  }
});
test('12体の能力値は、すべて違い、どの2体も3つ以上の項目で差があります', () => {
  const K = ['length', 'speed', 'turn', 'power', 'hit', 'stamina', 'skill'],
    v = FORMS.map((f) => K.map((k) => f.mod[k] ?? 1));
  for (let i = 0; i < v.length; i++)
    for (let j = 0; j < i; j++) assert.ok(v[i].filter((q, k) => Math.abs(q - v[j][k]) >= 0.05).length >= 3, `${FORMS[i].id} と ${FORMS[j].id}`);
  assert.equal(new Set(FORMS.map((f) => f.type)).size, FORMS.length);
});
test('世界は後ろほど広く、龍戦の世界がいちばん広く、物の種類も世界ごとに違います', () => {
  const A = STAGES.map((s) => s.arena);
  assert.ok(A.every((a, i) => !i || a > A[i - 1]) && MELEE.arena > A.at(-1) * 1.5);
  // 龍戦の世界は、果てを広げたものです。喰い終えたあと、そのまま続きます
  assert.equal(new Set(STAGES.map((s) => s.ground)).size, STAGES.length);
  assert.equal(MELEE.ground, STAGES.at(-1).ground);
  const all = STAGES.flatMap((s) => s.types.map((t) => t.m));
  assert.equal(new Set(all).size, all.length);
  assert.ok(STAGES.every((s) => s.types.length >= 24));
});
test('どの世界にも、テーマの違う地区が5つあり、地区の物は、その地区の中だけに置かれます', () => {
  assert.equal(new Set(WARDS.flat().map((w) => w.name)).size, 35);
  for (const s of STAGES) {
    const l = buildLayout(s, new Rng(9));
    assert.equal(new Set(l.wards.seeds.map((q) => q[2])).size, 5);
    const seen = new Set();
    for (const o of l.objs) {
      const t = s.types[o.ti];
      if (t.ward === undefined) continue;
      seen.add(t.m);
      assert.equal(l.wards.at(o.x, o.z), t.ward);
    }
    for (const t of s.types) if (t.ward !== undefined) assert.ok(seen.has(t.m), `${s.id} ${t.m}`);
  }
  assert.equal(new Set(buildLayout(MELEE, new Rng(9)).wards.seeds.map((q) => q[2])).size, 5);
});
test('物の索引は、全部を調べたときと同じ結果を返します', () => {
  const r = new Rng(12),
    A = 200,
    L = Array.from({ length: 900 }, () => ({ x: r.range(-A, A), z: r.range(-A, A), r: 1, st: r.next() < 0.1 ? 1 : 0 })),
    G = new ObjGrid(L, A);
  for (let i = 0; i < 40; i++) {
    const x = r.range(-A, A),
      z = r.range(-A, A),
      R = r.range(2, 60),
      got = [];
    G.disc(x, z, R, (o) => got.push(o));
    assert.deepEqual(new Set(got), new Set(L.filter((o) => !o.st && (o.x - x) ** 2 + (o.z - z) ** 2 < R * R)));
  }
});
test('虚空ノ龍の「無限」は、裏ボスを倒したあと「夢幻」に変わり、ほかの11体の力を、一定の間隔でくじ引きで使います', () => {
  const form = FORMS.find((f) => f.trait === 'muhen');
  assert.deepEqual([traitOf(form, false), traitOf(form, true), traitOf(FORMS[0], true)], ['muhen', 'mugen', 'kinkan']);
  assert.equal(new Game({ seed: 2, form: 'd_void' }).trait.last, undefined, '倒す前は、使いません');
  const g = new Game({ seed: 2, form: 'd_void', dreamt: true }),
    T = g.trait,
    ev = [];
  g.tutorial = 9;
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      g.choices = null;
      g.d.inv = 9;
      g.step(1 / 60, { dir: i / 30, dash: false });
      ev.push(...g.events.splice(0));
    }
  };
  assert.equal(T.loans.size, 11);
  run(DREAM.every * 60 - 5);
  assert.equal(T.used, 0);
  const seen = new Set();
  for (let i = 0; i < 11; i++) {
    run(DREAM.every * 60 + 1);
    assert.equal(T.used, i + 1);
    seen.add(T.last);
  }
  assert.deepEqual([...seen].sort(), FORMS.filter((f) => f !== form).map((f) => f.trait).sort(), '11回で、すべての力が1度ずつ出ます');
  assert.equal(ev.filter((e) => e.type === 'trait' && e.id === 'mugen').length, 11);
  assert.ok(T.eaten > 0, '育つ力も、そのまま残ります');
  assert.ok(Number.isFinite(g.d.x + g.score));
});
test('「夢幻」が使う力は、体の3段階に合わせて大きくなります', () => {
  assert.equal(DREAM.size.length, MUHEN.size.length);
  const wide = MUHEN.size.map(({ at }) => {
    const g = new Game({ seed: 2, form: 'd_void', dreamt: true });
    g.trait.fit(needOf(at));
    g.trait.use('taiden');
    return g.arts.list.at(-1).r / g.d.g;
  });
  assert.ok(wide[0] < wide[1] && wide[1] < wide[2], wide.join());
  // どの力も、まわりに何もない所でも、止まらずに使えます
  const g = new Game({ seed: 2, form: 'd_void', dreamt: true });
  g.grid.disc = () => {};
  for (const id of g.trait.loans.keys()) g.trait.use(id);
  for (let i = 0; i < 200; i++) g.step(1 / 60, { dir: i / 30, dash: false });
  assert.ok(Number.isFinite(g.d.x));
});
