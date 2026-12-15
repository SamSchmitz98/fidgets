'use strict';
const path = require('path');
const {
  app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, nativeImage, desktopCapturer,
} = require('electron');

// Keep in sync with the registry in renderer.js. Order = cycle order.
const FIDGETS = [
  { id: 'ball', label: 'Bouncing ball' },
  { id: 'ship', label: 'Ship' },
  { id: 'pendulum', label: '3D pendulum' },
  { id: 'lens', label: 'Glass bubble' },
];

// Alt+Tab belongs to Windows and cannot be intercepted, so cycling uses
// Tab / Shift+Tab while the overlay is up, plus these global shortcuts.
const KEY_TOGGLE = 'Control+Alt+F';
const KEY_NEXT = 'Control+Alt+Right';
const KEY_PREV = 'Control+Alt+Left';

let win = null;
let tray = null;
let current = Math.max(0, FIDGETS.findIndex((f) => f.id === process.env.FIDGET_START));

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

// Launch-at-login settings. When run from source (`npm start`) the bare
// electron.exe would start with no app to load, so register it with the app
// folder as an argument.
function loginOptions() {
  return app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] };
}

function trayIcon() {
  // Drawn in code so there are no asset files: a filled teal circle.
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c);
      const i = (y * size + x) * 4;
      const a = d <= 6.5 ? 255 : d <= 7.5 ? Math.round(255 * (7.5 - d)) : 0;
      buf[i] = 0xc8; buf[i + 1] = 0xd0; buf[i + 2] = 0x20; buf[i + 3] = a; // BGRA
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function createWindow() {
  win = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  // Hide the overlay from screen capture so the glass bubble can film the
  // desktop underneath without seeing itself. (Screenshots won't include it.)
  win.setContentProtection(true);
  win.setMenuBarVisibility(false);
  if (process.env.FIDGET_DEBUG) {
    const log = (m) => require('fs').appendFileSync(process.env.FIDGET_DEBUG, m + '\n');
    log('main: window created, start=' + process.env.FIDGET_START);
    win.webContents.on('console-message', (_e, _level, msg) => log('[renderer] ' + msg));
    win.webContents.on('did-fail-load', (_e, code, desc) => log('did-fail-load ' + code + ' ' + desc));
    win.webContents.on('render-process-gone', (_e, d) => log('render-process-gone ' + d.reason));
    win.webContents.on('did-finish-load', () => log('did-finish-load'));
  }
  win.loadFile(path.join(__dirname, 'index.html'));
  // The first 'fidget' message can fire before the page has loaded; resend.
  win.webContents.once('did-finish-load', sendFidget);
  win.on('closed', () => { win = null; });
}

function sendFidget() {
  if (win) win.webContents.send('fidget', FIDGETS[current].id);
}

function showOverlay() {
  if (!win) return;
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  win.setBounds(display.bounds);
  sendFidget();
  win.show();
  win.setContentProtection(true);
  win.focus();
  win.webContents.send('shown');
  buildMenu();
}

function hideOverlay() {
  if (win && win.isVisible()) { win.webContents.send('hidden'); win.hide(); }
  buildMenu();
}

function toggleOverlay() {
  if (win && win.isVisible()) hideOverlay(); else showOverlay();
}

function select(i) {
  current = (i + FIDGETS.length) % FIDGETS.length;
  if (win && win.isVisible()) sendFidget(); else showOverlay();
  buildMenu();
}

function buildMenu() {
  const visible = !!(win && win.isVisible());
  const menu = Menu.buildFromTemplate([
    { label: visible ? 'Hide fidget' : 'Show fidget', click: toggleOverlay },
    { type: 'separator' },
    ...FIDGETS.map((f, i) => ({
      label: f.label,
      type: 'radio',
      checked: i === current,
      click: () => select(i),
    })),
    { type: 'separator' },
    {
      label: 'Start with Windows',
      type: 'checkbox',
      checked: app.getLoginItemSettings(loginOptions()).openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked, ...loginOptions() }),
    },
    { label: `Toggle: ${KEY_TOGGLE}`, enabled: false },
    { label: 'Quit', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

app.whenReady().then(() => {
  if (!gotLock) return; // a second copy is quitting; don't build a window
  createWindow();

  tray = new Tray(trayIcon());
  tray.setToolTip('Fidgets');
  tray.on('click', toggleOverlay);
  buildMenu();

  globalShortcut.register(KEY_TOGGLE, toggleOverlay);
  globalShortcut.register(KEY_NEXT, () => select(current + 1));
  globalShortcut.register(KEY_PREV, () => select(current - 1));

  ipcMain.handle('screen-source', async () => {
    if (!win) return null;
    const display = screen.getDisplayMatching(win.getBounds());
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const src = sources.find((s) => s.display_id === String(display.id)) || sources[0];
    if (!src) return null;
    return {
      id: src.id,
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor),
    };
  });
  ipcMain.on('hide', hideOverlay);
  ipcMain.on('cycle', (_e, dir) => select(current + (dir < 0 ? -1 : 1)));

  showOverlay();
});

app.on('second-instance', showOverlay);
app.on('will-quit', () => globalShortcut.unregisterAll());
// Live in the tray: closing the overlay must not quit the app.
app.on('window-all-closed', () => {});
