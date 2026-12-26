/**
 * トレーラー用に、実際のゲーム画面を1コマずつ撮ります。時間は固定の刻みで進めるため、遅い機械でも 60fps の映像になります。
 *   調べる: node tools/trailer.mjs scan 世界 秒 [種] [腕前] [hp]     見どころ(大きな輪・主・昇天)の時刻を表示します
 *   撮る:   node tools/trailer.mjs shoot 出力先 カット名 [間引き]      SHOTS の1つを連番の画像と音の記録にします
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { SHOTS } from './shots-trailer.mjs';
const { chromium } = createRequire('/opt/')('playwright');

/** ページの中で動く、撮影用の仕組みです。時計・動きの表現・音の記録を、固定の刻みに合わせます。 */
const RIG = () => {
  const seen = new WeakSet();
  let real = null;
  /** 1コマ進めます。@param {boolean} draw 描くか @param {number} [dt] 秒 */
  window.__step = (draw, dt = 1 / 60) => {
    const a = window.__app,
      P = a.view.post;
    real ||= P.render;
    P.render = draw ? real : () => {};
    const g = a.game;
    if (window.__noLv) {
      g.pending = 0;
      g.xp = -1e9;
      if (window.__evo) {
        g.pending = 1;
        window.__evo = false;
      }
    }
    if (window.__die > 0 && (window.__die -= dt) <= 0) {
      g.d.inv = 0;
      g.hurt('fang');
    }
    a.tick(dt);
    P.render = real;
    for (const n of document.getAnimations()) {
      if (!seen.has(n)) {
        seen.add(n);
        n.pause();
        n.currentTime = 0;
      } else {
        n.currentTime += dt * 1000;
        const e = n.effect?.getComputedTiming();
        if (e && Number.isFinite(e.endTime) && n.currentTime >= e.endTime) n.finish();
      }
    }
  };
};
/** カットを始められる状態にします。@param {object} s カットの条件 @param {number} w 幅 @param {string} q 画質 @returns {Promise<object>} ページとブラウザ */
async function open(s, w, q) {
  const port = 10000 + (process.pid % 20000);
  await serve(port);
  const b = await chromium.launch({
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    }),
    p = await b.newPage({ viewport: { width: w, height: Math.round((w * 9) / 16) } });
  p.on('pageerror', (e) => console.log('例外', e.message));
  await p.addInitScript(RIG);
  await p.goto(`http://127.0.0.1:${port}/?auto=1&manual=1&stage=${s.stage}&seed=${s.seed ?? 5}&skill=${s.skill ?? 0.8}&q=${q}`);
  await p.waitForFunction('window.__ready');
  await p.evaluate((s) => {
    const a = window.__app,
      g = a.game;
    let k = 77;
    Math.random = () => {
      k = (k * 16807) % 2147483647;
      return k / 2147483647;
    };
    g.tutorial = 3;
    g.guide = null;
    document.querySelector('#tip')?.remove();
    for (const [id, n] of Object.entries(s.lv || {})) {
      g.lv[id] = n - 1;
      g.choices = [{ id }];
      g.choose(0);
    }
    g.events.length = 0;
    window.__noLv = !s.levels;
    if (s.gauge) g.gauge = s.gauge;
    if (s.dragon) {
      // 界の龍との一騎討ちから始めます。当たれば終わる条件は、本編と同じです
      g.phase = 'feast';
      g.midDone = true;
      g.gauge = 1;
    }
    if (s.hp) {
      const f = g._summon.bind(g);
      g._summon = (def) => {
        f(def);
        g.boss.hp = s.hp;
      };
    }
    a.audio.log = { t: 0, ev: [], heat: [] };
  }, s);
  return { b, p };
}
const [mode, ...A] = process.argv.slice(2);
if (mode === 'scan') {
  const [stage, sec, seed = 5, skill = 0.8, js = '{}'] = A;
  const { b, p } = await open({ stage, seed, skill, ...JSON.parse(js) }, 480, 'low');
  const r = await p.evaluate((n) => {
    const a = window.__app,
      out = [];
    const on = a.view.on.bind(a.view);
    let i = 0;
    a.view.on = (e) => {
      const t = (i / 60).toFixed(1);
      if (e.type === 'loop' && (e.src === 'loop' || e.src === 'tail') && e.n >= 18)
        out.push(`${t} 輪${e.n}${e.src === 'tail' ? '尾' : ''}(連${e.chain})`);
      if (['boss', 'bossHit', 'bossDead', 'ascend', 'stage', 'finale', 'bigbang', 'dead', 'tired', 'peril', 'enemyLoop'].includes(e.type))
        out.push(`${t} ${e.type}`);
      on(e);
    };
    for (i = 0; i < n; i++) window.__step(false);
    return out;
  }, sec * 60);
  console.log(`世界${stage} 種${seed}: ${r.join('  ')}`);
  await b.close();
  process.exit(0);
}
if (mode === 'shoot') {
  const [out, name, skip = 1] = A,
    s = SHOTS.find((q) => q.name === name),
    dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const { b, p } = await open(s, +skip > 1 ? 640 : 1920, 'high');
  await p.evaluate(
    ([n, evo, die]) => {
      for (let i = 0; i < n - 1; i++) window.__step(i > n - 40);
      window.__app.audio.log = { t: 0, ev: [], heat: [] };
      window.__app.audio.last = {};
      window.__evo = evo;
      window.__die = die;
    },
    [Math.round(s.at * 60), !!s.evo, s.die || 0],
  );
  const N = Math.round(s.dur * 60);
  for (let i = 0, k = 0; i < N; i += +skip, k++) {
    await p.evaluate((n) => {
      for (let j = 0; j < n; j++) window.__step(j === n - 1);
    }, +skip);
    await p.screenshot({ path: `${dir}/${String(k).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 });
  }
  writeFileSync(`${dir}/audio.json`, JSON.stringify(await p.evaluate(() => window.__app.audio.log)));
  await b.close();
  console.log(`${name} 完了`);
  process.exit(0);
}
