'use strict';
const path = require('path');
const { app, BrowserWindow, Menu, ipcMain } = require('electron');

let mainWindow = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  Menu.setApplicationMenu(null);

  function createWindow() {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 800,
      minHeight: 600,
      fullscreen: true,
      show: false,
      backgroundColor: '#0b1020',
      title: 'Bingo Caller',
      autoHideMenuBar: true,
      icon: path.join(__dirname, '..', 'build', 'icon.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        autoplayPolicy: 'no-user-gesture-required',
      },
    });
    mainWindow.setMenuBarVisibility(false);

    mainWindow.once('ready-to-show', () => mainWindow.show());
    mainWindow.on('closed', () => { mainWindow = null; });

    const wc = mainWindow.webContents;
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));

    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const key = input.key;
      const ctrl = input.control || input.meta;

      if (key === 'F11') {
        event.preventDefault();
        if (!input.isAutoRepeat) toggleFullscreen();
      } else if (ctrl && input.shift && key.toLowerCase() === 'i') {
        if (!app.isPackaged) {
          event.preventDefault();
          wc.toggleDevTools();
        }
      } else if ((ctrl && !input.shift && !input.alt && key.toLowerCase() === 'q') ||
                 (input.alt && key === 'F4')) {
        event.preventDefault();
        app.quit();
      }
    });

    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  }

  function toggleFullscreen() {
    if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
    return mainWindow ? mainWindow.isFullScreen() : false;
  }

  ipcMain.handle('toggle-fullscreen', () => toggleFullscreen());
  ipcMain.handle('exit-fullscreen', () => {
    if (mainWindow && mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
    return mainWindow ? mainWindow.isFullScreen() : false;
  });
  ipcMain.handle('is-fullscreen', () => (mainWindow ? mainWindow.isFullScreen() : false));
  ipcMain.handle('quit', () => { app.quit(); });

  app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => app.quit());
}
