/** 直起動と資料の参照を検査する。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Assets } from '../src/Assets.js';
import { Game } from '../src/sim/Game.js';
import { LAST, STAGES } from '../src/sim/stages.js';
import { fmtLen } from '../src/ui/format.js';
import { BEYOND, Parade } from '../src/ui/Parade.js';

test('一番上の見せ場は、6つの世界を順に昇り、宇宙の外で終わって、町に戻ります', () => {
  const said = [],
    booth = { idle: true },
    app = { booth, game: null, begin: () => (app.game = new Game({ seed: 5 })) },
    p = new Parade(app, (m) => said.push(m));
  let t = 0;
  for (; t < 60 * 240 && said.filter((m) => m === 'world:0').length < 2; t++) {
    const g = app.game;
    p.step(g, 1 / 60);
    if (app.game !== g) break;
    app.game.step(1 / 60, p.drift(app.game, 1 / 60));
    p.pick(app.game);
    assert.ok(!app.game.over && !app.game.boss && !app.game.choices, '敵も、倒れることも、強化の選択もありません');
  }
  assert.deepEqual(said.filter((m) => m.startsWith('world')), ['world:0', 'world:1', 'world:2', 'world:3', 'world:4', 'world:5', 'world:0']);
  const lens = said.filter((m) => m.startsWith('len:')).map((m) => m.slice(4).split('|'));
  assert.deepEqual([...new Set(lens.map((q) => q[1]))], [...STAGES.slice(0, LAST + 1).map((q) => q.kanji), BEYOND.name]);
  assert.ok(t < 60 * 150, `一巡は ${Math.round(t / 60)} 秒です`);
});
test('一番上の見せ場で、同じ向きへ進みつづけても、端の壁に当たる前に次の世界へ進み、宇宙の外まで行けます', () => {
  for (const dash of [false, true])
    for (const dir of [0, 2.1, 4.2]) {
      const said = [],
        app = { booth: { idle: false }, game: null, begin: () => (app.game = new Game({ seed: 5 })) },
        p = new Parade(app, (m) => said.push(m));
      let walls = 0;
      for (let t = 0; t < 60 * 120 && said.filter((m) => m === 'world:0').length < 2; t++) {
        const g = app.game;
        p.step(g, 1 / 60);
        if (app.game !== g) break;
        g.step(1 / 60, { dir, dash });
        p.pick(g);
        walls += g.bump ? 1 : 0;
      }
      assert.equal(walls, 0, `向き ${dir}、加速 ${dash}`);
      assert.deepEqual(said.filter((m) => m.startsWith('world')), ['world:0', 'world:1', 'world:2', 'world:3', 'world:4', 'world:5', 'world:0']);
      assert.ok(said.includes(`len:${BEYOND.len}|${BEYOND.name}`));
    }
});
test('一番上の見せ場で、カーソルを動かしても輪を閉じられない人には、龍が代わりに輪を描き、次の世界で操作を返します', () => {
  // ゆるく蛇行する人、大きすぎる円を描く人、まっすぐ往復する人です
  const people = [(t) => Math.sin(t * 1.3) * 0.9 + 1, (t) => t * 0.35, (t) => (Math.floor(t / 2) % 2 ? 0 : Math.PI)];
  for (const [i, dir] of people.entries()) {
    const said = [],
      app = { booth: { idle: false }, game: null, begin: () => (app.game = new Game({ seed: 5 })) },
      p = new Parade(app, (m) => said.push(m));
    let stay = 0,
      most = 0,
      mine = 0;
    for (let t = 0; t < 60 * 180 && said.filter((m) => m === 'world:0').length < 2; t++) {
      const g = app.game,
        at = said.length;
      p.step(g, 1 / 60);
      if (app.game !== g) break;
      stay = said.slice(at).some((m) => m.startsWith('world')) ? 0 : stay + 1 / 60;
      if (g.phase === 'feast') most = Math.max(most, stay);
      if (!stay) assert.ok(!p.helping, '世界が替わったら、操作を返します');
      if (!p.helping) mine++;
      g.step(1 / 60, p.helping ? p.drift(g, 1 / 60) : { dir: dir(t / 60), dash: false });
      p.pick(g);
    }
    assert.equal(said.filter((m) => m === 'world:0').length, 2, `人 ${i} も、一巡します`);
    assert.ok(most < 15, `人 ${i} が1つの世界に留まるのは、最長 ${most.toFixed(1)} 秒です`);
    assert.ok(mine > 0);
    if (process.env.SHOW) console.log(i, most.toFixed(1), mine / 60);
  }
});
test('ゲーム本体が入口で、紹介ページや iframe に依存しない', () => {
  const page = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(page, /src="app.js"/);
  assert.doesNotMatch(page, /<iframe|name="home"|src="\//);
  assert.ok(!existsSync(new URL('../site/index.html',import.meta.url)));
  const readme = readFileSync(new URL('../README.md',import.meta.url),'utf8');
  for (const [,path] of readme.matchAll(/\]\((docs\/[^)]+)\)/g)) assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
});
test('手元のファイルとして開いたときは、先に読んだ包みから音と画像を取り出し、包みにない物は、ふつうに読みます', async () => {
  const was = globalThis.fetch,
    asked = [];
  globalThis.fetch = async (u) => (asked.push(u), { ok: false, status: 404 });
  globalThis.WAGURAI_PACK = { 'audio/list.json': Buffer.from('{"files":["sfx/環"]}').toString('base64'), 'img/a.jpg': 'QQ==' };
  try {
    assert.deepEqual(await Assets.json('audio/list.json'), { files: ['sfx/環'] });
    assert.equal(Assets.url('img/a.jpg'), 'data:image/jpeg;base64,QQ==');
    assert.equal(Assets.url('img/b.jpg'), 'img/b.jpg');
    await assert.rejects(Assets.bytes('audio/none.ogg'), /404/);
    assert.deepEqual(asked, ['audio/none.ogg']);
  } finally {
    globalThis.fetch = was;
    delete globalThis.WAGURAI_PACK;
  }
});
