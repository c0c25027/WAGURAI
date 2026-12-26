/** トレーラーの字幕と題名を、透明な画像にします。使い方: node tools/trailer-cards.mjs 出力先 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire('/opt/')('playwright'),
  R = join(dirname(fileURLToPath(import.meta.url)), '..'),
  out = process.argv[2];
mkdirSync(out, { recursive: true });
const CARDS = JSON.parse(readFileSync(join(R, 'tools/trailer-edit.json'))).cards;
/** フォントの定義の場所です。@param {string} p 名前 @param {number} w 太さ @returns {string} URL */
const font = (p, w) => pathToFileURL(join(R, `node_modules/@fontsource/${p}/${w}.css`)).href;
const page = (
  k,
  c,
) => `<link rel=stylesheet href="${font('yuji-boku', 400)}"><link rel=stylesheet href="${font('shippori-mincho-b1', 600)}"><style>body{margin:0;width:1920px;height:1080px;position:relative;color:#ffe9b8;overflow:hidden}
.c{position:absolute;left:0;right:0;top:726px;text-align:center;font:104px 'Yuji Boku';letter-spacing:.12em;text-shadow:0 0 6px #000,0 0 22px #000,0 0 60px #000c,0 4px 10px #000}
.t{position:absolute;left:150px;top:250px;font:300px/1 'Yuji Boku';letter-spacing:.02em;text-shadow:0 0 50px #ffa63a99,0 6px 22px #000}.r{position:absolute;left:172px;top:585px;font:600 62px 'Shippori Mincho B1';letter-spacing:.62em;color:#ffc96b;text-shadow:0 0 14px #000}.s{position:absolute;left:170px;top:705px;font:600 46px 'Shippori Mincho B1';letter-spacing:.2em;text-shadow:0 0 14px #000}</style>${k === 'title' ? '<div class=t>環喰</div><div class=r>WAGURAI</div><div class=s>囲めば、喰える。宇宙まで。</div>' : `<div class=c>${c}</div>`}`;
const b = await chromium.launch(),
  p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [k, c] of Object.entries({ ...CARDS, title: '' })) {
  const f = join(out, `${k}.html`);
  writeFileSync(f, page(k, c));
  await p.goto(pathToFileURL(f).href);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  await p.screenshot({ path: join(out, `${k}.png`), omitBackground: true });
}
await b.close();
