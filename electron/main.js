const path = require('path');
const { app, BrowserWindow } = require('electron');
const { startServer } = require('../src/server');

let mainWindow = null;
let serverHandle = null;

async function createMainWindow() {
  if (!serverHandle) {
    serverHandle = await startServer({ port: 0 });
  }

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 1100,
    minHeight: 760,
    autoHideMenuBar: true,
    title: 'Acorn Ledger',
    backgroundColor: '#f7efe2',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(`http://${serverHandle.host}:${serverHandle.port}`);
}

app.whenReady().then(async () => {
  await createMainWindow();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  if (serverHandle?.server) {
    await new Promise((resolve) => serverHandle.server.close(resolve));
  }
});
