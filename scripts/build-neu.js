import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { zipSync } from 'fflate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const appSlug = String(pkg.name || 'app').replace(/[^a-zA-Z0-9._-]+/g, '-');
const version = String(pkg.version || '0.1.0');

const distDir = path.join(rootDir, 'dist');
const neuDir = path.join(rootDir, 'neutralino-build');
const resourcesDir = path.join(neuDir, 'resources');
const neuJsBackupPath = path.join(neuDir, '.neutralino-client-backup.js');
const existingNeuJs = path.join(resourcesDir, 'js', 'neutralino.js');

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function collectZipEntries(baseDir, currentDir, outMap) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectZipEntries(baseDir, fullPath, outMap);
    } else {
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      // Never pack any .zip archive inside our final portable zip
      if (!rel.toLowerCase().endsWith('.zip')) {
        outMap[rel] = new Uint8Array(fs.readFileSync(fullPath));
      }
    }
  }
}

console.log(`[Neutralino Build] Preparing ${appSlug} v${version}...`);

execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

if (fs.existsSync(existingNeuJs)) {
  fs.copyFileSync(existingNeuJs, neuJsBackupPath);
}

fs.rmSync(resourcesDir, { recursive: true, force: true });
copyDirRecursive(distDir, resourcesDir);

// Restore /js/neutralino.js
const jsTargetDir = path.join(resourcesDir, 'js');
fs.mkdirSync(jsTargetDir, { recursive: true });
if (fs.existsSync(neuJsBackupPath)) {
  fs.copyFileSync(neuJsBackupPath, path.join(jsTargetDir, 'neutralino.js'));
  fs.rmSync(neuJsBackupPath, { force: true });
}

// Strip PWA artifacts inside Neutralino resources
for (const entryName of fs.readdirSync(resourcesDir)) {
  if (
    entryName === 'sw.js' ||
    entryName === 'registerSW.js' ||
    entryName.startsWith('manifest.') ||
    entryName.startsWith('workbox-')
  ) {
    fs.rmSync(path.join(resourcesDir, entryName), { recursive: true, force: true });
  }
}

// Inject Neutralino client script into resources/index.html
const indexHtmlPath = path.join(resourcesDir, 'index.html');
if (fs.existsSync(indexHtmlPath)) {
  let html = fs.readFileSync(indexHtmlPath, 'utf8');
  if (!html.includes('/js/neutralino.js')) {
    html = html.replace('</head>', '  <script src="/js/neutralino.js"></script>\n  </head>');
    fs.writeFileSync(indexHtmlPath, html, 'utf8');
  }
}

// Ensure executable bit on bin/*
const binDir = path.join(neuDir, 'bin');
if (fs.existsSync(binDir)) {
  for (const binEntry of fs.readdirSync(binDir)) {
    const binPath = path.join(binDir, binEntry);
    if (fs.statSync(binPath).isFile()) {
      fs.chmodSync(binPath, 0o755);
    }
  }
}

const neuDistDir = path.join(neuDir, 'dist');
fs.rmSync(neuDistDir, { recursive: true, force: true });

execSync('npx --yes @neutralinojs/neu build --release', {
  cwd: neuDir,
  stdio: 'inherit',
});

fs.mkdirSync(neuDistDir, { recursive: true });
const neuConfigPath = path.join(neuDir, 'neutralino.config.json');
const neuConfig = fs.existsSync(neuConfigPath)
  ? JSON.parse(fs.readFileSync(neuConfigPath, 'utf8'))
  : {};
const binaryName = String(neuConfig.cli?.binaryName || appSlug);
const appDistDir = path.join(neuDistDir, binaryName);
const cliReleaseZip = path.join(neuDistDir, `${binaryName}-release.zip`);
const targetZip = path.join(neuDistDir, `${appSlug}-v${version}-neutralino.zip`);

if (fs.existsSync(cliReleaseZip)) {
  // Use Neutralino CLI's release zip directly (preserves POSIX permissions & avoids nested zip)
  if (path.resolve(cliReleaseZip) !== path.resolve(targetZip)) {
    fs.renameSync(cliReleaseZip, targetZip);
  }
  console.log(`[Neutralino Build] Prepared portable archive from CLI release zip: ${targetZip}`);
} else {
  const sourceDir = fs.existsSync(appDistDir) ? appDistDir : neuDistDir;
  const zipEntries = {};
  collectZipEntries(sourceDir, sourceDir, zipEntries);
  const zipped = zipSync(zipEntries, { level: 6 });
  fs.writeFileSync(targetZip, Buffer.from(zipped));
  console.log(`[Neutralino Build] Created portable archive: ${targetZip}`);
}

// Keep neutralino-build/dist clean with only the single release archive
for (const entry of fs.readdirSync(neuDistDir, { withFileTypes: true })) {
  const fullPath = path.join(neuDistDir, entry.name);
  if (path.resolve(fullPath) !== path.resolve(targetZip)) {
    fs.rmSync(fullPath, { recursive: true, force: true });
  }
}
