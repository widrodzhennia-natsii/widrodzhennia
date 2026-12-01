import { Blueprint } from '../../core/contracts/blueprint.schema';
import { DevelopmentalBundleData } from '../../core/contracts/developmental.schema';
import { ParsedYamlQuest, YamlBlueprintParser, YamlCurriculumParser } from '../yamlCurriculumParser';
import { createEmptyDevelopmentalBundle, YamlDevelopmentalParser } from '../yaml/yamlDevelopmentalParser';
import { normalizeGradeId, parseContentPath } from './contentPathRouter';
import { BundledSubjectBucket } from './contentTypes';

let isInitialized = false;
let contentVersion = 0;
const listeners = new Set<() => void>();

const bundledQuests = new Map<string, ParsedYamlQuest>();
const bundledSubjects = new Map<string, BundledSubjectBucket>();
const bundledBlueprints = new Map<string, Blueprint>();
const developmentalScenarios = new Map<string, ParsedYamlQuest[]>();
const lifeCartridgeScenarios = new Map<string, ParsedYamlQuest[]>();
let developmentalBundle: DevelopmentalBundleData = createEmptyDevelopmentalBundle();

type LazyYamlLoader = () => Promise<string>;

const lazyFilesByGrade = new Map<string, Array<{ filePath: string; loader: LazyYamlLoader }>>();
const loadedGrades = new Set<string>();
const inFlightGradeLoads = new Map<string, Promise<void>>();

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

export function ensureBundledContentInitialized() {
  if (isInitialized) return;
  isInitialized = true;
  developmentalBundle = createEmptyDevelopmentalBundle();

  try {
    // 1. Eagerly load small manifests & isolated non-grade contours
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

    Object.entries(eagerDevelopmental).forEach(([filePath, rawContent]) => {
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

    Object.entries(eagerLifeCartridges).forEach(([filePath, rawContent]) => {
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

    Object.entries(eagerSubjectManifests).forEach(([filePath, rawContent]) => {
      ingestGradeYamlEntry(filePath, rawContent);
    });

    // 2. Register lazy per-grade chapter, blueprint, map, and character YAML files (excluded from initial JS bundle!)
    const lazyChapterFiles = import.meta.glob<string>('/content/grades/**/chapters/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: false,
    });
    const lazyBlueprintFiles = import.meta.glob<string>('/content/grades/**/blueprints/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: false,
    });
    const lazyMapFiles = import.meta.glob<string>('/content/grades/**/map.yaml', {
      query: '?raw',
      import: 'default',
      eager: false,
    });
    const lazyCharacterFiles = import.meta.glob<string>('/content/grades/**/characters/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: false,
    });

    const registerLazyGroup = (entries: Record<string, LazyYamlLoader>, countAsChapter: boolean) => {
      Object.entries(entries).forEach(([filePath, loader]) => {
        const pathInfo = parseContentPath(filePath);
        if (pathInfo.contour !== 'curriculum') return;
        const list = lazyFilesByGrade.get(pathInfo.gradeId) || [];
        list.push({ filePath, loader });
        lazyFilesByGrade.set(pathInfo.gradeId, list);

        if (countAsChapter) {
          const bucket = getOrCreateBundledBucket(pathInfo.gradeId, pathInfo.subjectId);
          bucket.lazyChapterCount = (bucket.lazyChapterCount || 0) + 1;
        }
      });
    };

    registerLazyGroup(lazyChapterFiles, true);
    registerLazyGroup(lazyBlueprintFiles, false);
    registerLazyGroup(lazyMapFiles, false);
    registerLazyGroup(lazyCharacterFiles, false);
  } catch (err) {
    console.warn('No bundled content files found:', err);
  }
}

export function isGradeContentLoaded(gradeId?: string): boolean {
  ensureBundledContentInitialized();
  const normalized = normalizeGradeId(gradeId);
  return loadedGrades.has(normalized) || !lazyFilesByGrade.has(normalized);
}

export async function loadGradeContent(gradeId?: string): Promise<void> {
  ensureBundledContentInitialized();
  const normalized = normalizeGradeId(gradeId);
  if (loadedGrades.has(normalized)) return;

  const pending = inFlightGradeLoads.get(normalized);
  if (pending) return pending;

  const entries = lazyFilesByGrade.get(normalized) || [];
  const promise = (async () => {
    try {
      if (entries.length > 0) {
        const loaded = await Promise.all(
          entries.map(async ({ filePath, loader }) => {
            try {
              const rawContent = await loader();
              return { filePath, rawContent };
            } catch (err) {
              console.warn('Failed to lazy-load YAML:', filePath, err);
              return { filePath, rawContent: '' };
            }
          })
        );

        loaded.forEach(({ filePath, rawContent }) => {
          ingestGradeYamlEntry(filePath, rawContent);
        });

        bundledSubjects.forEach((bucket) => {
          if (bucket.gradeId === normalized) {
            bucket.quests.sort((a, b) => YamlCurriculumParser.naturalCompare(a.id, b.id));
          }
        });
      }
      loadedGrades.add(normalized);
      emitContentChanged();
    } finally {
      inFlightGradeLoads.delete(normalized);
    }
  })();

  inFlightGradeLoads.set(normalized, promise);
  return promise;
}

export async function loadAllGradesContent(): Promise<void> {
  ensureBundledContentInitialized();
  const allGradeIds = Array.from(lazyFilesByGrade.keys());
  await Promise.all(allGradeIds.map((gid) => loadGradeContent(gid)));
}

export function getBundledCache() {
  ensureBundledContentInitialized();
  return {
    bundledQuests,
    bundledSubjects,
    bundledBlueprints,
    developmentalScenarios,
    lifeCartridgeScenarios,
    developmentalBundle,
  };
}
