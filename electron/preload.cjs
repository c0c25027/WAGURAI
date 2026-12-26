/** 画面側に、「やめる」の機能だけを渡します。 */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wagurai', { quit: () => ipcRenderer.send('quit') });
