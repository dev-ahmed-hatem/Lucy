// Preload script — exposes a minimal, typed-ish bridge to the renderer.
// Keep this surface small; the renderer talks to the Python backend over fetch().

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lucy', {
  backendUrl: 'http://127.0.0.1:8765',
  onBackendExit: (cb) => ipcRenderer.on('backend:exit', (_evt, data) => cb(data)),
});
