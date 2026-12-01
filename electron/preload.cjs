'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const actionListeners = new Set();

ipcRenderer.on('bell:action', (_event, action) => {
  actionListeners.forEach((fn) => {
    try { fn(action); } catch (_err) {}
  });
});

contextBridge.exposeInMainWorld('bell', {
  isElectron: true,
  dev: process.env.BELL_DEV === '1',
  platform: process.platform,
  getInfo: () => ipcRenderer.invoke('bell:getInfo'),
  requestMic: () => ipcRenderer.invoke('bell:requestMic'),
  openMicSettings: () => ipcRenderer.invoke('bell:openMicSettings'),
  saveCSV: (csv, filename) => ipcRenderer.invoke('bell:saveCSV', { csv, filename }),
  revealData: () => ipcRenderer.invoke('bell:revealData'),
  setPanic: (on) => ipcRenderer.send('bell:setPanic', !!on),
  reportState: (state) => ipcRenderer.send('bell:reportState', state || {}),
  onAction: (callback) => {
    if (typeof callback !== 'function') return () => {};
    actionListeners.add(callback);
    return () => actionListeners.delete(callback);
  }
});
