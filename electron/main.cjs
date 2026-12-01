'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  shell,
  systemPreferences
} = require('electron');

const IS_MAC = process.platform === 'darwin';
const IS_DEV = process.env.BELL_DEV === '1';

let mainWindow = null;
let panicMode = false;

function sendAction(action) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bell:action', action);
  }
}

function buildMenu() {
  if (panicMode) {
    const notesMenu = Menu.buildFromTemplate([
      ...(IS_MAC ? [{
        label: 'Notes',
        submenu: [
          { role: 'hide', label: 'Hide Notes' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          { role: 'quit', label: 'Quit Notes' }
        ]
      }] : []),
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
          { role: 'selectAll' }
        ]
      }
    ]);
    Menu.setApplicationMenu(notesMenu);
    return;
  }

  const template = [
    ...(IS_MAC ? [{
      label: app.name,
      submenu: [
        { label: 'About Bell', click: () => sendAction('about') },
        { type: 'separator' },
        { label: 'Office Hours…', accelerator: 'CmdOrCtrl+,', click: () => sendAction('settings') },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    {
      label: 'Practice',
      submenu: [
        { label: 'Record / Stop Take', accelerator: 'R', click: () => sendAction('take') },
        { label: 'Next Tape', click: () => sendAction('tape:next') },
        { type: 'separator' },
        { label: 'Field Manual (Ledger)', accelerator: 'CmdOrCtrl+L', click: () => sendAction('field-manual') },
        { label: 'Field Guide', click: () => sendAction('guide') },
        { label: 'Office Hours', accelerator: 'CmdOrCtrl+,', click: () => sendAction('settings') },
        { type: 'separator' },
        { label: 'Replay Arrival', click: () => sendAction('replay') }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        ...(IS_DEV ? [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }] : []),
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { role: 'close' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#0d0818',
    title: 'Bell',
    titleBarStyle: IS_MAC ? 'hiddenInset' : 'default',
    trafficLightPosition: IS_MAC ? { x: 16, y: 14 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  // Enforce zero external navigation or popups
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });

  // Strict local-only microphone permission handler
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media');
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'src', 'index.html'));
  if (IS_DEV) mainWindow.webContents.openDevTools({ mode: 'detach' });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('bell:getInfo', () => ({
  version: app.getVersion(),
  build: app.isPackaged ? `${process.platform} app` : `${process.platform} development`,
  platform: process.platform,
  packaged: app.isPackaged
}));

ipcMain.handle('bell:requestMic', async () => {
  if (IS_MAC && systemPreferences.askForMediaAccess) {
    return systemPreferences.askForMediaAccess('microphone');
  }
  return true;
});

ipcMain.handle('bell:openMicSettings', async () => {
  if (IS_MAC) {
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
    return { ok: true };
  }
  if (process.platform === 'win32') {
    await shell.openExternal('ms-settings:privacy-microphone');
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('bell:saveCSV', async (_event, payload) => {
  const csv = typeof payload?.csv === 'string' ? payload.csv : '';
  const defaultName = typeof payload?.filename === 'string' && payload.filename
    ? path.basename(payload.filename)
    : 'bell-ledger.csv';
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Bell Ledger',
    defaultPath: path.join(app.getPath('documents'), defaultName),
    filters: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(result.filePath, csv, 'utf8');
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('bell:revealData', async () => {
  shell.openPath(app.getPath('userData'));
  return { ok: true };
});

ipcMain.on('bell:setPanic', (_event, on) => {
  panicMode = !!on;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitle(panicMode ? 'Notes' : 'Bell');
  }
  buildMenu();
});

ipcMain.on('bell:reportState', () => {
  // Reserved for native menu synchronization & automated smoke hooks.
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (!IS_MAC) app.quit();
});
