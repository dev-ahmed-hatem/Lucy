// Electron main process for Lucy.
//
// Responsibilities:
//   1. Spawn the Python FastAPI backend as a sidecar on http://127.0.0.1:8765.
//   2. Wait for backend /healthz to respond, then open the renderer window.
//   3. In dev, load the Vite dev server (http://localhost:5173).
//      In production, load the built renderer from disk.
//   4. Cleanly terminate the Python sidecar on app quit.

const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');

const isDev = !app.isPackaged;
const BACKEND_PORT = 8765;
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

let mainWindow = null;
let backendProcess = null;

function spawnBackend() {
  const cwd = isDev
    ? path.resolve(__dirname, '..', 'backend')
    : path.join(process.resourcesPath, 'backend');

  const pythonCmd = process.env.LUCY_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const args = [
    '-m', 'uvicorn',
    'app.main:app',
    '--host', '127.0.0.1',
    '--port', String(BACKEND_PORT),
  ];
  if (isDev) args.push('--reload');

  console.log(`[lucy] spawning backend: ${pythonCmd} ${args.join(' ')} (cwd=${cwd})`);
  backendProcess = spawn(pythonCmd, args, {
    cwd,
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
    stdio: 'inherit',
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

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Lucy',
    backgroundColor: '#0b0f17',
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

  if (isDev) {
    await mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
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

app.whenReady().then(async () => {
  spawnBackend();
  const up = await waitForBackend();
  if (!up) {
    console.error('[lucy] backend did not start within timeout');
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
