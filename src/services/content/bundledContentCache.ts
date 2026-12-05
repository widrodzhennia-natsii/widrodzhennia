import gradeIndex from 'virtual:nush-grade-index';
import { Blueprint } from '../../core/contracts/blueprint.schema';
import { DevelopmentalBundleData } from '../../core/contracts/developmental.schema';
import { ParsedYamlQuest, YamlBlueprintParser, YamlCurriculumParser } from '../yamlCurriculumParser';
import { createEmptyDevelopmentalBundle, YamlDevelopmentalParser } from '../yaml/yamlDevelopmentalParser';
import { normalizeGradeId, parseContentPath } from './contentPathRouter';
import { BundledSubjectBucket } from './contentTypes';

let isInitialized = false;
let isDevelopmentalInitialized = false;
let contentVersion = 0;
const listeners = new Set<() => void>();

const bundledQuests = new Map<string, ParsedYamlQuest>();
const bundledSubjects = new Map<string, BundledSubjectBucket>();
const bundledBlueprints = new Map<string, Blueprint>();
const developmentalScenarios = new Map<string, ParsedYamlQuest[]>();
const lifeCartridgeScenarios = new Map<string, ParsedYamlQuest[]>();
let developmentalBundle: DevelopmentalBundleData = createEmptyDevelopmentalBundle();

const loadedGrades = new Set<string>();
const inFlightGradeLoads = new Map<string, Promise<void>>();
const availableLazyGrades = new Set<string>();

let eagerDevelopmentalEntries: Array<[string, string]> = [];
let eagerLifeCartridgeEntries: Array<[string, string]> = [];

async function importGradePack(normalizedGradeId: string): Promise<Record<string, string>> {
  switch (normalizedGradeId) {
    case 'grade_1':
      return (await import('virtual:nush-grade-1')).default;
    case 'grade_2':
      return (await import('virtual:nush-grade-2')).default;
    case 'grade_3':
      return (await import('virtual:nush-grade-3')).default;
    case 'grade_4':
      return (await import('virtual:nush-grade-4')).default;
    case 'grade_5':
      return (await import('virtual:nush-grade-5')).default;
    case 'grade_6':
      return (await import('virtual:nush-grade-6')).default;
    case 'grade_7':
      return (await import('virtual:nush-grade-7')).default;
    case 'grade_8':
      return (await import('virtual:nush-grade-8')).default;
    case 'grade_9':
      return (await import('virtual:nush-grade-9')).default;
    case 'grade_10':
      return (await import('virtual:nush-grade-10')).default;
    case 'grade_11':
      return (await import('virtual:nush-grade-11')).default;
    case 'grade_12':
      return (await import('virtual:nush-grade-12')).default;
    default:
      return {};
  }
}

function emitContentChanged() {
  contentVersion += 1;
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber error
    }
  });
}

export function getContentVersion(): number {
  return contentVersion;
}

export function subscribeContentVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getOrCreateBundledBucket(gradeId: string, subjectId: string): BundledSubjectBucket {
  const key = `${gradeId}::${subjectId}`;
  let bucket = bundledSubjects.get(key);
  if (!bucket) {
    bucket = {
      id: subjectId,
      gradeId,
      quests: [],
      blueprints: {},
      lazyChapterCount: 0,
    };
    bundledSubjects.set(key, bucket);
  }
  return bucket;
}

function looksLikeQuestDocument(rawContent: string): boolean {
  return /(?:^|\n)\s*(?:blocks|pipeline|steps)\s*:/i.test(rawContent);
}

