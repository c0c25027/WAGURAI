/** 裏ボス(夢幻大蛇)のテストです。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { Hydra, LIVES, SPAN } from '../src/sim/Hydra.js';
import { DRAGON_ARTS } from '../src/sim/DragonArts.js';
import { ACTS, Ago, Kage, Kaze, Kori } from '../src/sim/TrueArts.js';
import { FORMS } from '../src/sim/upgrades.js';
import { ABYSS, DEEP, LAST } from '../src/sim/stages.js';
import { present, THREATS } from '../src/sim/threats.js';

/** 題名から挑むときと同じくらいに育った力です。 */
const LV = { long: 6, power: 13, horn: 13, tail: 9, pull: 6, echo: 4, calm: 3 };
/** 夢幻大蛇と戦うところから始めます。@param {object} [o] 追加の開始条件 @returns {Game} */
const face = (o = {}) => {
  const g = new Game({ seed: 3, stage: DEEP, truth: true, diff: 'hard', form: 'gold', trial: true, lv: LV, ...o });
  g.tutorial = 9;
  return g;
};
/** 倒されない形で進めます。@param {Game} g ゲーム @param {number} n 回数 @param {(e:object)=>void} [on] 出来事の受け取り方 @param {() => boolean} [until] 終える条件 */
const go = (g, n, on = () => {}, until = () => false) => {
  for (let i = 0; i < n && !until(); i++) {
    g.choices = null;
    g.d.inv = 9;
    g.step(1 / 60, { dir: i / 40, dash: false });
    g.events.splice(0).forEach(on);
  }
};
/** 頭を1つ、倒された扱いにします。@param {Game} g ゲーム */
const fell = (g) => {
  const h = g.boss.alive[0];
  h.hp = 0;
  h.dead = true;
  g.boss.felled(h);
  return h;
};
/** 点のまわりの輪です。@param {number} x 横 @param {number} z 奥 @param {number} r 半径 @returns {number[]} */
const ring = (x, z, r) => Array.from({ length: 64 }, (_, i) => [x + Math.cos(i * 0.0982) * r, z + Math.sin(i * 0.0982) * r]).flat();

