/** dist/ を配る、小さなサーバーです。使い方: node tools/serve.mjs [ポート] */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const D = join(dirname(fileURLToPath(import.meta.url)), '../dist');
const T = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.ogg': 'audio/ogg',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};
/** サーバーを始めます。@param {number} port ポート @returns {Promise<import('node:http').Server>} */
export const serve = (port) =>
  new Promise((ok) => {
    const s = createServer(async (q, r) => {
      const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
      try {
        const b = await readFile(join(D, p === '/' ? 'index.html' : p));
        r.writeHead(200, { 'content-type': T[extname(p)] || 'text/html' });
        r.end(b);
      } catch {
        r.writeHead(404);
        r.end();
      }
    }).listen(port, '127.0.0.1', () => ok(s));
  });
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await serve(+(process.argv[2] || 8123));
  console.log(`http://127.0.0.1:${process.argv[2] || 8123}/`);
}
