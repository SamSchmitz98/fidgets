'use strict';
const path = require('path');
const {
  app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, nativeImage,
} = require('electron');

// Keep in sync with the registry in renderer.js. Order = cycle order.
const FIDGETS = [
  { id: 'ball', label: 'Bouncing ball' },
  { id: 'ship', label: 'Asteroids ship' },
];

// Alt+Tab belongs to Windows and cannot be intercepted, so cycling uses
// Tab / Shift+Tab while the overlay is up, plus these global shortcuts.
const KEY_TOGGLE = 'Control+Alt+F';
const KEY_NEXT = 'Control+Alt+Right';
const KEY_PREV = 'Control+Alt+Left';

let win = null;
let tray = null;
let current = 0;

if (!app.requestSingleInstanceLock()) app.quit();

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
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'index.html'));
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
  win.focus();
  win.webContents.send('shown');
  buildMenu();
}

function hideOverlay() {
  if (win && win.isVisible()) win.hide();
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
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    { label: `Toggle: ${KEY_TOGGLE}`, enabled: false },
    { label: 'Quit', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

app.whenReady().then(() => {
  createWindow();

  tray = new Tray(trayIcon());
  tray.setToolTip('Fidgets');
  tray.on('click', toggleOverlay);
  buildMenu();

  globalShortcut.register(KEY_TOGGLE, toggleOverlay);
  globalShortcut.register(KEY_NEXT, () => select(current + 1));
  globalShortcut.register(KEY_PREV, () => select(current - 1));

  ipcMain.on('hide', hideOverlay);
  ipcMain.on('cycle', (_e, dir) => select(current + (dir < 0 ? -1 : 1)));

  showOverlay();
});

app.on('second-instance', showOverlay);
app.on('will-quit', () => globalShortcut.unregisterAll());
// Live in the tray: closing the overlay must not quit the app.
app.on('window-all-closed', () => {});
