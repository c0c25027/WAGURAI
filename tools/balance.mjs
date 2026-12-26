/** ボットに何度も遊ばせ、所要時間・死因・育ち方を集計します。使い方: node tools/balance.mjs [回数] [腕前] [開始の世界] [難しさ] */
import { Game } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
const [N = 4, SK = 'all', ST = 0, DF = 'normal'] = process.argv.slice(2);
/** 1回遊びます。@param {number} seed 種 @param {number} skill 腕前 @returns {object} 結果 */
export function play(seed, skill, stage = 0, diff = 'normal', max = 1700) {
  const g = new Game({ seed, stage, diff, tutorial: stage === 0 }),
    b = new Bot(skill, seed);
  const dt = 1 / 60,
    by = {};
  let ups = [],
    ev = {};
  const left = [];
  for (let i = 0; i < stage * 4.5; i++) {
    g.offer();
    if (g.choices) g.choose(b.pick(g));
  }
  g.events.length = 0;
  while (!g.over && g.time < max) {
    if (g.choices) {
      ups.push(g.time);
      g.choose(b.pick(g));
    }
    g.step(dt, b.think(g, dt));
    for (const e of g.events) {
      ev[e.type] = (ev[e.type] || 0) + 1;
      if (e.type === 'boss' && !e.mid) left.push(Math.round((100 * g.alive) / g.objs.length));
      if (e.type === 'dead') by[`${g.stageIndex}:${e.by}`] = (by[`${g.stageIndex}:${e.by}`] || 0) + 1;
    }
    g.events.length = 0;
  }
  return { ...g.result(), kinds: Object.keys(g.lv).length, scales: g.scales, over: g.over, times: g.stageTimes.map((t) => Math.round(t)), by, ups, ev, left };
}

/** 1つの腕前の結果を、2行の文字列にまとめます。@param {number} sk 腕前 @param {object[]} rs 結果 @returns {string} */
function report(sk, rs) {
  const avg = (f) => (rs.reduce((s, r) => s + f(r), 0) / rs.length).toFixed(1),
    by = {};
  for (const r of rs) for (const k in r.by) by[k] = (by[k] || 0) + r.by[k];
  return (
    `腕前${sk}: クリア${rs.filter((r) => r.clear).length}/${rs.length} 到達${avg((r) => r.stage + 1)} 時間${avg((r) => r.time / 60)}分 Lv${avg((r) => r.level)} 最大輪${avg((r) => r.bestLoop)} 輪${avg((r) => r.loops)} 尾${avg((r) => r.tails)} 連${avg((r) => r.bestChain)} 種${avg((r) => r.kinds)} 神${avg((r) => r.evos)} 喰${avg((r) => r.eaten)} 敵${avg((r) => r.kills)} 鱗${avg((r) => r.mostScales)}\n` +
    '  各界の秒: ' +
    [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const q = rs.filter((r) => r.times.length > i).map((r) => r.times[i]);
        return q.length ? Math.round(q.reduce((a, b) => a + b, 0) / q.length) : '-';
      })
      .join(' ') +
    '  死因: ' +
    Object.entries(by)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 9)
      .map((q) => q.join('='))
      .join(' ') +
    '  主の時に残る%: ' +
    [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const q = rs.filter((r) => r.left.length > i).map((r) => r.left[i]);
        return q.length ? Math.round(q.reduce((a, b) => a + b, 0) / q.length) : '-';
      })
      .join(' ')
  );
}
if (!isMainThread) {
  const { jobs } = workerData;
  for (const [seed, sk] of jobs) parentPort.postMessage([sk, play(seed, sk, +workerData.st, workerData.diff)]);
} else if (process.argv[1].endsWith('balance.mjs')) {
  const sks = SK === 'all' ? [0.25, 0.5, 0.75, 0.95] : [+SK],
    jobs = [];
  for (let i = 0; i < +N; i++) for (const s of sks) jobs.push([100 + i, s]);
  const W = 4,
    res = {};
  let done = 0;
  for (let w = 0; w < W; w++) {
    const k = new Worker(fileURLToPath(import.meta.url), {
      workerData: { jobs: jobs.filter((_, i) => i % W === w), st: ST, diff: DF },
      argv: process.argv.slice(2),
    });
    k.on('message', ([s, r]) => {
      (res[s] ||= []).push(r);
      if (++done === jobs.length) for (const q of sks) console.log(report(q, res[q]));
    });
  }
}
