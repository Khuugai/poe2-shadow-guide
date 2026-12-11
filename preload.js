// Gives the guide page the same small "desktop" API it uses inside the Claude
// desktop app, backed by Electron. The page itself is unchanged.
const { contextBridge, ipcRenderer } = require('electron');

const listeners = new Map(); // id -> {data:[], error:[], exit:[]}
const fire = (id, kind, v) => { const l = listeners.get(id); if (l) l[kind].forEach(f => { try { f(v); } catch (e) {} }); };
ipcRenderer.on('tail-data', (_e, id, d) => fire(id, 'data', d));
ipcRenderer.on('tail-error', (_e, id, m) => fire(id, 'error', new Error(m)));
ipcRenderer.on('tail-exit', (_e, id, c) => { fire(id, 'exit', c); listeners.delete(id); });

// Pull the file path out of the Get-Content / tail command the page builds.
function logPathFrom(args) {
  const s = (args || []).join(' ');
  const m = s.match(/-LiteralPath '((?:[^']|'')+)'/);
  if (m) return m[1].replace(/''/g, "'");
  return (args || [])[args.length - 1];
}

function spawn(_cmd, args) {
  const l = { data: [], error: [], exit: [] };
  let id = null, killed = false;
  const proc = {
    stdout: { on: (ev, f) => { if (ev === 'data') l.data.push(f); } },
    on: (ev, f) => { if (l[ev]) l[ev].push(f); },
    kill: async () => { killed = true; if (id != null) { listeners.delete(id); await ipcRenderer.invoke('tail-stop', id); } },
  };
  ipcRenderer.invoke('tail-start', logPathFrom(args)).then(i => {
    id = i;
    if (killed) return ipcRenderer.invoke('tail-stop', i);
    listeners.set(i, l);
  }).catch(e => { l.error.forEach(f => f(e)); l.exit.forEach(f => f(1)); });
  return proc;
}

const desktop = {
  fs: { exists: p => ipcRenderer.invoke('exists', p) },
  os: { platform: () => ipcRenderer.invoke('platform') },
  permissions: { state: async () => 'granted', request: async n => Object.fromEntries((n || []).map(k => [k, 'granted'])) },
  childProcess: {
    // The only command the page runs is the "where is the running game" lookup.
    exec: async () => ({ stdout: await ipcRenderer.invoke('running-game'), stderr: '' }),
    spawn,
  },
  app: { dock: { setIcon: async () => {} } },
};

contextBridge.exposeInMainWorld('claude', { use: async name => (name === 'desktop' ? desktop : null) });

// Add a "Browse…" folder picker next to the install-folder box.
window.addEventListener('DOMContentLoaded', () => {
  const use = document.getElementById('gsave'), box = document.getElementById('gdir');
  if (!use || !box) return;
  const b = document.createElement('button');
  b.className = 'btn'; b.textContent = 'Browse…'; b.type = 'button';
  b.onclick = async () => { const d = await ipcRenderer.invoke('pick-folder'); if (d) { box.value = d; use.click(); } };
  use.after(b);
});
