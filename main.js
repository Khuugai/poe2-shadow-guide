const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const { follow } = require('./tail');
const { initUpdater } = require('./updater');

const expand = p => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);
// The page may only look at or read the game's Client.txt.
const isLog = p => typeof p === 'string' && /[\\/]Client\.txt$/i.test(p);

let win;
const tails = new Map();
let nextId = 1;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 900, backgroundColor: '#0b0c0f', autoHideMenuBar: true,
    title: 'POE2 Shadow Guide',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  // Links open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
}

ipcMain.handle('exists', (_e, p) => isLog(p) && fs.existsSync(expand(p)));
ipcMain.handle('platform', () => process.platform);

// Ask Windows where the running game is installed.
ipcMain.handle('running-game', () => new Promise(res => {
  if (process.platform !== 'win32') return res('');
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    'Get-Process -Name PathOfExile* -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path'],
    { timeout: 8000, windowsHide: true }, (err, out) => res(err ? '' : String(out || '').trim()));
}));

ipcMain.handle('pick-folder', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Pick your Path of Exile 2 folder (the one with the logs folder)',
    properties: ['openDirectory'],
    defaultPath: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile 2',
  });
  if (r.canceled || !r.filePaths[0]) return '';
  let d = r.filePaths[0];
  if (/[\\/]logs$/i.test(d)) d = path.dirname(d); // they picked the logs folder itself
  return d;
});

ipcMain.handle('tail-start', (e, p) => {
  if (!isLog(p)) throw new Error('Only Client.txt can be read');
  const id = nextId++;
  const t = follow(expand(p));
  const send = (...a) => { if (!e.sender.isDestroyed()) e.sender.send(...a); };
  t.on('data', d => send('tail-data', id, d));
  t.on('error', err => send('tail-error', id, err.message));
  t.on('exit', code => { tails.delete(id); send('tail-exit', id, code); });
  tails.set(id, t);
  return id;
});
ipcMain.handle('tail-stop', (_e, id) => { const t = tails.get(id); if (t) { t.stop(); tails.delete(id); } });

app.whenReady().then(() => { createWindow(); initUpdater(win); });
app.on('window-all-closed', () => { for (const t of tails.values()) t.stop(); app.quit(); });
