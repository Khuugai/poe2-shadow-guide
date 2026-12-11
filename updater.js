// Checks GitHub Releases for a newer version once at startup, downloads it in
// the background, and asks before restarting. Only the installed (NSIS) build
// can update itself; the portable .exe just skips this.
const { app, dialog } = require('electron');

function initUpdater(win) {
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) return;
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // if they say "Later", it installs on next quit
  autoUpdater.on('error', err => console.warn('update check failed:', err && err.message));
  autoUpdater.on('update-downloaded', async info => {
    const r = await dialog.showMessageBox(win, {
      type: 'info', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1,
      title: 'Update ready',
      message: `POE2 Shadow Guide ${info.version} is ready.`,
      detail: 'Restart to use the new version. Your place and ticks are kept.',
    });
    if (r.response === 0) autoUpdater.quitAndInstall();
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

module.exports = { initUpdater };
