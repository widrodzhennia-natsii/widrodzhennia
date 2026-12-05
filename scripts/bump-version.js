import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const flags = new Set();
  const positional = [];
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      flags.add(arg);
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

function resolveNextVersion(currentVersion, targetSpec) {
  if (/^\d+\.\d+\.\d+$/.test(targetSpec)) {
    return targetSpec;
  }
  const parts = String(currentVersion).split('.').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid current semver version in package.json: "${currentVersion}"`);
  }
  if (targetSpec === 'major') {
    return `${parts[0] + 1}.0.0`;
  }
  if (targetSpec === 'minor') {
    return `${parts[0]}.${parts[1] + 1}.0`;
  }
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

export function runVersionBump(argv = process.argv.slice(2)) {
  const { flags, positional } = parseArgs(argv);
  const dryRun = flags.has('--dry-run');
  const spec = positional[0] || 'patch';
  const noteTitle = positional[1] || '';
  const extraChanges = positional.slice(2);

  const pkgPath = path.join(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const oldVersion = String(pkg.version);
  const newVersion = resolveNextVersion(oldVersion, spec);
  const today = new Date().toISOString().split('T')[0];

  const touchedFiles = [];
  const writeIfNotDry = (filePath, updater) => {
    if (!fs.existsSync(filePath)) return;
    const prev = fs.readFileSync(filePath, 'utf8');
    const next = updater(prev);
    if (next !== null && next !== prev) {
      touchedFiles.push(path.relative(rootDir, filePath));
      if (!dryRun) {
        fs.writeFileSync(filePath, next, 'utf8');
      }
    }
  };

  // 1. package.json
  writeIfNotDry(pkgPath, () => {
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    parsed.version = newVersion;
    return JSON.stringify(parsed, null, 2) + '\n';
  });

  // 2. package-lock.json
  writeIfNotDry(path.join(rootDir, 'package-lock.json'), (raw) => {
    const lock = JSON.parse(raw);
    lock.version = newVersion;
    if (lock.packages && lock.packages['']) {
      lock.packages[''].version = newVersion;
    }
    return JSON.stringify(lock, null, 2) + '\n';
  });

  // 3. src-tauri/tauri.conf.json
  writeIfNotDry(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), (raw) => {
    const conf = JSON.parse(raw);
    conf.version = newVersion;
    return JSON.stringify(conf, null, 2) + '\n';
  });

  // 4. src-tauri/Cargo.toml
  writeIfNotDry(path.join(rootDir, 'src-tauri', 'Cargo.toml'), (raw) =>
    raw.replace(/(^version\s*=\s*")([^"]+)(")/m, `$1${newVersion}$3`)
  );

  // 5. neutralino-build/neutralino.config.json
  writeIfNotDry(path.join(rootDir, 'neutralino-build', 'neutralino.config.json'), (raw) => {
    const neu = JSON.parse(raw);
    neu.version = newVersion;
    return JSON.stringify(neu, null, 2) + '\n';
  });

  // 6. metadata.json
  writeIfNotDry(path.join(rootDir, 'metadata.json'), (raw) => {
    const meta = JSON.parse(raw);
    const baseDesc = String(meta.description || 'Інтерактивна освітня платформа').replace(/\s+v\d+\.\d+\.\d+$/, '');
    meta.description = `${baseDesc} v${newVersion}`;
    return JSON.stringify(meta, null, 2) + '\n';
  });

  // 7. public/sw.js cache prefix (if present)
  writeIfNotDry(path.join(rootDir, 'public', 'sw.js'), (raw) =>
    raw.replace(/(CACHE_NAME\s*=\s*['"][^'"]*-v)[\d.]+(['"])/g, `$1${newVersion}$2`)
  );

  // 8. src/resources/changelog.json & versionInfo.ts
  const changelogPath = path.join(rootDir, 'src', 'resources', 'changelog.json');
  const changeTitle = noteTitle || `Оновлення v${newVersion}`;
  const changesList =
    extraChanges.length > 0 ? extraChanges : ['Планове оновлення версії та поліпшення платформи'];

  if (fs.existsSync(changelogPath)) {
    writeIfNotDry(changelogPath, (raw) => {
      const entries = JSON.parse(raw);
      entries.unshift({
        version: newVersion,
        date: today,
        title: changeTitle,
        changes: changesList,
      });
      return JSON.stringify(entries, null, 2) + '\n';
    });
  }

  writeIfNotDry(path.join(rootDir, 'src', 'resources', 'versionInfo.ts'), () => {
    return `export interface VersionEntry {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export const CURRENT_APP_VERSION = "${newVersion}";
export const LAST_UPDATED_DATE = "${today}";
`;
  });

  // 9. CHANGELOG.md
  const changelogMdPath = path.join(rootDir, 'CHANGELOG.md');
  const entryMd = `## [${newVersion}] - ${today}\n- ${changeTitle}\n${changesList
    .map((c) => `- ${c}`)
    .join('\n')}\n\n`;
  if (fs.existsSync(changelogMdPath)) {
    writeIfNotDry(changelogMdPath, (raw) => {
      if (raw.startsWith('# Changelog')) {
        return raw.replace(/^# Changelog\s*\n*/i, `# Changelog\n\n${entryMd}`);
      }
      return `# Changelog\n\n${entryMd}${raw}`;
    });
  } else {
    touchedFiles.push('CHANGELOG.md');
    if (!dryRun) {
      fs.writeFileSync(changelogMdPath, `# Changelog\n\n${entryMd}`, 'utf8');
    }
  }

  console.log(
    `[Version Sync] ${dryRun ? '(DRY RUN) ' : ''}${oldVersion} -> ${newVersion}. Files ${
      dryRun ? 'to update' : 'updated'
    }: ${touchedFiles.join(', ')}`
  );
  return { oldVersion, newVersion, touchedFiles, dryRun };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    runVersionBump();
  } catch (err) {
    console.error('[Version Sync] Failed:', err);
    process.exit(1);
  }
}
