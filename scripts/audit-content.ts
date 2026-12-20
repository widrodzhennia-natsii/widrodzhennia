import * as fs from 'node:fs';
import * as path from 'node:path';
import { YamlCurriculumParser } from '../src/services/yamlCurriculumParser';
import {
  ScenarioContractValidator,
  buildCombineSmokeLesson,
} from '../src/core/ingestion/scenario-contract-validator';

function collectChapterYamlFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectChapterYamlFiles(fullPath));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith('.yaml') || entry.name.endsWith('.yml')) &&
      fullPath.includes(`${path.sep}chapters${path.sep}`)
    ) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function collectBundledGameEngineIds(dir: string): string[] {
  const ids = new Set<string>();
  if (!fs.existsSync(dir)) return [];
  const walk = (cur: string) => {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const fullPath = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        if (cur.endsWith(`${path.sep}games`)) {
          ids.add(entry.name.trim().toLowerCase());
          const gameJson = path.join(fullPath, 'game.json');
          if (fs.existsSync(gameJson)) {
            try {
              const meta = JSON.parse(fs.readFileSync(gameJson, 'utf8'));
              if (meta?.engineId) ids.add(String(meta.engineId).trim().toLowerCase());
            } catch {
              // ignore malformed game.json
            }
          }
        } else {
          walk(fullPath);
        }
      }
    }
  };
  walk(dir);
  return Array.from(ids);
}

function main() {
  const rootDir = process.cwd();
  const gradesDir = path.join(rootDir, 'content', 'grades');
  const chapterFiles = collectChapterYamlFiles(gradesDir);
  const bundledGameIds = collectBundledGameEngineIds(gradesDir);

  let totalLessons = 0;
  let totalErrors = 0;
  let totalWarnings = 0;

  // 1. Validate reference Combine v3 smoke polygon lesson
  const smoke = buildCombineSmokeLesson();
  const smokeRes = ScenarioContractValidator.validateLessonContract({
    blocks: smoke.blocks,
    title: smoke.title,
    subjectId: smoke.subjectId,
    gradeId: smoke.gradeId,
    extraEngineIds: bundledGameIds,
  });
  totalLessons += 1;
  totalErrors += smokeRes.errors.length;
  totalWarnings += smokeRes.warnings.length;
  if (smokeRes.errors.length > 0) {
    console.error(`[FAIL] Smoke polygon "${smoke.title}" failed:`, smokeRes.errors);
  }

  // 2. Validate bundled curriculum chapter YAMLs
  for (const filePath of chapterFiles) {
    const relPath = path.relative(rootDir, filePath);
    const rawText = fs.readFileSync(filePath, 'utf8');
    totalLessons += 1;

    try {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawText, path.basename(filePath));
      const res = ScenarioContractValidator.validateLessonContract({
        blocks: parsed.pipeline,
        title: parsed.title,
        subjectId: parsed.subjectId,
        gradeId: parsed.gradeId,
        extraEngineIds: bundledGameIds,
      });

      totalErrors += res.errors.length;
      totalWarnings += res.warnings.length;

      if (res.errors.length > 0) {
        console.error(`⛔ [ERROR] ${relPath} (${res.errors.length} error(s)):`);
        for (const err of res.errors) {
          console.error(`   - ${err.path}: ${err.message}`);
        }
      } else if (res.warnings.length > 0) {
        console.log(`💡 [WARN]  ${relPath} (${res.warnings.length} pedagogical suggestion(s))`);
      } else {
        console.log(`✅ [OK]    ${relPath}`);
      }
    } catch (err) {
      totalErrors += 1;
      console.error(`⛔ [PARSE ERROR] ${relPath}: ${(err as Error).message}`);
    }
  }

  console.log('\n--- Audit Summary ---');
  console.log(`Lessons checked: ${totalLessons} (smoke polygon + ${chapterFiles.length} YAML chapters)`);
  console.log(`Critical contract errors: ${totalErrors}`);
  console.log(`Pedagogical suggestions (non-blocking): ${totalWarnings}`);

  if (totalErrors > 0) {
    process.exitCode = 1;
  }
}

main();
