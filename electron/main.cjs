const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const APP_URL = `http://${HOST}:${PORT}`;

let mainWindow = null;

async function startServer() {
  // server.mjs 是 ESM，Electron 主进程通过动态 import 启动它（listen 即生效）
  const serverUrl = pathToFileURL(path.join(__dirname, '..', 'server.mjs')).href;
  await import(serverUrl);
}

function waitForServer(timeoutMs = 12000) {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const poll = () => {
      const req = http.get(`${APP_URL}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve(true);
        scheduleNext();
      });
      req.on('error', scheduleNext);
      req.setTimeout(500, () => {
        req.destroy();
        scheduleNext();
      });
    };

    const scheduleNext = () => {
      if (Date.now() - startedAt > timeoutMs) return resolve(false);
      setTimeout(poll, 200);
    };

    poll();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: '题脉 · 理工科复习工作台',
    autoHideMenuBar: true,
    backgroundColor: '#f5f6f8',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadURL(APP_URL);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    await startServer();
    const ready = await waitForServer();
    if (!ready) {
      throw new Error(`本地服务未在 ${PORT} 端口启动`);
    }
    createWindow();
  } catch (error) {
    console.error('题脉启动失败:', error);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
