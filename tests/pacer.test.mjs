/** 画質の自動調整のテストです。GPU の重さと画面の更新(60Hz)を模した計算で確かめます。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pacer } from '../src/render/Pacer.js';

const RES = { high: 1, mid: 0.85, low: 0.66 },
  AA = { high: 1, mid: 0.7, low: 0.45 };
/** しばらく動かします。@param {number} cost 最高画質での GPU の時間(ミリ秒) @param {number} sec 秒 @returns {object} 60fps に届くまでの秒数と、遅いコマの割合 */
function sim(cost, sec, p = new Pacer()) {
  let t = 0,
    ok = null,
    late = 0,
    n = 0;
  while (t < sec) {
    const gpu = 1.5 + cost * (p.dyn * RES[p.q]) ** 2 * AA[p.q],
      ft = (Math.ceil(gpu / 16.667) * 16.667) / 1000;
    t += ft;
    p.feed(ft, true);
    if (ft < 0.017) ok ??= t;
    if (t > 10) {
      n++;
      if (ft > 0.017) late++;
    }
  }
  return { ok, late: late / n, p };
}
test('軽い機械では、最高の画質のままです', () => {
  const r = sim(9, 60);
  assert.equal(r.p.q, 'high');
  assert.equal(r.p.dyn, 1);
  assert.equal(r.late, 0);
});
test('重い機械でも、7秒以内に60fpsになり、そのあと保ちます', () => {
  for (const c of [16, 20, 30, 45, 70, 100]) {
    const r = sim(c, 240);
    assert.ok(r.ok !== null && r.ok < 7, `重さ${c}: ${r.ok}`);
    assert.ok(r.late < 0.03, `重さ${c}: 遅い割合 ${r.late}`);
  }
});
test('前回の画質から始められ、おかしな値は無視します', () => {
  assert.equal(new Pacer({ q: 'mid', dyn: 0.7 }).q, 'mid');
  const p = new Pacer({ q: 'x', dyn: 9 });
  assert.equal(p.q, 'high');
  assert.equal(p.dyn, 1);
});
