import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const STAGE_DIR = path.join(ROOT_DIR, '_electron_build');
const RELEASE_DIR = path.join(ROOT_DIR, 'release');

const modeArg = (process.argv[2] || 'universal').toLowerCase();
const isModern = modeArg === 'modern';
const noSignEdit = process.argv.includes('--no-sign-edit');
const stagePhase = process.argv.includes('--write-config-only');
const checkInstalledPhase = process.argv.includes('--check-installed');
const checkNodePhase = process.argv.includes('--check-node');
const tailLogPhase = process.argv.includes('--tail-log');

function fail(message) {
  console.error(`[ERROR] ${message}`);
  process.exit(1);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function copyDir(src, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

function checkNodeVersion() {
  const parts = String(process.versions.node || '0.0.0').split('.').map(Number);
  const maj = parts[0] || 0;
  const min = parts[1] || 0;
  const ok = (maj === 20 && min >= 19) || (maj === 22 && min >= 12) || maj > 22;
  process.exit(ok ? 0 : 1);
}

function tailLog() {
  const logPath = process.env.LOG_FILE || path.join(ROOT_DIR, 'build-windows.log');
  if (!fs.existsSync(logPath)) {
    console.log('(No se encontro build-windows.log)');
    process.exit(0);
  }
  const lines = fs.readFileSync(logPath, 'utf8').split(/\r?\n/);
  console.log(lines.slice(-35).join('\n'));
  process.exit(0);
}

function checkInstalled() {
  const electronPkgPath = path.join(STAGE_DIR, 'node_modules', 'electron', 'package.json');
  const ebPkgPath = path.join(STAGE_DIR, 'node_modules', 'electron-builder', 'package.json');
  const ebBinPath = path.join(
    STAGE_DIR,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
  );
  const electronExePath = path.join(STAGE_DIR, 'node_modules', 'electron', 'dist', 'electron.exe');

  if (!fs.existsSync(electronPkgPath) || !fs.existsSync(ebPkgPath) || !fs.existsSync(ebBinPath)) {
    process.exit(1);
  }
  if (process.platform === 'win32' && !fs.existsSync(electronExePath)) {
    process.exit(1);
  }

  const electronPkg = readJson(electronPkgPath);
  const ver = String(electronPkg.version || '');
  const major = parseInt(ver.split('.')[0], 10);
  if (Number.isNaN(major)) {
    process.exit(1);
  }

  // universal requires Electron 22.x (last branch with Windows 7/8 support)
  if (!isModern && major !== 22) {
    process.exit(1);
  }
  // modern expects Electron >= 23
  if (isModern && major <= 22) {
    process.exit(1);
  }

  console.log(`Cache OK: Electron v${ver} (${isModern ? 'modern' : 'universal'}).`);
  process.exit(0);
}

function prepareFiles() {
  const distDir = path.join(ROOT_DIR, 'dist');
  const electronDir = path.join(ROOT_DIR, 'electron');
  const iconFile = path.join(ROOT_DIR, 'public', 'pwa-512x512.png');

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    fail('No se encontro dist/index.html. Ejecuta npm run build primero.');
  }
  if (!fs.existsSync(path.join(electronDir, 'main.cjs'))) {
    fail('No se encontro electron/main.cjs.');
  }
  if (!fs.existsSync(iconFile)) {
    fail('No se encontro public/pwa-512x512.png.');
  }

  fs.mkdirSync(STAGE_DIR, { recursive: true });
  fs.mkdirSync(RELEASE_DIR, { recursive: true });

  console.log('Copiando archivos compilados a _electron_build...');
  copyDir(distDir, path.join(STAGE_DIR, 'dist'));
  copyDir(electronDir, path.join(STAGE_DIR, 'electron'));

  const stagePublic = path.join(STAGE_DIR, 'public');
  fs.mkdirSync(stagePublic, { recursive: true });
  fs.copyFileSync(iconFile, path.join(stagePublic, 'pwa-512x512.png'));

  // Minimal package.json WITHOUT heavy web dependencies or "type": "module"
  // Keeps app.asar tiny, avoids npm peer-dep conflicts, and prevents electron-builder hangs
  const stagePkg = {
    name: 'chatarraapp-desktop',
    productName: 'ChatarraApp',
    version: '1.0.0',
    description: 'ChatarraApp - Gestion local de reciclaje, bascula y cierre diario',
    author: 'ChatarraApp',
    private: true,
    main: 'electron/main.cjs',
  };

  writeJson(path.join(STAGE_DIR, 'package.json'), stagePkg);
  console.log('Carpeta _electron_build preparada correctamente.');
}

function writeBuilderConfig() {
  const electronPkgPath = path.join(STAGE_DIR, 'node_modules', 'electron', 'package.json');
  if (!fs.existsSync(electronPkgPath)) {
    fail('No se encontro electron instalado en _electron_build/node_modules/electron.');
  }

  const electronPkg = readJson(electronPkgPath);
  const electronVersion = String(electronPkg.version || '').trim();
  if (!electronVersion) {
    fail('No se pudo leer la version de Electron instalada.');
  }

  const winConfig = {
    signAndEditExecutable: !noSignEdit,
    target: [
      {
        target: 'nsis',
        arch: isModern ? ['x64'] : ['x64', 'ia32'],
      },
    ],
    artifactName: '${productName}-Setup-${version}-${arch}.${ext}',
  };

  // Omit icon during --no-sign-edit fallback so winCodeSign/rcedit is never invoked
  if (!noSignEdit) {
    winConfig.icon = 'public/pwa-512x512.png';
  }

  const config = {
    appId: 'com.chatarraapp.local',
    productName: 'ChatarraApp',
    copyright: 'ChatarraApp',
    electronVersion,
    directories: {
      output: '../release',
    },
    files: [
      'dist/**/*',
      'electron/**/*',
      'public/pwa-512x512.png',
      'package.json',
    ],
    compression: 'normal',
    asar: true,
    win: winConfig,
    nsis: {
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: 'ChatarraApp',
      runAfterFinish: true,
      deleteAppDataOnUninstall: false,
    },
  };

  writeJson(path.join(STAGE_DIR, 'electron-builder.json'), config);
  console.log(
    `Configuracion electron-builder lista (Electron v${electronVersion}, modo=${isModern ? 'moderno x64' : 'universal x64+ia32'}, signAndEdit=${!noSignEdit}).`
  );
}

if (checkNodePhase) {
  checkNodeVersion();
} else if (tailLogPhase) {
  tailLog();
} else if (checkInstalledPhase) {
  checkInstalled();
} else if (stagePhase) {
  writeBuilderConfig();
} else {
  prepareFiles();
}
