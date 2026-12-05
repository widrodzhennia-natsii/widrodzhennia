import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function extractMajorMinor(rawVer) {
  const clean = String(rawVer || '').replace(/^[~^=<>v]+/, '').trim();
  const match = clean.match(/^(\d+)\.(\d+)/);
  return match ? `${match[1]}.${match[2]}` : null;
}

function readCargoVersions(cargoText) {
  const pkgVerMatch = cargoText.match(/\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m);
  const crates = {};
  const crateNames = [
    'tauri',
    'tauri-build',
    'tauri-plugin-fs',
    'tauri-plugin-dialog',
    'tauri-plugin-os',
    'tauri-plugin-shell',
  ];
  for (const name of crateNames) {
    const inlineMatch = cargoText.match(
      new RegExp(`^${name}\\s*=\\s*(?:"([^"]+)"|\\{[^}]*version\\s*=\\s*"([^"]+)")`, 'm')
    );
    if (inlineMatch) {
      crates[name] = inlineMatch[1] || inlineMatch[2];
    }
  }
  return { pkgVersion: pkgVerMatch?.[1] || '', crates };
}

async function checkRemoteExists(url, headers = {}) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(4500) });
    return res.ok;
  } catch {
    return null; // Offline or network unreachable
  }
}

async function main() {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const tauriConf = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), 'utf8')
  );
  const cargoText = fs.readFileSync(path.join(rootDir, 'src-tauri', 'Cargo.toml'), 'utf8');
  const { pkgVersion: cargoVersion, crates } = readCargoVersions(cargoText);

  const errors = [];
  const warnings = [];

  // 1. Check app version sync across package.json, tauri.conf.json, Cargo.toml
  if (pkg.version !== tauriConf.version) {
    errors.push(`Version mismatch: package.json (${pkg.version}) !== tauri.conf.json (${tauriConf.version})`);
  }
  if (pkg.version !== cargoVersion) {
    errors.push(`Version mismatch: package.json (${pkg.version}) !== Cargo.toml (${cargoVersion})`);
  }

  const neuConfPath = path.join(rootDir, 'neutralino-build', 'neutralino.config.json');
  if (fs.existsSync(neuConfPath)) {
    const neuConf = JSON.parse(fs.readFileSync(neuConfPath, 'utf8'));
    if (neuConf.version !== pkg.version) {
      errors.push(`Version mismatch: package.json (${pkg.version}) !== neutralino.config.json (${neuConf.version})`);
    }
  }

  // 2. Check major/minor parity between @tauri-apps/* npm deps and Cargo crates
  const allNpmDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const parityPairs = [
    ['@tauri-apps/api', 'tauri'],
    ['@tauri-apps/plugin-fs', 'tauri-plugin-fs'],
    ['@tauri-apps/plugin-dialog', 'tauri-plugin-dialog'],
    ['@tauri-apps/plugin-os', 'tauri-plugin-os'],
    ['@tauri-apps/plugin-shell', 'tauri-plugin-shell'],
  ];

  for (const [npmPkg, crateName] of parityPairs) {
    const npmVer = allNpmDeps[npmPkg];
    const crateVer = crates[crateName];
    if (!npmVer || !crateVer) {
      errors.push(`Missing Tauri dependency pair: ${npmPkg}=${npmVer || 'MISSING'}, ${crateName}=${crateVer || 'MISSING'}`);
      continue;
    }
    const npmMM = extractMajorMinor(npmVer);
    const crateMM = extractMajorMinor(crateVer);
    if (npmMM !== crateMM) {
      errors.push(`Major.minor mismatch: ${npmPkg} (${npmVer}) vs ${crateName} (${crateVer})`);
    }
  }

  // 3. Verify package existence on crates.io & registry.npmjs.org when online
  const skipNetwork = process.argv.includes('--offline');
  if (!skipNetwork) {
    const checks = [
      ...Object.keys(crates).map(async (crate) => {
        const ok = await checkRemoteExists(`https://crates.io/api/v1/crates/${crate}`, {
          'User-Agent': `${pkg.name || 'app'}-tauri-check`,
        });
        if (ok === false) errors.push(`Crate not found on crates.io: ${crate}`);
        if (ok === null) warnings.push(`Skipped crates.io lookup for ${crate} (network unavailable)`);
      }),
      ...parityPairs.map(async ([npmPkg]) => {
        const ok = await checkRemoteExists(`https://registry.npmjs.org/${encodeURIComponent(npmPkg)}`);
        if (ok === false) errors.push(`NPM package not found: ${npmPkg}`);
        if (ok === null) warnings.push(`Skipped npm registry lookup for ${npmPkg} (network unavailable)`);
      }),
    ];
    await Promise.all(checks);
  }

  warnings.forEach((w) => console.warn(`[check:tauri] WARN: ${w}`));
  if (errors.length > 0) {
    errors.forEach((e) => console.error(`[check:tauri] ERROR: ${e}`));
    process.exit(1);
  }

  console.log(
    `[check:tauri] OK — v${pkg.version} synced across package.json, tauri.conf.json, Cargo.toml (${Object.keys(crates).length} crates verified).`
  );
}

main().catch((err) => {
  console.error('[check:tauri] Unexpected error:', err);
  process.exit(1);
});
