// Electron main process for Lucy's custom installer.
//
// On launch: open a single frameless+transparent window (~640×440) that hosts
// the 5-screen renderer flow. IPC handlers expose the install actions to the
// renderer; the actual filesystem work lives in install.js.
//
// At build time, electron-builder bundles ../installer/resources/lucy-payload.zip
// alongside this script via `extraResources`. We extract it during the
// "Installing" step into the user's chosen install directory.

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

const install = require('./install.js');

Menu.setApplicationMenu(null);

let mainWindow = null;

const APP_VERSION = require('./package.json').version;

// Resolve the embedded payload regardless of whether we're running packaged
// (portable mode → resources next to the exe) or in dev (resources/ folder).
function payloadPath() {
  const packaged = path.join(process.resourcesPath, 'lucy-payload.zip');
  if (fs.existsSync(packaged)) return packaged;
  return path.join(__dirname, 'resources', 'lucy-payload.zip');
}

function defaultInstallDir() {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(local, 'Programs', 'Lucy');
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 640,
    height: 440,
    minWidth: 640,
    minHeight: 440,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: false,
    title: 'Lucy Setup',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());

  await mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

// ─── IPC ───────────────────────────────────────────────────────────────────

ipcMain.handle('installer:default-dir', () => defaultInstallDir());

ipcMain.handle('installer:version', () => APP_VERSION);

ipcMain.handle('installer:pick-folder', async (_evt, opts) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: opts?.title || 'Choose install location',
    defaultPath: opts?.defaultPath || defaultInstallDir(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths?.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('installer:free-disk', async (_evt, targetPath) => {
  try {
    // checkDiskSpace via shell — works on Windows without native deps.
    // For simplicity we just report a non-blocking estimate (skip if it fails).
    const { execSync } = require('node:child_process');
    const drive = path.parse(targetPath).root.replace(/\\$/, '');
    const out = execSync(`wmic logicaldisk where "DeviceID='${drive}'" get FreeSpace /value`, { encoding: 'utf-8' });
    const m = out.match(/FreeSpace=(\d+)/);
    if (m) return Math.round(Number(m[1]) / (1024 ** 3) * 10) / 10;  // GB, 1 decimal
  } catch { /* ignore */ }
  return null;
});

ipcMain.handle('installer:run', async (_evt, opts) => {
  const { targetDir, createDesktop, addToPath } = opts;
  const onProgress = (phase, percent, message) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('installer:progress', { phase, percent, message });
    }
  };
  try {
    await install.run({
      payloadPath: payloadPath(),
      targetDir,
      createDesktop,
      addToPath,
      version: APP_VERSION,
      onProgress,
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e?.stack || e?.message || e) };
  }
});

ipcMain.handle('installer:launch-app', (_evt, targetDir) => {
  const exe = path.join(targetDir, 'Lucy.exe');
  if (!fs.existsSync(exe)) return false;
  // Detached + unref so Lucy survives the installer exiting.
  const { spawn } = require('node:child_process');
  const child = spawn(exe, [], { detached: true, stdio: 'ignore' });
  child.unref();
  return true;
});

ipcMain.handle('installer:quit', () => app.quit());

// ─── Window controls (close only — no min/max on installer) ────────────────

ipcMain.handle('installer:window:close', () => mainWindow?.close());

// ─── Lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
