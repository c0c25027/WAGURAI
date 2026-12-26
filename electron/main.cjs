/** Windows 版の入口です。遊べる形(dist/)を、専用の app:// から読みこんで表示します。 */
const { app, BrowserWindow, ipcMain, protocol, session, Menu } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ogg': 'audio/ogg',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};

/** ウィンドウと、ファイルの配信を受け持つクラスです。 */
class Shell {
  /** @param {string} root dist の場所 */
  constructor(root) {
    this.root = path.resolve(root);
    this.win = null;
  }

  /**
   * app:// の要求に、dist の中のファイルを返します。dist の外は返しません。
   * @param {Request} req 要求 @returns {Promise<Response>} 応答
   */
  async serve(req) {
    try {
      const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html',
        file = path.resolve(this.root, rel);
      if (!file.startsWith(this.root + path.sep)) return new Response('', { status: 403 });
      return new Response(await readFile(file), { headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' } });
    } catch {
      return new Response('', { status: 404 });
    }
  }

  /** ウィンドウを開きます。F11 と Alt+Enter で全画面を切り替えます。 */
  open() {
    const test = process.env.WAGURAI_SMOKE;
    this.win = new BrowserWindow({
      width: 1600,
      height: 900,
      minWidth: 960,
      minHeight: 540,
      fullscreen: !test,
      show: false,
      backgroundColor: '#05060c',
      title: '環喰 WAGURAI',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        autoplayPolicy: 'no-user-gesture-required',
        devTools: !app.isPackaged,
      },
    });
    const w = this.win,
      c = w.webContents;
    w.once('ready-to-show', () => w.show());
    w.on('page-title-updated', (e) => e.preventDefault());
    c.setWindowOpenHandler(() => ({ action: 'deny' }));
    c.on('will-navigate', (e) => e.preventDefault());
    c.on('before-input-event', (e, i) => {
      if (i.type === 'keyDown' && !i.isAutoRepeat && (i.key === 'F11' || (i.key === 'Enter' && i.alt))) {
        e.preventDefault();
        w.setFullScreen(!w.isFullScreen());
      }
    });
    if (test) this._smoke(test);
    w.loadURL('app://wagurai/' + (test ? 'index.html?auto=1&q=low' : 'index.html'));
  }

  /** 起動の確認用です。環境変数 WAGURAI_SMOKE があるときだけ、数秒遊んだ画像と状態を書き出して終わります。@param {string} out 出力先(拡張子なし) */
  _smoke(out) {
    const fs = require('node:fs'),
      log = [];
    this.win.webContents.on('console-message', (e) => log.push(e.message));
    this.win.webContents.on('render-process-gone', (e, d) => {
      fs.writeFileSync(out + '.json', JSON.stringify({ gone: d, log }));
      app.exit(2);
    });
    setTimeout(async () => {
      try {
        const s = await this.win.webContents.executeJavaScript(
          '({ready:!!window.__ready,state:window.__app?.state,time:window.__app?.game?.time,shell:!!window.wagurai,audio:window.__app?.audio?.ctx?.state})',
        );
        const im = await this.win.webContents.capturePage();
        fs.writeFileSync(out + '.png', im.toPNG());
        fs.writeFileSync(out + '.json', JSON.stringify({ ...s, log }));
        app.exit(0);
      } catch (e) {
        fs.writeFileSync(out + '.json', JSON.stringify({ error: String(e), log }));
        app.exit(1);
      }
    }, 15000);
  }
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
// ノートパソコンなどで、性能の高い GPU を優先して使います
app.commandLine.appendSwitch('force_high_performance_gpu');
// ゲームは通信を使わないため、裏での部品や辞書の取得を止めます
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  const shell = new Shell(path.join(__dirname, '..', 'dist'));
  app.on('second-instance', () => {
    if (shell.win) {
      if (shell.win.isMinimized()) shell.win.restore();
      shell.win.focus();
    }
  });
  app.on('window-all-closed', () => app.quit());
  ipcMain.on('quit', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', (q) => shell.serve(q));
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    shell.open();
  });
}
