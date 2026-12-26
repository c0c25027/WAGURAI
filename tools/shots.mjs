/** ボットに遊ばせ、決めた時刻の画面を保存します。使い方: node tools/shots.mjs 出力先 "stage=0&q=low" 秒,秒,... [幅]
 * jump=mid で番人、jump=dragon で界の龍、jump=end で最後まで進めます。mortal=1 を付けると、当たると終わります。 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';

const { chromium } = createRequire('/opt/')('playwright');
const [out, qs = 'stage=0', times = '3,8,15', w = '1280'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const port = 8200 + Math.floor(Math.random() * 700),
  srv = await serve(port);
const b = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const p = await b.newPage({ viewport: { width: +w, height: Math.round((+w * 9) / 16) } });
const seen = new Set();
/** ページの記録のうち、警告と失敗だけを表示します。@param {object} m 記録 */
const log = (m) => {
  const k = m.slice(0, 200);
  if (!seen.has(k)) {
    seen.add(k);
    console.log(m.slice(0, 1800));
  }
};
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) log(`[${m.type()}] ${m.text()}`);
});
p.on('pageerror', (e) => log(`[例外] ${e.stack}`));
await p.goto(`http://127.0.0.1:${port}/?auto=1&manual=1&${qs}`);
await p.waitForFunction('window.__ready', null, { timeout: 90000 });
const J = new URLSearchParams(qs).get('jump');
if (J)
  await p.evaluate(() => {
    const a = window.__app;
    for (let i = 0; i < 100; i++) {
      const r = a.view.post.render;
      a.view.post.render = () => {};
      a.tick(1 / 30);
      a.view.post.render = r;
    }
  });
await p.evaluate(
  ([jump, mortal]) => {
    const g = window.__app.game;
    if (!mortal) g.mortal = false;
    if (jump === 'mid') g.gauge = 0.44;
    if (jump === 'dragon' || jump === 'end') {
      g.midDone = true;
      g.gauge = 1;
    }
  },
  [J, new URLSearchParams(qs).get('mortal')],
);
if (J === 'end')
  await p.evaluate(() => {
    const g = window.__app.game;
    window.__kill = true;
    g.gauge = 1;
  });
let t = 0;
const t0 = Date.now();
for (const s of times.split(',').map(Number)) {
  const n = Math.max(1, Math.round((s - t) * 30));
  t = s;
  const info = await p.evaluate((k) => {
    const a = window.__app,
      V = a.view,
      P = V.post,
      r = P.render;
    for (let i = 0; i < k; i++) {
      P.render = i === k - 1 ? r : () => {};
      if (window.__kill && a.game.boss && a.game.boss.t > 1) {
        a.game.boss.hp = 0.01;
        window.__kill = 1;
      }
      a.tick(1 / 30);
    }
    P.render = r;
    const g = a.game;
    return {
      state: a.state,
      phase: g.phase,
      stage: g.stageIndex,
      gauge: +g.gauge.toFixed(2),
      g: +g.d.g.toFixed(2),
      boss: g.boss?.def.name,
      hp: g.boss && +g.boss.hp.toFixed(1),
      calls: V.r?.info?.render?.calls,
      tris: V.r?.info?.render?.triangles,
    };
  }, n);
  await p.screenshot({ path: `${out}/${String(s).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 88 });
  console.log(s, JSON.stringify(info), `${((Date.now() - t0) / 1000).toFixed(0)}秒`);
}
await b.close();
srv.close();
process.exit(0);
