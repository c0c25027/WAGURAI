/**
 * 倒れるたびに得る魂で龍脈を育て、はじめからやり直す遊び方を模擬し、初めて宇宙を喰い終えるまでの、死んだ回数と時間を集計します。
 * 使い方: node tools/career.mjs [人数] [腕前,腕前,...] [難しさ]
 */
import { Game } from '../src/sim/Game.js';
import { Bot } from '../src/sim/Bot.js';
import { META, META_STEP, metaCost } from '../src/sim/upgrades.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

/**
 * 1回の旅を進めます。
 * @param {object} opt 開始条件 @param {number} skill 腕前 @param {number} max 上限の秒 @returns {Game} 終わった状態
 */
export function journey(opt, skill, max = 1700) {
  const g = new Game(opt),
    b = new Bot(skill, opt.seed);
  while (!g.over && g.time < max) {
    if (g.choices) g.choose(b.pick(g));
    g.step(1 / 60, b.think(g, 1 / 60));
    g.events.length = 0;
  }
  return g;
}

/** 測定を打ち切る時刻(ミリ秒)です。打ち切った人は、達成していないものとして数えます。 */
const LIMIT = 55000;

/** 1人分の旅を、宇宙を喰い終えるか、上限の回数まで続けます。@param {number} seed 種 @param {number} skill 腕前 @returns {object} 記録 */
export function career(seed, skill, diff = 'normal', cap = 40) {
  const meta = {},
    by = {},
    at = {},
    log = [];
  let souls = 0,
    deaths = 0,
    time = 0,
    clear = false,
    practiced = false;
  for (let i = 0; i < cap && !clear && performance.now() < LIMIT; i++) {
    // 本物と同じく、1回目の宵町は練習(当たっても終わりません)です
    const g = journey({ seed: seed * 1000 + i, meta, diff, practice: !practiced }, skill);
    practiced = true;
    time += g.time;
    const res = g.result();
    log.push(+(res.stage + g.gauge).toFixed(1));
    clear = res.clear;
    if (clear) break;
    const k = `${res.stage + 1}:${g.boss ? (g.boss.serpent ? '龍' : '番') : '野'}:${g.killer}`;
    by[k] = (by[k] || 0) + 1;
    at[res.stage] = (at[res.stage] || 0) + 1;
    deaths++;
    souls += res.souls;
    // 安いもの、段階の低いものから順に育てます
    for (;;) {
      const c = Object.keys(META)
        .filter((q) => (meta[q] || 0) < META[q].max)
        .map((q) => [metaCost(q) * 1e4 + (meta[q] || 0), q])
        .sort((a, b) => a[0] - b[0])[0];
      if (!c || metaCost(c[1]) > souls) break;
      souls -= metaCost(c[1]);
      meta[c[1]] = (meta[c[1]] || 0) + META_STEP;
    }
  }
  return { deaths, time, clear, by, at, log };
}

if (!isMainThread) {
  for (const [s, k] of workerData.jobs) parentPort.postMessage([k, career(s, k, workerData.diff)]);
} else if (process.argv[1].endsWith('career.mjs')) {
  const [N = 6, SK = '0.25,0.5,0.75,0.95', DF = 'normal'] = process.argv.slice(2),
    sks = SK.split(',').map(Number),
    jobs = [];
  for (let i = 1; i <= +N; i++) for (const s of sks) jobs.push([i, s]);
  const res = {},
    W = 4;
  let done = 0;
  for (let w = 0; w < W; w++)
    new Worker(fileURLToPath(import.meta.url), {
      workerData: { jobs: jobs.filter((_, i) => i % W === w), diff: DF },
      argv: process.argv.slice(2),
    }).on('message', ([k, r]) => {
      (res[k] ||= []).push(r);
      if (++done < jobs.length) return;
      for (const q of sks) {
        const rs = res[q],
          sum = (f) => {
            const o = {};
            for (const x of rs) for (const y in x[f]) o[y] = (o[y] || 0) + x[f][y];
            return Object.entries(o).sort((a, b) => b[1] - a[1]);
          },
          med = (f) => rs.map(f).sort((a, b) => a - b)[Math.floor(rs.length / 2)];
        console.log(
          `腕前${q}: 達成${rs.filter((x) => x.clear).length}/${rs.length} 死の中央値${med((x) => x.deaths)} (${rs.map((x) => x.deaths).join(',')}) 時間の中央値${(med((x) => x.time) / 60).toFixed(0)}分`,
        );
        console.log('  死因: ' + sum('by').slice(0, 14).map((x) => x.join('=')).join(' '));
        console.log('  界ごとの死: ' + sum('at').map(([a, b]) => `${+a + 1}界=${b}`).join(' ') + '  例: ' + rs[0].log.join(' '));
      }
    });
}
