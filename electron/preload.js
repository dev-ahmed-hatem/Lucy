// Preload script — exposes a minimal, typed-ish bridge to the renderer.
// Keep this surface small; the renderer talks to the Python backend over fetch().

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lucy', {
  backendUrl: 'http://127.0.0.1:8765',
  onBackendExit: (cb) => ipcRenderer.on('backend:exit', (_evt, data) => cb(data)),

  // Native folder picker — returns the chosen absolute path, or null on cancel.
  // Resolves to null when the renderer is loaded outside Electron (e.g. plain
  // browser dev), so the caller should gracefully fall back to text input.
  pickFolder: async (opts) => {
    try {
      return await ipcRenderer.invoke('lucy:pick-folder', opts || {});
    } catch {
      return null;
    }
  },
});
