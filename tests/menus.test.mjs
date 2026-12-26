/** 龍を選ぶ画面の中身を確かめるテストです。画面は使わず、書き出す HTML を調べます。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Menus } from '../src/ui/Menus.js';
import { Save } from '../src/ui/Save.js';
import { fmtDuel } from '../src/ui/format.js';
import { EVOLVE, FORMS, MARKS, UPGRADES } from '../src/sim/upgrades.js';
import { DRAGON_ARTS } from '../src/sim/DragonArts.js';
import { DEEP, LAST } from '../src/sim/stages.js';
import { Game } from '../src/sim/Game.js';
import { LIVES } from '../src/sim/Hydra.js';
import { SKILLS } from '../src/sim/Skills.js';
import { TRAITS } from '../src/sim/DragonTraits.js';

/** 龍を選ぶ画面の HTML を書き出します。@param {Save} save 記録 @param {string} id 見る龍 @returns {{html:string,shown:number}} HTML と、動く龍を用意した回数 */
const open = (save, id) => {
  const app = { save, view: { portraits: { get: (k) => k }, show: { set: () => out.shown++ } } },
    m = new Menus(null, app),
    out = { html: '', shown: 0 };
  m._open = (html) => (out.html = html);
  m.clips.play = () => {};
  m.items = [];
  m.forms(save, id);
  return out;
};
/** 何も解放していない記録です。@returns {Save} */
const fresh = () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  return new Save();
};

