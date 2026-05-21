// Bridge between the installer's renderer and main. Same pattern as Lucy's
// main app — single `window.installer` namespace, all calls go through
// ipcRenderer.invoke (or ipcRenderer.on for streaming progress).

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('installer', {
  version: () => ipcRenderer.invoke('installer:version'),
  defaultDir: () => ipcRenderer.invoke('installer:default-dir'),
  pickFolder: (opts) => ipcRenderer.invoke('installer:pick-folder', opts || {}),
  freeDisk: (targetPath) => ipcRenderer.invoke('installer:free-disk', targetPath),

  run: (opts) => ipcRenderer.invoke('installer:run', opts),
  onProgress: (cb) => {
    const handler = (_evt, payload) => cb(payload);
    ipcRenderer.on('installer:progress', handler);
    return () => ipcRenderer.removeListener('installer:progress', handler);
  },

  launchApp: (targetDir) => ipcRenderer.invoke('installer:launch-app', targetDir),
  quit: () => ipcRenderer.invoke('installer:quit'),

  window: {
    close: () => ipcRenderer.invoke('installer:window:close'),
  },
});
