import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sight, SIGHT } from '../src/sim/Sight.js';
import { Game } from '../src/sim/Game.js';

/** 横切る龍を終わりまで進め、体の点が画面の幅(±half)に入っている様子を集めます。@param {1|-1} side 向き @param {number} half 画面の幅の半分 @returns {{head:number,body:number,tail:number,end:number}} 秒数 */
const watch = (side, half) => {
  const s = new Sight({}, 0.12, side),
    n = 400,
    P = new Float32Array(n * 2),
    dt = 1 / 60,
    r = { head: 0, body: 0, tail: 0, end: 0 };
  for (let done = false; !done; ) {
    done = s.step(dt, false);
    r.end += dt;
    s.path.sample(n, P);
    const inside = (i) => Math.abs(P[i * 2]) < half;
    if (inside(0)) r.head += dt;
    if (inside(n - 1)) r.tail += dt;
    for (let i = 0; i < n; i++)
      if (inside(i)) {
        r.body += dt;
        break;
      }
  }
  return r;
};

test('頭上を横切る龍は、画面に収まらないほど大きく、頭も尾も最後まで見せずに流れつづける', () => {
  for (const side of [1, -1])
    for (const half of [66, 150]) {
      const r = watch(side, half);
      assert.equal(r.head, 0, '頭は入らない');
      assert.ok(r.body > 6, `体が流れつづける ${r.body}`);
      assert.equal(r.tail, 0, '尾は入らない');
      assert.ok(Math.abs(r.end - SIGHT.stay - SIGHT.away) < 0.1);
    }
});

test('番人が現れたら、横切る龍はすぐに空へ昇って消える', () => {
  const g = new Game({ seed: 3 });
  g._startSight();
  for (let i = 0; i < 60; i++) g.sight.step(1 / 60, false);
  const y = g.sight.lift;
  let n = 0;
  while (!g.sight.step(1 / 60, true)) n++;
  assert.ok(g.sight.lift > y + SIGHT.rise * 0.9);
  assert.ok(n / 60 <= SIGHT.away);
});

test('頭上を横切る龍は、体の下の面が、いつも地面より高いところにあります', () => {
  const s = new Sight({}, 0.12, 1);
  for (let done = false; !done; done = s.step(1 / 60, false)) assert.ok(s.lift >= SIGHT.high, `${s.lift}`);
});