test('技の表は、選べる12体を1度ずつ使い、組み合わせの相手も正しい番号です', () => {
  assert.deepEqual(new Set(ACTS.map((q) => q.id)), new Set(FORMS.map((f) => f.id)));
  assert.equal(ACTS.length, FORMS.length);
  for (const q of ACTS) {
    assert.ok(q.with === undefined || (ACTS[q.with] && ACTS[q.with] !== q));
    assert.ok(THREATS[q.how], `${q.how} の説明`);
    assert.ok(q.name && q.rgb.length === 3);
  }
});
test('12の頭は、選べる12体の2つ目のアナザーカラーで、始まりから全部そろい、地の底から生えてきます', () => {
  const g = face(),
    B = g.boss;
  assert.ok(B instanceof Hydra && B.heads.length === 12);
  assert.ok(B.heads.every((h) => h.sink > 0.9), '始まりは、すべて地の底です');
  // 自分と同じ色になる龍だけは、別の色を着ます
  for (const h of B.heads) assert.ok([FORMS.find((f) => f.id === h.act.id).rare, FORMS.find((f) => f.id === h.act.id).alt].includes(h.def.look), h.act.id);
  go(g, 60 * 5);
  assert.ok(B.heads.every((h) => h.sink < 0.05 || h.busy), '5秒たつと、すべての首が立っています');
  assert.ok(B.heads.every((h) => h.r > 7 * g.d.g), '首は、無限龍戦の3倍のボスと同じくらいの太さです');
});
test('残機は、いつも5つで始まります', () => {
  for (const scales of [0, 2, 9]) assert.equal(face({ scales }).scales, LIVES);
  assert.equal(LIVES, 5);
});
test('同時に攻める頭は3つまでで、どの頭も、いつかは自分の大技を出します', () => {
  const g = face(),
    seen = new Set();
  let most = 0;
  go(g, 60 * 240, (e) => e.type === 'art' && e.act && seen.add(e.act.id), () => {
    most = Math.max(most, g.boss.heads.filter((h) => h.busy).length);
    return seen.size === 12;
  });
  assert.ok(most >= 2 && most <= 4, `${most}`);
  assert.ok(seen.size >= 9, `${seen.size} 種類`);
});
test('頭どうしと小龍の攻撃は、互いに効きません', () => {
  const g = face();
  let hp = 0;
  go(g, 60 * 40, undefined, () => {
    // 自分の龍は輪を閉じず、技も出しません
    g.arts.owned = {};
    g.noLoopT = 0;
    g.d.path.length = 4 * g.d.g;
    hp = g.boss.hp;
    return false;
  });
  assert.equal(hp, g.boss.max, '自分が傷つけなければ、どの首も減りません');
});
test('弱っていない首は、囲んでも倒れず、弱ると細くなって、丸ごと囲むと倒れます', () => {
  const g = face();
  go(g, 60 * 4);
  const h = g.boss.alive.find((q) => q.cols.length && !q.busy),
    wide = h.r;
  h.stagger = 0;
  g.closeLoop(ring(h.cols[0].x, h.cols[0].z, h.r * 2), 0.9);
  assert.ok(!h.dead && h.hp < h.max);
  h.hp = h.max * 0.1;
  go(g, 120);
  assert.ok(h.ripe && h.r < wide * 0.7, '弱ると、必ず囲める太さになります');
  h.stagger = 0;
  g.closeLoop(ring(h.cols[0].x, h.cols[0].z, h.r * 2), 0.9);
  assert.ok(h.dead);
});
test('頭を倒すと、その龍の技を継ぎ、囲んだときに出ます', () => {
  const g = face(),
    got = new Set();
  go(g, 10);
  for (let i = 0; i < 11; i++) {
    fell(g);
    for (const e of g.events.splice(0)) if (e.type === 'learn') got.add(e.id);
  }
  assert.equal(got.size, 11);
  assert.ok([...got].every((k) => DRAGON_ARTS[k] && g.arts.owned[k]));
  for (const k of ['hoe', 'kaze', 'kori', 'ago', 'kage']) {
    const q = face({ arts: { [k]: 1 } });
    go(q, 60);
    q.arts.clear(true);
    q.arts.cd = { [k]: 0 };
    q.arts.looped({ cx: q.d.x, cz: q.d.z, rad: 9 });
    assert.ok(q.arts.list.some((a) => a.own) || q.events.length, `${k}: 囲んだときに出ます`);
  }
});
test('長さは1兆光年から始まり、傷を負わせるほど桁が上がり、最後の頭を倒すと1無量大数光年に届きます', () => {
  const g = face();
  go(g, 1);
  assert.ok(g.span < 100 && g.vast < 0.05);
  let was = g.span;
  for (let i = 0; i < 12; i++) {
    fell(g);
    g.boss?._stretch();
    assert.ok(g.span > was * 100, `${i + 1} つ目`);
    assert.ok(i === 11 ? g.span === SPAN : g.span < SPAN);
    was = g.span;
  }
  assert.ok(SPAN === 1e56 && g.vast === 1);
  assert.equal(g.result().span, SPAN);
});
test('長さが伸びても、当たりの大きさと、敵の技の大きさは変わらず、まわりの物だけが小さくなります', () => {
  const a = face(),
    b = face();
  go(a, 5);
  go(b, 5);
  b.span = 1e50;
  a.boss._stretch = b.boss._stretch = () => {};
  go(a, 240);
  go(b, 240);
  assert.ok(b.dwarf < a.dwarf * 0.5);
  assert.ok(Math.abs(a.d.g - b.d.g) < 0.02 && a.headR === b.headR && a.foeG / b.foeG > 0.98 && a.foeG / b.foeG < 1.02);
});
test('どの龍でも、首に輪がかかる長さがあります', () => {
  for (const f of FORMS) {
    const g = face({ form: f.id });
    go(g, 5);
    assert.ok(g.d.full / 6.2832 > g.boss.heads[0].big, f.id);
  }
});
test('「むずかしい」の2色目の龍の旅では、930億光年に届いて旅を記録してから、夢幻大蛇との戦いへ続きます', () => {
  const g = new Game({ seed: 5, stage: LAST, last: 'apex', sequel: true, diff: 'hard', form: 'gold' }),
    ev = [];
  g.tutorial = 9;
  go(g, 30);
  g.boss.wrapped = true;
  g.boss.hit(1);
  go(g, 1200, (e) => ev.push(e), () => g.stage === ABYSS);
  const at = (k) => ev.findIndex((e) => e.type === k);
  assert.ok(at('surpass') >= 0 && at('clear') > at('surpass') && at('truth') > at('clear'));
  assert.ok(ev[at('clear')].r.clear && !ev.some((e) => e.type === 'bigbang'));
  assert.ok(g.boss instanceof Hydra && g.scales === LIVES && !g.over);
  assert.ok(g.rally.last === 'truth' && g.rally.sequel && g.rally.game.ate, 'ここで倒れても、夢幻大蛇からやり直せます');
  // 旅を喰い終えた数は、2度は増えません
  for (let i = 0; i < 12; i++) fell(g);
  const more = [];
  go(g, 600, (e) => more.push(e), () => more.some((e) => e.type === 'clear'));
  const c = more.find((e) => e.type === 'clear');
  assert.ok(c.r.truth && !c.r.clear && c.r.ate);
});
test('1極光年の条件の旅では、最後の界の龍を倒すと、虚空ノ龍の代わりに夢幻大蛇が現れます', () => {
  const g = new Game({ seed: 5, stage: LAST, truth: true, diff: 'hard', form: 'gold' }),
    ev = [];
  g.tutorial = 9;
  go(g, 5);
  assert.equal(g.rim.coil.length, 1);
  g._finale({ x: 0, z: 0, def: g.lord });
  go(g, 900, (e) => ev.push(e.type), () => g.stage === ABYSS);
  assert.ok(ev.includes('truth') && !ev.includes('awaken') && g.boss instanceof Hydra);
});
test('ふつうの旅では、第2の姿を破ると、そのまま宇宙を喰って終わります', () => {
  const g = new Game({ seed: 5, stage: LAST, last: 'apex', form: 'gold' }),
    ev = [];
  g.tutorial = 9;
  go(g, 30);
  g.boss.wrapped = true;
  g.boss.hit(1);
  go(g, 240, (e) => ev.push(e.type));
  assert.ok(ev.includes('gather') && ev.includes('bigbang') && ev.includes('clear') && !ev.includes('truth'));
});
test('自動プレイで、始まりから決着まで進みます', () => {
  const g = face({ seed: 7 }),
    b = new Bot(0.95, 2);
  g.mortal = false;
  while (g.time < 900 && g.phase === 'boss') {
    if (g.choices) g.choose(b.pick(g));
    g.step(1 / 60, b.think(g, 1 / 60));
    g.events.length = 0;
  }
  assert.equal(g.phase, 'bigbang');
  assert.equal(g.won.span, SPAN);
  for (let i=0;i<450;i++) g.step(1/60,{dir:0,dash:false});
  assert.equal(g.over,'end');
});
test('影の国は、輪の内側だけが安全です', () => {
  const g = face();
  go(g, 5);
  const { x, z } = g.d,
    a = new Kage(g, false, 1, { x, z, safe: [{ x: x + 20, z, r: 8 }] });
  assert.ok(a.hit(x, z) && !a.hit(x + 20, z) && !a.hit(x + 1e4, z));
  assert.equal(a.refuge(x, z).r, 8);
});
test('風の刃は線の上だけ、氷柱は立っている間だけ、顎は閉じる瞬間だけ当たります', () => {
  const g = face(),
    o = { x: 0, z: 0, warn: 1 };
  const k = new Kaze(g, false, 1, { ...o, a: 0 }),
    i = new Kori(g, false, 1, { ...o, r: 5 }),
    j = new Ago(g, false, 1, { ...o, r: 5, a: 0 });
  assert.ok(k.danger(50, 0, 1.1, 1) && !k.danger(50, 9 * g.d.g, 1.1, 1) && !k.danger(50, 0, 0.5, 1));
  assert.ok(!i.danger(0, 0, 0.5, 0) && i.danger(0, 0, 3, 0) && !i.danger(0, 0, 4.8, 0));
  assert.ok(!j.danger(0, 0, 0.2) && j.danger(0, 0, 1.1) && !j.danger(20, 0, 1.1));
});
test('題名から挑むときは、会ったときの力と技で始まり、育った分だけ次の力が遠くなります', () => {
  const g = face({ lv: { fang: 4, power: 6 }, arts: { mu: 2 } });
  assert.ok(g.lv.fang === 4 && g.arts.owned.mu === 2 && g.level === 11);
  assert.ok(g.xpNeed > new Game({ seed: 1 }).xpNeed * 5);
});
test('夢幻大蛇の攻撃にも、すべて説明があります', () => {
  const g = face();
  go(g, 60 * 60, undefined, () => {
    for (const p of present(g)) assert.ok(THREATS[p.key] && Number.isFinite(p.x) && Number.isFinite(p.z), p.key);
    return false;
  });
});

test('12頭を同じ更新で倒しても、決着と記録は1回だけ', () => {
  const g=face(), events=[];
  go(g,10);
  for(let i=0;i<12;i++) fell(g);
  for(let i=0;i<520;i++){
    g.step(1/60,{dir:0,dash:false});
    events.push(...g.events.splice(0));
  }
  assert.equal(g.over,'end');
  assert.equal(g.won.truth,true);
  for(const type of ['truthDead','clear','finale']) assert.equal(events.filter(e=>e.type===type).length,1,type);
});
test('4頭と8頭で鱗が1枚ずつ戻る。攻撃の再開前に猶予がある',()=>{
 const g=face();go(g,10);g.scales=1;
 for(let i=1;i<=11;i++){fell(g);assert.equal(g.scales,1+Math.floor(i/4));assert.ok(g.boss.wait>=2.25&&g.boss.coverT>=2.25)}
});
test('途中終了を繰り返しても撃破扱いにしない。敗北も上書きしない',()=>{
 const g=face();g.finish();g.finish();assert.equal(g.over,'end');assert.equal(g.won,null);
 const b=face();b.scales=0;b.d.inv=0;b.hurt({name:'夢幻大蛇'});b.finish();assert.equal(b.over,'dead');
});
