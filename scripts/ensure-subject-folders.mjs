import fs from 'node:fs';
import path from 'node:path';

const SUBJECT_SUBDIRS = ['chapters', 'blueprints', 'assets', 'games'];
const GRADES_ROOT = path.resolve(process.cwd(), 'content', 'grades');

function ensureDirWithKeep(dirPath) {
  let createdDir = false;
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    createdDir = true;
  }
  const entries = fs.readdirSync(dirPath);
  if (entries.length === 0) {
    fs.writeFileSync(path.join(dirPath, '.gitkeep'), '', 'utf8');
    return { createdDir, createdKeep: true };
  }
  return { createdDir, createdKeep: false };
}

function sanitizeId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function scaffoldSubject(gradeId, subjectId, titleArg) {
  const safeGrade = sanitizeId(gradeId);
  const safeSubject = sanitizeId(subjectId);
  if (!safeGrade || !safeSubject) {
    console.error('Usage: node scripts/ensure-subject-folders.mjs --create <grade-05> <subject-id> [Title]');
    process.exit(1);
  }
  const subjectDir = path.join(GRADES_ROOT, safeGrade, 'subjects', safeSubject);
  fs.mkdirSync(subjectDir, { recursive: true });

  const subjectYamlPath = path.join(subjectDir, 'subject.yaml');
  if (!fs.existsSync(subjectYamlPath)) {
    const title = titleArg?.trim() || safeSubject;
    const yaml = [
      `id: "${safeSubject}"`,
      `name: "${title}"`,
      `gradeId: "${safeGrade}"`,
      `description: "Навчальні матеріали, креслення, ілюстрації та інтерактивні ігри предмета «${title}»."`,
      `iconName: "BookOpen"`,
      '',
    ].join('\n');
    fs.writeFileSync(subjectYamlPath, yaml, 'utf8');
    console.log(`+ Created ${path.relative(process.cwd(), subjectYamlPath)}`);
  }

  for (const sub of SUBJECT_SUBDIRS) {
    const res = ensureDirWithKeep(path.join(subjectDir, sub));
    if (res.createdDir || res.createdKeep) {
      console.log(`+ Ensured ${path.relative(process.cwd(), path.join(subjectDir, sub))}`);
    }
  }
}

function ensureAllExistingSubjects() {
  if (!fs.existsSync(GRADES_ROOT)) {
    console.log('No content/grades directory found.');
    return;
  }

  let subjectCount = 0;
  let dirsCreated = 0;

  const gradeEntries = fs.readdirSync(GRADES_ROOT, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  for (const gEntry of gradeEntries) {
    if (!gEntry.isDirectory()) continue;
    const subjectsDir = path.join(GRADES_ROOT, gEntry.name, 'subjects');
    if (!fs.existsSync(subjectsDir)) continue;

    const subjectEntries = fs.readdirSync(subjectsDir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    for (const sEntry of subjectEntries) {
      if (!sEntry.isDirectory()) continue;
      subjectCount++;
      const subjectPath = path.join(subjectsDir, sEntry.name);
      for (const sub of SUBJECT_SUBDIRS) {
        const res = ensureDirWithKeep(path.join(subjectPath, sub));
        if (res.createdDir) dirsCreated++;
      }
    }
  }

  console.log(
    `Ensured standard folders (${SUBJECT_SUBDIRS.join(', ')}) across ${subjectCount} subject(s); created ${dirsCreated} new folder(s).`
  );
}

const args = process.argv.slice(2);
if (args[0] === '--create') {
  scaffoldSubject(args[1], args[2], args.slice(3).join(' '));
} else {
  ensureAllExistingSubjects();
}
