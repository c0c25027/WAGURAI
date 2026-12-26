/** キーの配置・自分の龍が隠れないカメラ・ラスボスの前の備え・序盤の強化を確かめるテストです。画面は使いません。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, Keymap } from '../src/ui/Keymap.js';
import { KEEP, Sightline } from '../src/render/Sightline.js';
import { Game } from '../src/sim/Game.js';
import { DIFFS } from '../src/sim/difficulty.js';
import { META, META_STEP } from '../src/sim/upgrades.js';

test('キーを割り当て直せ、重なったら入れ替わり、予備のキーはいつでも使えます', () => {
  const set = {},
    K = new Keymap(set);
  assert.deepEqual(Object.keys(set.keys), ACTIONS.map(([id]) => id));
  assert.ok(K.bind('cast', 'KeyF') && K.of('KeyF') === 'cast' && K.of('Space') === undefined);
  // ほかの操作で使っているキーを選ぶと、2つの操作のキーが入れ替わります。同じキーが2つの操作になることはありません
  assert.ok(K.bind('up', 'KeyF'));
  assert.deepEqual([set.keys.up, set.keys.cast], ['KeyF', 'KeyW']);
  assert.equal(new Set(Object.values(set.keys)).size, ACTIONS.length);
  for (const c of ['Escape', 'ArrowUp', 'ShiftLeft', 'F11', '']) assert.ok(!K.bind('cast', c), c);
  assert.ok(K.held('up', new Set(['ArrowUp'])) && K.held('up', new Set(['KeyF'])) && !K.held('up', new Set(['KeyW'])));
  assert.equal(K.of('Escape'), 'pause');
  // 記録から読み直しても残り、はじめの配置に戻せます
  const again = new Keymap(JSON.parse(JSON.stringify(set)));
  assert.equal(again.label('up'), 'F');
  again.reset();
  assert.deepEqual([again.label('cast'), again.label('up')], ['スペース', 'W']);
});
test('巨大な体がさえぎるときだけ、見下ろす角度を上げ、残りは体を透かします', () => {
  const S = new Sightline(),
    pts = new Float32Array(200);
  for (let i = 0; i < 100; i++) pts[i * 2 + 1] = i * 0.1;
  const f = { x: 0, z: 0 },
    pick = () => S.pick(0.9, 100, f, pts, 100);
  assert.deepEqual(pick(), { pitch: 0.9, left: 0 });
  // カメラとの間に、横から倒れこんだ体がある場面です
  S.balls = [0, 30, 26, 14];
  assert.ok(S.hidden(0.9, 100, f, pts, 100) === 1);
  const up = pick();
  assert.ok(up.pitch > 1 && up.left <= 0.13, JSON.stringify(up));
  // 真上もふさがれているときは、隠れた割合を返します
  S.balls = [0, 40, 0, 60];
  assert.equal(pick().left, 1);
  const out = KEEP.map(() => ({}));
  Sightline.mark(out, pts, 100, 2);
  assert.ok(out[0].z === KEEP[0].r * 2 && out[1].y > out[0].y);
  Sightline.mark(out, pts, 100, 0);
  assert.ok(out.every((o) => o.z === 0), '巨大な体と戦っていない間は、どこも透かしません');
});
test('ラスボスの前に、鱗が難しさに応じた枚数まで満ち、多く持っている分は減りません', () => {
  for (const diff in DIFFS) {
    const g = new Game({ seed: 3, diff });
    g.scales = 0;
    g._brace();
    assert.equal(g.scales, DIFFS[diff].brace);
    g._brace();
    assert.equal(g.scales, DIFFS[diff].brace);
  }
  assert.ok(DIFFS.easy.brace >= DIFFS.normal.brace && DIFFS.normal.brace >= DIFFS.hard.brace);
});
test('魂の強化は、はじめの1回ほど大きく伸び、そのあとも減ることはありません', () => {
  for (const k of ['pow', 'spd', 'mag']) {
    const at = (n) => META[k].v(n * META_STEP),
      first = at(1) - at(0),
      later = at(9) - at(8);
    assert.ok(first > later * 1.8, `${k} ${first} ${later}`);
    for (let n = 1; n < 20; n++) assert.ok(at(n) >= at(n - 1) - 1e-12, k);
  }
});
