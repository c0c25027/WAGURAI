/**
 * Windows 版を作ります。使い方: node tools/pack.mjs 出力先 Electronのzip
 * zip は、公式の配布物(electron-v45.8.2-win32-x64.zip)を使い、ハッシュが違う場合は止めます。
 * makensis(NSIS)がある場合は、1つの exe にまとめた版も作ります(圧縮に数分かかります。--folder を付けると作りません)。
 * --debug を付けると、確認用の版(dist-debug/)を入れます。
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackage } from '@electron/asar';
import * as ResEdit from 'resedit';

const R = join(dirname(fileURLToPath(import.meta.url)), '..'),
  SHA = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3';
const [out, zip] = process.argv.slice(2).map((p) => resolve(p));
const pkg = JSON.parse(readFileSync(join(R, 'package.json')));
if (createHash('sha256').update(readFileSync(zip)).digest('hex') !== SHA)
  throw new Error('Electron の zip のハッシュが、公式の値と違います');
const dir = join(out, 'WAGURAI'),
  stage = join(out, 'app-src');
for (const d of [dir, stage]) rmSync(d, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
mkdirSync(stage);
execFileSync('unzip', ['-q', zip, '-d', dir]);
rmSync(join(dir, 'resources/default_app.asar'), { force: true });
// 日本語と英語のほかの言語ファイルは使わないため、外します
execFileSync('find', [join(dir, 'locales'), '-type', 'f', '!', '-name', 'ja.pak', '!', '-name', 'en-US.pak', '-delete']);
cpSync(join(R, process.argv.includes('--debug') ? 'dist-debug' : 'dist'), join(stage, 'dist'), { recursive: true });
cpSync(join(R, 'electron'), join(stage, 'electron'), { recursive: true });
writeFileSync(
  join(stage, 'package.json'),
  JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, main: pkg.main }),
);
await createPackage(stage, join(dir, 'resources/app.asar'));
rmSync(stage, { recursive: true });
cpSync(join(R, 'dist/LICENSES.txt'), join(dir, 'LICENSES.game.txt'));
const exe = join(dir, 'WAGURAI.exe');
renameSync(join(dir, 'electron.exe'), exe);
const bin = ResEdit.NtExecutable.from(readFileSync(exe)),
  res = ResEdit.NtExecutableResource.from(bin),
  ico = ResEdit.Data.IconFile.from(readFileSync(join(R, 'electron/icon.ico')));
for (const g of ResEdit.Resource.IconGroupEntry.fromEntries(res.entries))
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    g.id,
    g.lang,
    ico.icons.map((i) => i.data),
  );
const v = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0],
  lang = v.getAllLanguagesForStringValues()[0],
  [a, b, c] = pkg.version.split('.').map(Number);
v.setFileVersion(a, b, c, 0, lang.lang);
v.setProductVersion(a, b, c, 0, lang.lang);
v.setStringValues(lang, {
  ProductName: '環喰 WAGURAI',
  FileDescription: '環喰 WAGURAI',
  CompanyName: pkg.author,
  OriginalFilename: 'WAGURAI.exe',
  InternalName: 'WAGURAI',
  LegalCopyright: '',
});
v.outputToResourceEntries(res.entries);
res.outputResource(bin);
writeFileSync(exe, Buffer.from(bin.generate()));
let has = true;
try {
  execFileSync('makensis', ['-VERSION'], { stdio: 'ignore' });
} catch {
  has = false;
}
if (has && !process.argv.includes('--folder')) {
  const nsi = join(out, 'one.nsi'),
    one = join(out, 'WAGURAI.exe'); // 中身ごとに置き場所を分け、更新しても古い版と混ざらないようにします
  const id = `${pkg.version}-${createHash('sha256')
    .update(readFileSync(join(dir, 'resources/app.asar')))
    .digest('hex')
    .slice(0, 8)}`;
  writeFileSync(
    nsi,
    `\ufeffUnicode true
Name "WAGURAI"
OutFile "${one}"
Icon "${join(R, 'electron/icon.ico')}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
AutoCloseWindow true
ShowInstDetails nevershow
Caption "環喰 WAGURAI"
SubCaption 3 " 最初の1回だけ、準備をしています"
InstallDir "$LOCALAPPDATA\\WAGURAI\\${id}"
Page instfiles
Function .onInit
  IfFileExists "$INSTDIR\\ready" 0 go
    Exec '"$INSTDIR\\WAGURAI.exe"'
    Quit
  go:
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  File /r "${dir}/*"
  FileOpen $0 "$INSTDIR\\ready" w
  FileClose $0
  Exec '"$INSTDIR\\WAGURAI.exe"'
SectionEnd
`,
  );
  execFileSync('makensis', ['-V2', nsi], { stdio: 'inherit' });
  rmSync(nsi);
  console.log(`1つの exe: ${one} ${(statSync(one).size / 1e6).toFixed(0)}MB`);
}
console.log(`フォルダ版: ${dir} ${existsSync(exe) ? 'できました' : '失敗'}`);
