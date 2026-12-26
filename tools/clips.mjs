/**
 * 龍を選ぶ画面で流す、技とパッシブスキルの短い映像を撮ります。1つの効果だけが映る静かな舞台(tools/clip-stage.js)で、決まった動きをさせ、1コマずつ撮ります。
 *   使い方: node tools/clips.mjs 龍,龍,… [skill|trait|dream|both] [出力先]     先に npm run build を実行します。ffmpeg が要ります
 * 出力は public/video/龍_skill.webm と 龍_trait.webm(虚空ノ龍は、「夢幻」の _dream.webm も)です。技の動きや見た目を変えたら、撮り直します。
 * 環境変数 SHEET=1 を付けると、映像の代わりに、コマを並べた確認用の画像(jpg)を出します。
 */
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { FORMS } from '../src/sim/upgrades.js';
const { chromium } = createRequire('/opt/')('playwright');

/** 映像の大きさと、1秒のコマ数です。 */
const W = 640,
  H = 360,
  FPS = 30;
/** 1つの映像を撮ります。 */
class Clip {
  /** @param {import('playwright').Page} page ページ @param {string} form 龍 @param {'skill'|'trait'|'dream'} kind 種類(dream は、虚空ノ龍の「夢幻」だけ) */
  constructor(page, form, kind) {
    this.page = page;
    this.form = form;
    this.kind = kind;
  }
  /** 舞台を用意して撮り、webm(確認のときは、コマを並べた画像)にします。@param {string} out 出力先 */
  async shoot(out) {
    const sheet = !!process.env.SHEET,
      fps = sheet ? 3 : FPS,
      dir = mkdtempSync(join(tmpdir(), 'clip-')),
      secs = await this.page.evaluate(
        ([form, kind]) => {
          window.__stage = new window.__ClipStage(window.__app, form, kind);
          window.__stage.run(6, true);
          return window.__stage.set.secs;
        },
        [this.form, this.kind],
      ),
      n = Math.round(secs * fps);
    for (let i = 0; i < n; i++) {
      await this.page.evaluate((k) => window.__stage.run(k, true), 60 / fps);
      await this.page.screenshot({
        path: `${dir}/${String(i).padStart(4, '0')}.jpg`,
        type: 'jpeg',
        quality: 95,
        timeout: 120000,
      });
    }
    const name = `${out}/${this.form}_${this.kind}`;
    if (sheet)
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-i',
        `${dir}/%04d.jpg`,
        '-vf',
        `scale=400:-1,tile=4x${Math.ceil(n / 4)}`,
        '-frames:v',
        '1',
        `${name}.jpg`,
      ]);
    else
      execFileSync('ffmpeg', [
        ...['-v', 'error', '-y', '-threads', '1', '-framerate', String(FPS), '-i', `${dir}/%04d.jpg`],
        ...[
          '-c:v',
          'libvpx-vp9',
          '-b:v',
          '0',
          '-crf',
          '40',
          '-row-mt',
          '0',
          '-cpu-used',
          '1',
          '-g',
          '240',
          '-pix_fmt',
          'yuv420p',
          '-an',
          '-map_metadata',
          '-1',
        ],
        `${name}.webm`,
      ]);
    rmSync(dir, { recursive: true });
    console.log(this.form, this.kind, `${secs}秒`);
  }
}

const [ids = 'all', kinds = 'both', out = join(dirname(fileURLToPath(import.meta.url)), '../public/video')] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const port = 10000 + (process.pid % 20000),
  srv = await serve(port),
  b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  }),
  p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', (e) => console.log('例外', e.stack));
await p.addInitScript({
  path: fileURLToPath(new URL('./clip-stage.js', import.meta.url)),
});
await p.goto(`http://127.0.0.1:${port}/?auto=1&manual=1&q=high`);
await p.waitForFunction('window.__ready', null, { timeout: 90000 });
// 文字と目盛りは、映像に入れません
await p.addStyleTag({ content: '#ui,#map{display:none!important}' });
for (const id of ids === 'all' ? FORMS.map((f) => f.id) : ids.split(','))
  for (const k of kinds === 'both' ? ['skill', 'trait', ...(id === 'd_void' ? ['dream'] : [])] : [kinds]) await new Clip(p, id, k).shoot(out);
await b.close();
srv.close();
process.exit(0);
