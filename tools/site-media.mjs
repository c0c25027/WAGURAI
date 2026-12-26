/**
 * 紹介ページの写真と動画を、実際に遊んでいる画面から撮ります。絵の作り足しや合成はしません。
 * 使い方: node tools/site-media.mjs 出力先 種類...
 *   種類は world0〜world5(6つの世界の写真)、eat・grow・fight・duel(動画のコマ)、end(宇宙を超えた瞬間の写真)です。
 *   環境変数 AT で撮る秒を、W で幅を、SEED で並び方を変えられます。動画のコマは、ffmpeg でつなぎます。
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';

const { chromium } = createRequire('/opt/')('playwright');
const [out, ...kinds] = process.argv.slice(2);

/** 遊びの画面を進めて、撮るクラスです。 */
class Studio {
  /** 画面を開きます。@param {number} w 幅 @returns {Promise<Studio>} */
  static async open(w) {
    const s = new Studio();
    // 0 を渡すと、空いているポートが選ばれます。同時に何本撮っても重なりません
    s.srv = await serve(0);
    const { port } = s.srv.address();
    s.b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    s.p = await s.b.newPage({ viewport: { width: w, height: Math.round((w * 9) / 16) } });
    s.p.on('pageerror', (e) => console.log(`[例外] ${e.stack}`));
    await s.p.goto(`http://127.0.0.1:${port}/?auto=1&manual=1&q=high&stage=0`);
    await s.p.waitForFunction('window.__ready', null, { timeout: 90000 });
    await s.p.addStyleTag({ content: '#ui{visibility:hidden!important}' });
    return s;
  }
  /** 旅か、無限龍戦を始めます。@param {object} o 開始条件 */
  start(o) {
    return this.p.evaluate((o) => {
      const a = window.__app;
      a.save.d.form = o.form || 'gold';
      a.start(o);
      a.game.mortal = false;
    }, o);
  }
  /** 描かずに進めます。最後の数コマだけ描きます。@param {number} sec 秒 */
  skip(sec) {
    return this.p.evaluate((sec) => {
      const a = window.__app,
        r = a.view.post.render,
        n = Math.round(sec * 30);
      a.view.post.render = () => {};
      for (let i = 0; i < n; i++) {
        if (i === n - 3) a.view.post.render = r;
        a.tick(1 / 30);
      }
      a.view.post.render = r;
    }, sec);
  }
  /** 1枚撮ります。@param {string} f 名前 @param {number} q 画質 */
  shot(f, q = 90) {
    return this.p.screenshot({ path: `${out}/${f}.jpg`, type: 'jpeg', quality: q });
  }
  /** 動画のコマを、1秒30枚で撮ります。@param {string} name 名前 @param {number} sec 秒 @param {(i:number)=>void} [before] 1コマごとに、画面の中で先に行う処理 */
  async film(name, sec, before = () => {}) {
    mkdirSync(`${out}/${name}`, { recursive: true });
    for (let i = 0; i < sec * 30; i++) {
      await this.p.evaluate(before, i);
      await this.p.evaluate(() => window.__app.tick(1 / 30));
      await this.shot(`${name}/${String(i).padStart(4, '0')}`, 93);
    }
  }
  /** 界の龍を呼びます。@param {boolean} [dead] 倒れたところから始めるなら真 */
  boss(dead) {
    return this.p.evaluate((dead) => {
      const a = window.__app,
        g = a.game;
      g.midDone = true;
      g.phase = 'boss';
      g._summon(g.stage.dragon);
      a.tick(1 / 30);
      if (a.film) a._cut();
      if (dead) g.boss.dead = true;
    }, dead);
  }
  /** 閉じます。 */
  async close() {
    await this.b.close();
    this.srv.close();
  }
}

mkdirSync(out, { recursive: true });
const still = /^world/.test(kinds[0]),
  s = await Studio.open(+(process.env.W || (still ? 1920 : 960)));
for (const k of kinds) {
  const seed = +(process.env.SEED || 5);
  if (k.startsWith('world')) {
    await s.start({ stage: +k.slice(5), seed, form: process.env.FORM });
    let t = 0;
    for (const at of (process.env.AT || '8,14,20').split(',').map(Number)) {
      await s.skip(at - t);
      t = at;
      await s.shot(`${k}_${at}`);
    }
  } else if (k === 'eat') {
    await s.start({ stage: 0, seed });
    await s.skip(+(process.env.AT || 9));
    await s.film(k, 6);
  } else if (k === 'grow') {
    // 町を喰い尽くすまでの育ちを、数秒に縮めて見せます。大きさと喰った割合の関係は、ゲームのままです
    await s.start({ stage: 1, seed });
    await s.skip(3);
    await s.film(k, 7, (i) => {
      const g = window.__app.game,
        u = Math.min(1, Math.max(0, (i / 30 - 0.7) / 5));
      g.midDone = true;
      g.pending = 0;
      g.pickT = 99;
      g.foes.clear();
      g.gauge = Math.max(g.gauge, 0.97 * u);
      g.eatenMass = g.goal * g.gauge;
    });
  } else if (k === 'end') {
    await s.start({ stage: 5, last: 'apex', seed, scales: 5 });
    await s.p.evaluate(() => {
      const a = window.__app,
        g = a.game;
      a.tick(1 / 30);
      if (a.film) a._cut();
      g.boss.feed.got = 1e9;
      g._gather(g.boss);
      // 紹介ページで先に見せないように、倒した相手の姿は外して撮ります
      a.tick(1 / 30);
      for (const v of a.view.rivals.values()) Object.defineProperty(v.group, 'visible', { get: () => false, set: () => {} });
    });
    for (const at of (process.env.AT || '1,2,3').split(',').map(Number)) {
      await s.skip(1);
      await s.shot(`${k}_${at}`);
    }
  } else if (k === 'fight') {
    await s.start({ stage: 4, seed });
    await s.skip(14);
    await s.boss();
    await s.skip(+(process.env.AT || 8));
    await s.film(k, 6);
  } else if (k === 'duel') {
    await s.start({ endless: true, seed });
    await s.skip(+(process.env.AT || 25));
    await s.film(k, 6);
  }
}
await s.close();