function ingestGradeYamlEntry(filePath: string, rawContent: string) {
  if (!rawContent) return;
  const pathInfo = parseContentPath(filePath);
  const fileName = filePath.split('/').pop() || 'item.yaml';

  try {
    if (pathInfo.kind === 'character') {
      YamlCurriculumParser.parseCharacterYaml(rawContent);
      return;
    }

    if (pathInfo.kind === 'blueprint') {
      const bp = YamlBlueprintParser.parseBlueprintContent(rawContent, fileName);
      const targetGradeId = bp.gradeId ? normalizeGradeId(bp.gradeId) : pathInfo.gradeId;
      const targetSubjectId = bp.subjectId || pathInfo.subjectId;
      const bucket = getOrCreateBundledBucket(targetGradeId, targetSubjectId);
      bucket.blueprints[bp.id] = bp;
      bundledBlueprints.set(bp.id, bp);
      return;
    }

    if (pathInfo.kind === 'subject') {
      const meta = YamlCurriculumParser.parseSubjectManifest(rawContent, pathInfo.subjectId);
      const targetGradeId = meta.gradeId ? normalizeGradeId(meta.gradeId) : pathInfo.gradeId;
      const targetSubjectId = meta.id || pathInfo.subjectId;
      const bucket = getOrCreateBundledBucket(targetGradeId, targetSubjectId);
      bucket.meta = meta;
      return;
    }

    if (pathInfo.kind === 'map') {
      const mapSchema = YamlCurriculumParser.parseWorldMapContent(rawContent);
      const bucket = getOrCreateBundledBucket(pathInfo.gradeId, pathInfo.subjectId);
      bucket.mapSchema = mapSchema;
      return;
    }

    if (pathInfo.kind === 'chapter') {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawContent, fileName);
      if (!parsed || !parsed.id) return;

      const resolvedGradeId = normalizeGradeId(parsed.gradeId || parsed.grade || pathInfo.gradeId);
      const resolvedSubjectId = parsed.subjectId || parsed.subject || pathInfo.subjectId;
      parsed.gradeId = resolvedGradeId;
      parsed.subjectId = resolvedSubjectId;

      bundledQuests.set(parsed.id, parsed);
      const bucket = getOrCreateBundledBucket(resolvedGradeId, resolvedSubjectId);
      if (!bucket.quests.some((q) => q.id === parsed.id)) {
        bucket.quests.push(parsed);
      }
    }
  } catch (err) {
    console.warn('Failed to parse bundled YAML file:', filePath, err);
  }
}

export function ensureDevelopmentalInitialized() {
  ensureBundledContentInitialized();
  if (isDevelopmentalInitialized) return;
  isDevelopmentalInitialized = true;

  eagerDevelopmentalEntries.forEach(([filePath, rawContent]) => {
    if (!rawContent) return;
    const pathInfo = parseContentPath(filePath);
    const fileName = filePath.split('/').pop() || 'item.yaml';
    try {
      YamlDevelopmentalParser.parseIntoBundle(
        rawContent,
        filePath,
        'developmental',
        pathInfo.categoryKey,
        developmentalBundle
      );
      if (looksLikeQuestDocument(rawContent)) {
        const parsed = YamlCurriculumParser.parseQuestYaml(rawContent, fileName);
        if (parsed?.id) {
          const list = developmentalScenarios.get(pathInfo.categoryKey) || [];
          list.push(parsed);
          developmentalScenarios.set(pathInfo.categoryKey, list);
        }
      }
    } catch (err) {
      console.warn('Failed to parse developmental YAML:', filePath, err);
    }
  });

  eagerLifeCartridgeEntries.forEach(([filePath, rawContent]) => {
    if (!rawContent) return;
    const pathInfo = parseContentPath(filePath);
    const fileName = filePath.split('/').pop() || 'item.yaml';
    try {
      YamlDevelopmentalParser.parseIntoBundle(
        rawContent,
        filePath,
        'life_cartridge',
        pathInfo.categoryKey,
        developmentalBundle
      );
      if (looksLikeQuestDocument(rawContent)) {
        const parsed = YamlCurriculumParser.parseQuestYaml(rawContent, fileName);
        if (parsed?.id) {
          const list = lifeCartridgeScenarios.get(pathInfo.categoryKey) || [];
          list.push(parsed);
          lifeCartridgeScenarios.set(pathInfo.categoryKey, list);
        }
      }
    } catch (err) {
      console.warn('Failed to parse life-cartridge YAML:', filePath, err);
    }
  });
}

