import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const MAX_NON_TEST_ANY = 75;
const EXPLICIT_ANY_RE = /(?::\s*any\b|\bas\s+any\b|<any>|any\[\])/g;

const FORBIDDEN_RUNTIME_DEPS = [
  'vite',
  '@vitejs/plugin-react',
  '@tailwindcss/vite',
  'vite-plugin-pwa',
  '@tauri-apps/cli',
  '@neutralinojs/neu',
  'express',
  'dotenv',
];

function collectNonTestSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      collectNonTestSourceFiles(fullPath, out);
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.includes('.test.') &&
      !entry.name.endsWith('.d.ts')
    ) {
      out.push(fullPath);
    }
  }
  return out;
}

const failures = [];

// 1. Explicit non-test `any` budget
const sourceFiles = collectNonTestSourceFiles(SRC_DIR);
let anyCount = 0;
const offenders = [];

for (const filePath of sourceFiles) {
  const text = fs.readFileSync(filePath, 'utf8');
  const matches = text.match(EXPLICIT_ANY_RE);
  if (matches && matches.length > 0) {
    anyCount += matches.length;
    offenders.push([matches.length, path.relative(ROOT, filePath)]);
  }
}

if (anyCount > MAX_NON_TEST_ANY) {
  offenders.sort((a, b) => b[0] - a[0]);
  failures.push(
    `Non-test explicit \`any\` budget exceeded: ${anyCount} > ${MAX_NON_TEST_ANY}. Top files: ${offenders
      .slice(0, 8)
      .map(([c, f]) => `${f} (${c})`)
      .join(', ')}`
  );
}

// 2. Canonical lockfile hygiene
if (fs.existsSync(path.join(ROOT, 'bun.lock'))) {
  failures.push('Secondary lockfile bun.lock must not exist; npm package-lock.json is canonical.');
}
if (!fs.existsSync(path.join(ROOT, 'package-lock.json'))) {
  failures.push('Canonical package-lock.json is missing.');
}

// 3. Clean runtime dependencies in package.json
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const runtimeDeps = Object.keys(pkg.dependencies || {});
for (const dep of runtimeDeps) {
  if (FORBIDDEN_RUNTIME_DEPS.includes(dep) || dep.startsWith('@types/')) {
    failures.push(`Build/CLI/type package "${dep}" must live in devDependencies, not dependencies.`);
  }
}

// 4. CSP & local theme bootstrap hygiene
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cspScriptMatch = /script-src\s+([^;"]+)/i.exec(indexHtml);
if (!cspScriptMatch) {
  failures.push('index.html is missing Content-Security-Policy script-src directive.');
} else if (cspScriptMatch[1].includes('unsafe-inline')) {
  failures.push("index.html CSP script-src must not allow 'unsafe-inline'.");
}
if (!indexHtml.includes('./theme-bootstrap.js')) {
  failures.push('index.html must load local ./theme-bootstrap.js.');
}
if (!fs.existsSync(path.join(ROOT, 'public', 'theme-bootstrap.js'))) {
  failures.push('public/theme-bootstrap.js is missing.');
}

// 5. TypeScript incremental strictness hygiene
const tsConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'));
if (!tsConfig.compilerOptions?.noUnusedLocals || !tsConfig.compilerOptions?.noUnusedParameters) {
  failures.push('tsconfig.json must enable both noUnusedLocals and noUnusedParameters.');
}
const strictConfigPath = path.join(ROOT, 'tsconfig.strict.json');
if (!fs.existsSync(strictConfigPath)) {
  failures.push('tsconfig.strict.json is missing.');
} else {
  const strictConfig = JSON.parse(fs.readFileSync(strictConfigPath, 'utf8'));
  if (!strictConfig.compilerOptions?.strict) {
    failures.push('tsconfig.strict.json must enable strict: true.');
  }
}

if (failures.length > 0) {
  console.error('❌ Hygiene audit failed:\n- ' + failures.join('\n- '));
  process.exit(1);
}

console.log(
  `✅ Hygiene audit passed: ${anyCount}/${MAX_NON_TEST_ANY} non-test explicit \`any\` usages across ${sourceFiles.length} files, lockfile/deps/CSP/strict-TS checks OK.`
);
