const { app, BrowserWindow, ipcMain, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

// =====================================================================
// Optimizaciones para PC de bajos recursos (Windows 7, 8, 8.1, 10 y 11)
// =====================================================================
// Reduce uso de RAM y evita pantallas negras/fallos en graficas integradas antiguas
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu-compositing');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('renderer-process-limit', '2');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');

// Una sola instancia abierta para ahorrar memoria RAM
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

let server = null;
let mainWindow = null;
let activeLocalUrl = null;

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function startLocalServer(preferredPort) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let decoded = '/';
      try {
        decoded = decodeURIComponent(urlPath);
      } catch {
        decoded = '/';
      }

      const relPath = decoded === '/' ? 'index.html' : decoded.replace(/^[/\\]+/, '');
      let filePath = path.resolve(DIST_DIR, relPath);

      // Verificacion estricta de limites del directorio dist
      const insideDist =
        filePath === DIST_DIR || filePath.startsWith(DIST_DIR + path.sep);

      if (!insideDist || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
      });

      const stream = fs.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(500);
          res.end('Error leyendo archivo local');
        }
      });
      stream.pipe(res);
    });

    srv.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && preferredPort !== 0) {
        startLocalServer(0).then(resolve, reject);
      } else {
        reject(err);
      }
    });

    srv.listen(preferredPort, '127.0.0.1', () => {
      const addr = srv.address();
      server = srv;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

async function createWindow() {
  // Puerto fijo 4173 para conservar siempre el mismo origen localStorage
  // (respalda automaticamente a un puerto libre si 4173 esta ocupado)
  const localUrl = await startLocalServer(4173);
  activeLocalUrl = localUrl;

  const iconPath = path.join(__dirname, '..', 'public', 'pwa-512x512.png');
  const hasIcon = fs.existsSync(iconPath);
  const preloadPath = path.join(__dirname, 'preload.cjs');

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 800,
    minHeight: 560,
    title: 'ChatarraApp',
    backgroundColor: '#0F172A',
    ...(hasIcon ? { icon: iconPath } : {}),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Abrir enlaces externos (WhatsApp Web, etc.) en el navegador del sistema
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(localUrl)) {
      return { action: 'allow' };
    }
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(localUrl)) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url);
      }
    }
  });

  await mainWindow.loadURL(localUrl);
}

ipcMain.on('app-quit', (event) => {
  const senderUrl = event.senderFrame?.url || '';
  if (activeLocalUrl && senderUrl && !senderUrl.startsWith(activeLocalUrl)) {
    return;
  }
  if (server) {
    server.close();
    server = null;
  }
  app.quit();
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(createWindow).catch((err) => {
  console.error('Error iniciando ChatarraApp:', err);
  app.quit();
});

app.on('window-all-closed', () => {
  if (server) {
    server.close();
    server = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