export function ensureBundledContentInitialized() {
  if (isInitialized) return;
  isInitialized = true;
  developmentalBundle = createEmptyDevelopmentalBundle();

  try {
    // 1. Eagerly load small subject manifests; defer developmental/life-cartridge parsing until first use
    const eagerSubjectManifests = import.meta.glob<string>('/content/grades/**/subject.yaml', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const eagerDevelopmental = import.meta.glob<string>('/content/developmental/**/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const eagerLifeCartridges = import.meta.glob<string>('/content/life-cartridges/**/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: true,
    });

    eagerDevelopmentalEntries = Object.entries(eagerDevelopmental);
    eagerLifeCartridgeEntries = Object.entries(eagerLifeCartridges);

    Object.entries(eagerSubjectManifests).forEach(([filePath, rawContent]) => {
      ingestGradeYamlEntry(filePath, rawContent);
    });

    // 2. Register lazy grade pack index (1 bundled module per grade, zero chunk waterfall!)
    Object.entries(gradeIndex || {}).forEach(([gradeId, subjects]) => {
      const normalized = normalizeGradeId(gradeId);
      availableLazyGrades.add(normalized);
      Object.entries(subjects || {}).forEach(([subjectId, chapterCount]) => {
        const bucket = getOrCreateBundledBucket(normalized, subjectId);
        bucket.lazyChapterCount = Math.max(bucket.lazyChapterCount || 0, Number(chapterCount) || 0);
      });
    });
  } catch (err) {
    console.warn('No bundled content files found:', err);
  }
}

export function isGradeContentLoaded(gradeId?: string): boolean {
  ensureBundledContentInitialized();
  const normalized = normalizeGradeId(gradeId);
  return loadedGrades.has(normalized) || !availableLazyGrades.has(normalized);
}

export async function loadGradeContent(gradeId?: string): Promise<void> {
  ensureBundledContentInitialized();
  const normalized = normalizeGradeId(gradeId);
  if (loadedGrades.has(normalized)) return;

  if (!availableLazyGrades.has(normalized)) {
    loadedGrades.add(normalized);
    return;
  }

  const pending = inFlightGradeLoads.get(normalized);
  if (pending) return pending;

  const promise = (async () => {
    try {
      const filesMap = await importGradePack(normalized);
      const entries = Object.entries(filesMap || {});
      entries.forEach(([filePath, rawContent]) => {
        ingestGradeYamlEntry(filePath, rawContent);
      });

      bundledSubjects.forEach((bucket) => {
        if (bucket.gradeId === normalized && bucket.quests.length > 1) {
          bucket.quests.sort((a, b) => YamlCurriculumParser.naturalCompare(a.id, b.id));
        }
      });

      loadedGrades.add(normalized);
      emitContentChanged();
    } catch (err) {
      console.warn('Failed to load bundled grade pack:', normalized, err);
    } finally {
      inFlightGradeLoads.delete(normalized);
    }
  })();

  inFlightGradeLoads.set(normalized, promise);
  return promise;
}

export async function loadAllGradesContent(): Promise<void> {
  ensureBundledContentInitialized();
  const allGradeIds = Array.from(availableLazyGrades);
  await Promise.all(allGradeIds.map((gid) => loadGradeContent(gid)));
}

export function getBundledCache() {
  ensureBundledContentInitialized();
  return {
    bundledQuests,
    bundledSubjects,
    bundledBlueprints,
    get developmentalScenarios() {
      ensureDevelopmentalInitialized();
      return developmentalScenarios;
    },
    get lifeCartridgeScenarios() {
      ensureDevelopmentalInitialized();
      return lifeCartridgeScenarios;
    },
    get developmentalBundle() {
      ensureDevelopmentalInitialized();
      return developmentalBundle;
    },
  };
}
