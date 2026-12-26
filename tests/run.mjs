/** 計算のテストで共通に使う、ボットに遊ばせる関数です。 */
import assert from 'node:assert/strict';
import { Game } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';

/** ボットに遊ばせます。@param {object} o 開始条件 @param {number} skill 腕前 @param {number} max 上限の秒 @param {(g:Game)=>boolean} [stop] 止める条件 @returns {Game} ゲーム */
export function run(o, skill, max, stop = () => false) {
  const g = new Game(o),
    b = new Bot(skill, o.seed);
  g.mortal = !o.safe;
  while (!g.over && g.time < max && !stop(g)) {
    if (g.choices) g.choose(b.pick(g));
    g.step(1 / 60, b.think(g, 1 / 60));
    for (const v of [g.d.x, g.d.z, g.d.g, g.score, g.gauge]) assert.ok(Number.isFinite(v));
    g.events.length = 0;
  }
  return g;
}
