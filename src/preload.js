'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('fidgetHost', {
  hide: () => ipcRenderer.send('hide'),
  cycle: (dir) => ipcRenderer.send('cycle', dir),
  onFidget: (cb) => ipcRenderer.on('fidget', (_e, id) => cb(id)),
  screenSource: () => ipcRenderer.invoke('screen-source'),
  onHidden: (cb) => ipcRenderer.on('hidden', () => cb()),
  onShown: (cb) => ipcRenderer.on('shown', () => cb()),
});
