/**
 * 遊べる形(dist/)を作ります。使う文字が入ったフォントだけを選んで入れます。
 * --debug を付けると、すべての戦いを条件なしで選べる確認用の版を、dist-debug/ に作ります。配布には使いません。
 */
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..'),
  DEBUG = process.argv.includes('--debug'),
  D = join(R, DEBUG ? 'dist-debug' : 'dist');
rmSync(D, { recursive: true, force: true });
mkdirSync(join(D, 'fonts'), { recursive: true });
const { warnings } = await build({
  entryPoints: [join(R, 'src/main.js')],
  bundle: true,
  minify: true,
  // 手元のファイルとして開いても動くように、1つのふつうのスクリプトにします(モジュールは、file: では読めません)
  format: 'iife',
  target: 'es2022',
  outfile: join(D, 'app.js'),
  legalComments: 'none',
  define: { __DEBUG__: String(DEBUG) },
});
// 同じ名前の関数や分岐が重なると、片方が動かなくなります。警告が1つでもあれば、そこで止めます
if (warnings.length) throw new Error(`ビルドの警告が ${warnings.length} 件あります`);
copyFileSync(join(R, 'index.html'), join(D, 'index.html'));
copyFileSync(join(R, 'src/ui/style.css'), join(D, 'style.css'));
cpSync(join(R, 'public'), D, { recursive: true });
if (existsSync(join(D, 'audio'))) {
  const files = ['sfx', 'bgm'].flatMap((k) =>
    existsSync(join(D, 'audio', k))
      ? readdirSync(join(D, 'audio', k))
          .filter((f) => f.endsWith('.ogg'))
          .map((f) => `${k}/${f.slice(0, -4)}`)
      : [],
  );
  const vol = existsSync(join(R, 'public/audio/volumes.json')) ? JSON.parse(readFileSync(join(R, 'public/audio/volumes.json'))) : {};
  writeFileSync(join(D, 'audio/list.json'), JSON.stringify({ files, vol }));
}
/** 場所の中で使っている文字を集めます。@param {string} d 場所 @param {Set<number>} s 文字の集合 */
const walk = (d, s) => {
  for (const f of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, f.name);
    if (f.isDirectory()) walk(p, s);
    else if (/\.(js|css|html)$/.test(f.name)) for (const c of readFileSync(p, 'utf8')) s.add(c.codePointAt(0));
  }
  return s;
};
const used = walk(join(R, 'src'), new Set());
let css = '';
let n = 0;
for (const [pkg, w] of [
  ['yuji-boku', ['400']],
  ['shippori-mincho-b1', ['600']],
  ['zen-kaku-gothic-new', ['500']],
])
  for (const k of w) {
    const base = join(R, 'node_modules/@fontsource', pkg),
      src = readFileSync(join(base, `${k}.css`), 'utf8');
    for (const m of src.matchAll(/@font-face\s*{[^}]*}/g)) {
      const u = m[0].match(/unicode-range:\s*([^;]+);/);
      const hit =
        !u ||
        u[1].split(',').some((r) => {
          const [a, b] = r
            .trim()
            .slice(2)
            .split('-')
            .map((x) => parseInt(x, 16));
          for (const c of used) if (c > 32 && c >= a && c <= (b ?? a)) return true;
          return false;
        });
      if (!hit) continue;
      const f = m[0].match(/url\(\.\/files\/([^)]+\.woff2)\)/)[1];
      copyFileSync(join(base, 'files', f), join(D, 'fonts', f));
      css += m[0].replace(/src:[^;]+;/, `src:url(fonts/${f}) format("woff2");`).replace(/font-weight:\s*\d+/, 'font-weight:400 700') + '\n';
      n++;
    }
  }
writeFileSync(join(D, 'fonts.css'), css);
console.log(`${DEBUG ? 'dist-debug(確認用)' : 'dist'} を作りました。フォント ${n} 個`);

// 同梱する部品とフォントの、ライセンスの本文をまとめます(同梱が条件のためです)
const LIC = [
  ['three', 'three.js (MIT)'],
  ['@fontsource/yuji-boku', 'Yuji Boku (OFL-1.1)'],
  ['@fontsource/shippori-mincho-b1', 'Shippori Mincho B1 (OFL-1.1)'],
  ['@fontsource/zen-kaku-gothic-new', 'Zen Kaku Gothic New (OFL-1.1)'],
];
writeFileSync(join(D, 'LICENSES.txt'), LIC.map(([p, n]) => `==== ${n} ====\n\n${readFileSync(join(R, 'node_modules', p, 'LICENSE'), 'utf8')}`).join('\n\n'));
