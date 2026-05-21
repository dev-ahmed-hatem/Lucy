// Electron main process for Lucy.
//
// Responsibilities:
//   1. Spawn the Python FastAPI backend as a sidecar on http://127.0.0.1:8765.
//   2. Wait for backend /healthz to respond, then open the renderer window.
//   3. In dev, load the Vite dev server (http://localhost:5173).
//      In production, load the built renderer from disk.
//   4. Cleanly terminate the Python sidecar on app quit.

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');

// Hide the native menu bar entirely — Lucy ships a custom titlebar.
Menu.setApplicationMenu(null);

const isDev = !app.isPackaged;
const BACKEND_PORT = 8765;
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

let mainWindow = null;
let splashWindow = null;
let backendProcess = null;

const MIN_SPLASH_MS = 1200;   // never flash shorter than this — even if the backend is already up
const MAX_BACKEND_WAIT_MS = 8000;  // open the main window after this regardless

function spawnBackend() {
  let cmd, args, cwd;

  if (isDev) {
    // Dev: run uvicorn against the local venv with hot-reload
    cwd = path.resolve(__dirname, '..', 'backend');
    cmd = process.env.LUCY_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
    args = [
      '-m', 'uvicorn',
      'app.main:app',
      '--host', '127.0.0.1',
      '--port', String(BACKEND_PORT),
      '--reload',
    ];
  } else {
    // Packaged: run the PyInstaller-frozen exe shipped under extraResources
    const exeName = process.platform === 'win32' ? 'lucy-backend.exe' : 'lucy-backend';
    cmd = path.join(process.resourcesPath, 'backend', exeName);
    args = [];
    cwd = path.dirname(cmd);
  }

  console.log(`[lucy] spawning backend: ${cmd} ${args.join(' ')} (cwd=${cwd})`);
  backendProcess = spawn(cmd, args, {
    cwd,
    env: {
      ...process.env,
      PYTHONUNBUFFERED: '1',
      LUCY_BACKEND_PORT: String(BACKEND_PORT),
    },
    stdio: 'inherit',
    windowsHide: true,    // belt-and-suspenders: even if the exe wasn't built with console=False, no flash
  });

  backendProcess.on('exit', (code, signal) => {
    console.log(`[lucy] backend exited code=${code} signal=${signal}`);
    backendProcess = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('backend:exit', { code, signal });
    }
  });
}

function pingBackend() {
  return new Promise((resolve) => {
    const req = http.get(`${BACKEND_URL}/healthz`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => { req.destroy(); resolve(false); });
  });
}

async function waitForBackend(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await pingBackend()) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function createSplash() {
  splashWindow = new BrowserWindow({
    width: 520,
    height: 340,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    movable: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    hasShadow: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  splashWindow.setMenu(null);
  // In dev, Vite serves `public/*` directly; in packaged builds it's been
  // copied to `dist/*`. Load from wherever the file actually exists.
  const splashHtml = isDev
    ? path.join(__dirname, '..', 'renderer', 'public', 'splash.html')
    : path.join(__dirname, '..', 'renderer', 'dist', 'splash.html');
  await splashWindow.loadFile(splashHtml);
  splashWindow.show();
  return splashWindow;
}

async function setSplashStatus(text) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  try {
    await splashWindow.webContents.executeJavaScript(
      `window.lucySplash && window.lucySplash.setStatus(${JSON.stringify(text)})`,
      true,
    );
  } catch { /* splash may have closed mid-call */ }
}

async function fadeOutAndCloseSplash() {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  try {
    await splashWindow.webContents.executeJavaScript(
      'window.lucySplash && window.lucySplash.fadeOut ? window.lucySplash.fadeOut() : null',
      true,
    );
  } catch { /* ignore */ }
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
  splashWindow = null;
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Lucy',
    backgroundColor: '#07070a',  // matches body bg in styles.css to avoid white flash
    show: false,                 // wait for ready-to-show so we can cross-fade with splash
    frame: false,                // custom titlebar lives in the renderer (TitleBar.tsx)
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Start maximized. Calling .maximize() before .show() means the user
  // never sees the un-maximized window pop in.
  mainWindow.maximize();

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Push maximize state changes to the renderer so the titlebar can swap
  // between the maximize and restore icons.
  const sendMaximizeState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('window:maximize-changed', mainWindow.isMaximized());
  };
  mainWindow.on('maximize', sendMaximizeState);
  mainWindow.on('unmaximize', sendMaximizeState);

  // Reveal the main window only after both the page is renderable AND we've
  // finished fading the splash out. Avoids the brief white flash that Electron
  // shows when a window appears before paint.
  mainWindow.once('ready-to-show', async () => {
    await fadeOutAndCloseSplash();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
  });

  if (isDev) {
    await mainWindow.loadURL('http://localhost:5173');
  } else {
    await mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'dist', 'index.html'));
  }
}

// ── IPC: native folder picker ──────────────────────────────────────────────
// The renderer's Settings page calls window.lucy.pickFolder() to open a real
// OS folder dialog. We return the chosen path string, or null on cancel.
ipcMain.handle('lucy:pick-folder', async (_evt, opts) => {
  const { title, defaultPath } = opts || {};
  const result = await dialog.showOpenDialog(mainWindow || undefined, {
    title: title || 'Choose a folder',
    defaultPath: defaultPath || undefined,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths?.length) return null;
  return result.filePaths[0];
});

// ── IPC: window controls (custom titlebar in the renderer drives these) ────
ipcMain.handle('lucy:window:minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
});
ipcMain.handle('lucy:window:toggle-maximize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});
ipcMain.handle('lucy:window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});
ipcMain.handle('lucy:window:is-maximized', () => {
  return !!(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMaximized());
});

app.whenReady().then(async () => {
  // Splash shows immediately; backend boots in parallel.
  await createSplash();
  spawnBackend();
  setSplashStatus('Warming up Lucy…');

  // Wait for the backend to come up AND for the minimum splash display window
  // to elapse. Whichever takes longer wins. If the backend never answers
  // within MAX_BACKEND_WAIT_MS, we open the main window anyway — the in-app
  // BackendError card will explain what's broken.
  const [backendUp] = await Promise.all([
    waitForBackend(MAX_BACKEND_WAIT_MS),
    new Promise((r) => setTimeout(r, MIN_SPLASH_MS)),
  ]);
  if (backendUp) {
    setSplashStatus('Ready');
  } else {
    setSplashStatus("Backend didn't answer — opening anyway…");
    await new Promise((r) => setTimeout(r, 600));
  }

  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (backendProcess && !backendProcess.killed) {
    console.log('[lucy] terminating backend');
    backendProcess.kill();
  }
});
