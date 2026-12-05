import fs from 'node:fs';
import path from 'node:path';

const VIRTUAL_INDEX_ID = 'virtual:nush-grade-index';
const VIRTUAL_GRADE_PREFIX = 'virtual:nush-grade-';
const RESOLVED_INDEX_ID = `\0${VIRTUAL_INDEX_ID}`;
const RESOLVED_GRADE_PREFIX = `\0${VIRTUAL_GRADE_PREFIX}`;

function normalizeGradeNum(dirName) {
  const match = String(dirName).match(/\d+/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
}

function collectYamlFilesRecursive(dirPath, rootDir) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectYamlFilesRecursive(full, rootDir));
    } else if (/\.ya?ml$/i.test(entry.name)) {
      const lower = entry.name.toLowerCase();
      if (lower === 'subject.yaml' || lower === 'subject.yml') continue;
      const rel = '/' + path.relative(rootDir, full).replace(/\\/g, '/');
      results.push({ full, rel });
    }
  }
  return results;
}

function scanGrade(rootDir, targetGradeNum) {
  const gradesDir = path.join(rootDir, 'content', 'grades');
  const files = {};
  if (!fs.existsSync(gradesDir)) return files;

  for (const gradeEntry of fs.readdirSync(gradesDir, { withFileTypes: true })) {
    if (!gradeEntry.isDirectory()) continue;
    const gNum = normalizeGradeNum(gradeEntry.name);
    if (gNum !== targetGradeNum) continue;

    const subjectsDir = path.join(gradesDir, gradeEntry.name, 'subjects');
    if (!fs.existsSync(subjectsDir)) continue;

    for (const subjEntry of fs.readdirSync(subjectsDir, { withFileTypes: true })) {
      if (!subjEntry.isDirectory()) continue;
      const subjPath = path.join(subjectsDir, subjEntry.name);
      for (const { full, rel } of collectYamlFilesRecursive(subjPath, rootDir)) {
        files[rel] = fs.readFileSync(full, 'utf8');
      }
    }
  }
  return files;
}

function scanGradeIndex(rootDir) {
  const gradesDir = path.join(rootDir, 'content', 'grades');
  const index = {};
  if (!fs.existsSync(gradesDir)) return index;

  for (const gradeEntry of fs.readdirSync(gradesDir, { withFileTypes: true })) {
    if (!gradeEntry.isDirectory()) continue;
    const gNum = normalizeGradeNum(gradeEntry.name);
    if (!gNum) continue;
    const gradeId = `grade_${gNum}`;
    const subjectsDir = path.join(gradesDir, gradeEntry.name, 'subjects');
    if (!fs.existsSync(subjectsDir)) continue;

    if (!index[gradeId]) index[gradeId] = {};
    for (const subjEntry of fs.readdirSync(subjectsDir, { withFileTypes: true })) {
      if (!subjEntry.isDirectory()) continue;
      const subjId = subjEntry.name.toLowerCase();
      const subjPath = path.join(subjectsDir, subjEntry.name);
      const chaptersDir = path.join(subjPath, 'chapters');
      let chapterCount = 0;
      if (fs.existsSync(chaptersDir)) {
        chapterCount = fs
          .readdirSync(chaptersDir, { withFileTypes: true })
          .filter((f) => f.isFile() && /\.ya?ml$/i.test(f.name)).length;
      }
      const hasExtraFiles = collectYamlFilesRecursive(subjPath, rootDir).length > 0;
      if (chapterCount > 0 || hasExtraFiles) {
        index[gradeId][subjId] = chapterCount;
      }
    }
  }
  return index;
}

export function viteGradeContentPlugin(customRootDir) {
  let rootDir = customRootDir || process.cwd();

  return {
    name: 'nush-grade-content-pack',
    configResolved(config) {
      if (!customRootDir && config?.root) {
        rootDir = config.root;
      }
    },
    resolveId(id) {
      if (id === VIRTUAL_INDEX_ID) return RESOLVED_INDEX_ID;
      if (id.startsWith(VIRTUAL_GRADE_PREFIX)) return `\0${id}`;
      return null;
    },
    load(id) {
      if (id === RESOLVED_INDEX_ID) {
        const index = scanGradeIndex(rootDir);
        return `export default ${JSON.stringify(index)};`;
      }
      if (id.startsWith(RESOLVED_GRADE_PREFIX)) {
        const gradeNum = Number(id.slice(RESOLVED_GRADE_PREFIX.length));
        if (!Number.isInteger(gradeNum) || gradeNum < 1 || gradeNum > 12) {
          return 'export default {};';
        }
        const files = scanGrade(rootDir, gradeNum);
        return `export default ${JSON.stringify(files)};`;
      }
      return null;
    },
    handleHotUpdate({ file, server }) {
      const normalized = file.replace(/\\/g, '/');
      const m = normalized.match(/\/content\/grades\/([^/]+)\//);
      if (!m) return;
      const gNum = normalizeGradeNum(m[1]);
      if (!gNum) return;
      const indexMod = server.moduleGraph.getModuleById(RESOLVED_INDEX_ID);
      if (indexMod) server.moduleGraph.invalidateModule(indexMod);
      const gradeMod = server.moduleGraph.getModuleById(`${RESOLVED_GRADE_PREFIX}${gNum}`);
      if (gradeMod) server.moduleGraph.invalidateModule(gradeMod);
    },
  };
}
