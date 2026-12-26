/** ゲームを直下に置く。ファイル起動用の素材は file: の時だけ読み込む。 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..'),
  D = join(R, 'dist-site'),
  PLAY = D,
  TAG = '<script defer src="app.js"></script>';
if (!existsSync(join(R, 'dist/app.js'))) throw new Error('dist/ がありません。先に npm run build を実行してください。');
rmSync(D, { recursive: true, force: true });
writeFileSync(join(R,'dist','.nojekyll'),'');
cpSync(join(R, 'dist'), PLAY, { recursive: true });

/** ファイルを、base64 の文字にして包みます。@param {string} name 包みの名前 @param {string[]} files 配信ルートからの場所 */
const pack = (name, files) => {
  const o = Object.fromEntries(files.map((f) => [f, readFileSync(join(PLAY, f)).toString('base64')]));
  writeFileSync(join(PLAY, 'pack', `${name}.js`), `Object.assign(globalThis.WAGURAI_PACK ||= {}, ${JSON.stringify(o)});\n`);
};
/** 場所の中のファイルを並べます。@param {string} d 配信ルートからの場所 @returns {string[]} */
const list = (d) => readdirSync(join(PLAY, d)).map((f) => `${d}/${f}`);
mkdirSync(join(PLAY, 'pack'));
pack('sound', ['audio/list.json', ...list('audio/sfx')]);
const tracks = list('audio/bgm').sort().map((file,i)=>{const name='music-'+i; pack(name,[file]); return name;});
pack('image', ['img/cosmos.jpg']);

const html = readFileSync(join(PLAY, 'index.html'), 'utf8');
if (!html.includes(TAG)) throw new Error('index.html の、app.js を読む行が見つかりません');
writeFileSync(
  join(PLAY, 'index.html'),
  html.replace('<body>','<body>\n<script>if(location.search){const u=new URL(location.href);for(const k of ["auto","manual","taste","stage","film","seed","skill","q"])u.searchParams.delete(k);if(u.href!==location.href)location.replace(u.href)}<\/script>').replace(TAG, `<script>if(location.protocol==='file:')for(const k of ${JSON.stringify(['sound', ...tracks, 'image'])})document.write('<script defer src="pack/'+k+'.js"><\\/script>')</script>\n${TAG}`),
);
console.log('dist-site を作りました。index.html を開くと、ゲームが始まります');