test('まだ選べない龍は、姿も効果も映像も見せず、名前と条件だけを出します', () => {
  const save = fresh();
  for (const f of FORMS.filter((q) => !save.unlocked(q))) {
    const { html, shown } = open(save, f.id),
      about = html.slice(html.indexOf('class="about"'));
    assert.equal(shown, 0, f.name);
    assert.doesNotMatch(about, /<img|<canvas|<video/, f.name);
    for (const { name, text } of [SKILLS[f.skill], TRAITS[f.trait]]) assert.ok(about.includes(name) && !about.includes(text), f.name);
    assert.equal(about.match(/<p>？？？<\/p>/g)?.length >= 2, true, f.name);
    assert.ok(about.includes('解放の条件') && !about.includes(f.text), f.name);
  }
  // 左の札も、姿が見えるのは、選べる龍だけです
  assert.equal(open(save, 'jade').html.match(/<img[^>]*>/g).length, FORMS.filter((f) => save.unlocked(f)).length);
});
test('選べるようになった龍は、姿、効果、映像がすべて出ます', () => {
  const save = fresh();
  for (const f of FORMS) save.d.kept[f.id] = save.d.slain[f.dragon?.id] = 1;
  for (const f of FORMS) {
    const { html, shown } = open(save, f.id);
    assert.equal(shown, 1, f.name);
    assert.ok(html.includes(SKILLS[f.skill].text) && html.includes(TRAITS[f.trait].text) && !html.includes('？？？</p></div></div>'), f.name);
    assert.equal(html.match(/<video/g).length, 2, f.name);
  }
});
test('パッシブ「夢幻」の説明と映像は、裏ボスを倒すまで、どこにも出しません', () => {
  const save = fresh();
  for (const f of FORMS) save.d.kept[f.id] = save.d.slain[f.dragon?.id] = 1;
  const before = open(save, 'd_void').html;
  assert.ok(before.includes('無限') && before.includes('data-clip="d_void_trait"') && !before.includes(TRAITS.mugen.text) && !before.includes('d_void_dream'));
  const { opened } = save.conquer({ bestLoop: 0 }),
    m = new Menus(null, { save, view: { portraits: { get: () => '' } } });
  let card = '';
  m._open = (h) => (card = h);
  m.clips.play = () => {};
  m.items = [];
  m._sel = () => {};
  m.opened(opened);
  assert.ok(card.includes('「夢幻」を解放した') && card.includes(TRAITS.mugen.text) && card.includes('data-clip="d_void_dream"'), '解放したことを、映像つきで知らせます');
  assert.ok(!save.conquer({ bestLoop: 0 }).opened.some((q) => q.dream), '知らせるのは、はじめて倒したときだけです');
  const after = open(save, 'd_void').html;
  assert.ok(after.includes(TRAITS.mugen.text) && after.includes('data-clip="d_void_dream"'));
});
/** 題名の画面の HTML を書き出します。@param {Save} save 記録 @returns {string} */
const titleOf = (save) => {
  const m = new Menus(null, { save });
  let html = '';
  m._open = (h) => (html = h);
  m.title(save);
  return html;
};
test('題名の画面は、無限龍戦と裏ボスを、条件を満たすまで選べない札で見せ、満たすとすぐ挑めるようにします', () => {
  const save = fresh(),
    has = (k) => titleOf(save).includes(`data-a="${k}"`);
  assert.ok(!titleOf(save).includes('class="gate"'), 'はじめての旅の前は、何も増やしません');
  save.d.runs = 1;
  assert.ok(!has('last') && !titleOf(save).includes('虚空ノ龍'), '虚空ノ龍がいることは、旅で会うまで伏せます');
  assert.match(titleOf(save), /無限龍戦<\/b>旅で宇宙を一度喰い終えると、挑めます/);
  assert.ok(!has('endless') && !titleOf(save).includes('夢幻大蛇'), '無限龍戦を開くまでは、札を増やしません');
  save.d.clears = 1;
  save.d.hardLen = 9.9e7;
  assert.ok(has('endless') && !has('truth'));
  assert.match(titleOf(save), /夢幻大蛇<\/b>「むずかしい」の無限龍戦で、長さ1極光年を超える\(いま9,900京光年\)か、.*2色目のアナザーカラー/);
  save.d.hardLen = MARKS.stir;
  assert.match(titleOf(save), /data-a="truth">夢幻大蛇に挑む/, '旅をやり直さなくても、すぐ挑めます');
  assert.ok(!titleOf(save).includes('class="gate"') && !has('apex') && !has('wheel'), '第2の姿から始める項目は、確認用の版だけに出ます');
});
test('旅で会う前は決まった力で、会ったあとはそのときの力で、裏ボスに挑みます', () => {
  const save = fresh();
  save.d.hardLen = MARKS.stir;
  save.d.diff = 'hard';
  const { lv, arts } = save.kit;
  for (const k of Object.keys(lv)) assert.ok(UPGRADES[k] || EVOLVE[k], k);
  for (const k of Object.keys(arts)) assert.ok(DRAGON_ARTS[k], k);
  const g = new Game({ ...save.kit, stage: DEEP, truth: true, seed: 1 });
  assert.ok(g.scales === LIVES && g.boss.def.truth, '残機は、いつも決まった数です');
  save.conquer({ bestLoop: 0 });
  assert.ok(save.stirred);
  save.meet({ lv: { fast: 2 }, arts: {}, scales: 5 });
  assert.deepEqual(save.kit, { lv: { fast: 2 }, arts: {}, scales: 5 });
});
test('夢幻大蛇との戦いの結果は、倒れても、倒しても、長さを兆光年からの単位で見せます', () => {
  for (const [o, head] of [
    [{ stage: DEEP, truth: true, trial: true }, '夢幻大蛇に、届かなかった'],
    [{ stage: DEEP, sequel: true }, '夢幻大蛇に倒れた'],
  ]) {
    const save = fresh(),
      g = new Game({ ...save.kit, diff: 'hard', seed: 1, ...o }),
      m = new Menus(null, { save, replay: { ready: false } });
    let html = '';
    m._open = (h) => (html = h);
    m._sel = () => {};
    if (o.sequel) Object.assign(g, { ate: true, from: 0 }); // 旅から続いてきた形にします
    g.span = 1e40;
    g.killer = 'drop';
    m.result({ ...g.result(), by: 'drop' }, save, [], false, null, false, {});
    assert.ok(html.includes(head) && html.includes(fmtDuel(1e40)), head);
    g.boss.heads.forEach((h) => (h.dead = true));
    g.span = 1e56;
    g._truthDead(g.boss);
    m.result(g.won, save, [], false, g.won, false, {});
    assert.ok(html.includes('夢幻大蛇を、喰い尽くした') && html.includes('1無量大数光年'));
  }
});
test('旅から続けた無限龍戦の結果では「次へ」だけを選べ、旅の結果は、そのあとに出ます', () => {
  const save = fresh(),
    g = new Game({ seed: 1, stage: LAST, onward: true }),
    m = new Menus(null, { save, replay: { ready: false } }),
    acts = () => [...html.matchAll(/data-a="(\w+)"/g)].map((q) => q[1]);
  let html = '',
    back = '';
  m._open = (h, b) => ([html, back] = [h, b]);
  m._sel = () => {};
  g._bang();
  save.add(g.won);
  g._beyond();
  m.result({ ...g.result(), by: 'body' }, save, [], false, null, false, {}, true);
  assert.deepEqual([acts(), back], [['next'], 'next']);
  assert.ok(html.includes('兆光年で眠りにつく') && !html.includes('宇宙を喰い終えた'));
  m.result(g.won, save, [], true, g.won, false, {});
  assert.ok(html.includes('宇宙を喰い終えた') && acts().includes('again') && acts().includes('endless') && !acts().includes('next'));
});
test('ラスボスの2つの姿から始めても、第1の姿、第2の姿の順に現れます', () => {
  const kit = fresh().kit,
    g = new Game({ ...kit, stage: LAST, last: true, seed: 2 });
  g.mortal = false;
  for (let i = 0; i < 60 * 6 && !g.boss; i++) g.step(1 / 60, { dir: g.d.dir, dash: false });
  assert.ok(g.boss?.def.vast);
  const b = new Game({ ...kit, stage: LAST, last: 'apex', seed: 2 });
  b.step(1 / 60, { dir: 0, dash: false });
  assert.ok(b.boss.def.apex && b.stage === g.stage, '第2の姿も、同じ世界で戦います');
});

test('体験の終わりは、番人が現れても倒れても、本編へ進むボタンだけを出します', () => {
  const m = new Menus(null, {});
  let html = '';
  m._open = (h) => (html = h);
  m._sel = () => {};
  for (const g of [{ over: null, boss: { def: { name: '大招き猫' } } }, { over: 'hit' }]) {
    m.tasted({ ...g, realLength: 40 });
    assert.deepEqual([...html.matchAll(/data-a="(\w+)"/g)].map((q) => q[1]), ['full']);
  }
});
