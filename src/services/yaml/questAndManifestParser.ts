import { StoryBlock } from '../../core/contracts/campaign.contract';
import { SubjectConfig, WorldMapSchema } from '../../curriculum/types';
import { advancedFormantSynth } from '../../core/audio/formant-synth';
import { LessonDefaults, ParsedCharacterYaml, ParsedYamlQuest } from './yamlTypes';
import { looksLikeJson, safeLoadJson, safeLoadYaml } from './yamlSyntaxSanitizer';
import { asRecord, extractRawBlocksArray, UnknownRecord } from './yamlFieldExtractors';
import { mapObjectBlocks } from './blockNormalizer';
import { normalizeWorldMapObject } from './worldMapParser';
import { parseKeepsakesList } from '../../core/keepsakes/keepsakeParser';
import { normalizeAttribution } from '../../core/curriculum/attributionHelper';
import { VarDefinition } from '../../core/vars/var-engine';

type InfoStoryBlock =
  | Extract<StoryBlock, { type: 'block_anchor_fact' }>
  | Extract<StoryBlock, { type: 'block_theory_rule' }>;

function isInfoBlock(b: StoryBlock): b is InfoStoryBlock {
  return b.type === 'block_anchor_fact' || b.type === 'block_theory_rule';
}

function getInfoSummary(b: InfoStoryBlock | undefined): string {
  if (!b) return '';
  return b.type === 'block_anchor_fact' ? b.contentSummary : b.ruleSummary;
}

function humanizeFallbackTitle(fallbackFileName: string, topic?: string): string {
  if (topic && topic.trim()) return topic.trim();
  if (!fallbackFileName) return 'Навчальний урок';
  const base = fallbackFileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base || /^(lesson|chapter|quest|topic)\s*\d*$/i.test(base)) {
    return 'Навчальний урок';
  }
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function parseQuestObject(loaded: unknown, fallbackFileName: string = ''): ParsedYamlQuest {
  if (!loaded) {
    throw new Error('YAML не містить коректної структури об’єкта');
  }

  if (Array.isArray(loaded)) {
    const questId = fallbackFileName
      ? fallbackFileName.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]/gi, '_')
      : `quest_${Date.now()}`;
    const title = humanizeFallbackTitle(fallbackFileName);
    const pipeline: StoryBlock[] = [];
    loaded.forEach((item, idx) => {
      pipeline.push(...mapObjectBlocks(item, idx));
    });
    const firstInfo = pipeline.find(isInfoBlock);
    return {
      id: questId,
      title,
      description: getInfoSummary(firstInfo),
      pipeline,
    };
  }

  const loadedObj = asRecord(loaded);
  if (loadedObj) {
    const metaBlock =
      asRecord(loadedObj.meta) ||
      asRecord(loadedObj.metadata) ||
      asRecord(loadedObj.header);
    const baseDoc: UnknownRecord = metaBlock ? { ...metaBlock, ...loadedObj } : loadedObj;

    const nestedCandidate =
      baseDoc.lesson ??
      baseDoc.chapter ??
      baseDoc.scenario ??
      baseDoc.quest ??
      baseDoc.data ??
      baseDoc.module ??
      baseDoc.unit ??
      baseDoc.topic ??
      baseDoc.course ??
      baseDoc.episode ??
      baseDoc.curriculum ??
      asRecord(baseDoc.content);
    const nested = asRecord(nestedCandidate);

    const doc: UnknownRecord =
      nested && extractRawBlocksArray(baseDoc).length === 0
        ? { ...baseDoc, ...nested }
        : baseDoc;

    const rawId = doc.id ? String(doc.id) : '';
    const questId = rawId
      ? rawId.replace(/[^a-z0-9_-]/gi, '_')
      : fallbackFileName
      ? fallbackFileName.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]/gi, '_')
      : `quest_${Date.now()}`;

    const topic = typeof doc.topic === 'string' ? doc.topic : '';
    const title = doc.title
      ? String(doc.title).trim()
      : doc.name
      ? String(doc.name).trim()
      : humanizeFallbackTitle(fallbackFileName, topic);
    const islandStageName =
      typeof (doc.islandStageName ?? doc.location ?? doc.stage) === 'string'
        ? String(doc.islandStageName ?? doc.location ?? doc.stage)
        : undefined;
    const gradeId = doc.gradeId ?? doc.grade;
    const subjectId = doc.subjectId ?? doc.subject;
    const copilotAdvice = doc.copilotAdvice ? String(doc.copilotAdvice) : undefined;
    const docVarsRaw = asRecord(doc.vars);
    const docVars = docVarsRaw ? (docVarsRaw as Record<string, VarDefinition>) : undefined;

    const lessonDefaults: LessonDefaults = {
      speaker: doc.speaker ? String(doc.speaker) : undefined,
      speakerAvatar: doc.speakerAvatar ? String(doc.speakerAvatar) : undefined,
      islandStageName,
      vars: docVars,
    };

    const rawBlocks = extractRawBlocksArray(doc);
    const pipeline: StoryBlock[] = [];
    if (rawBlocks.length > 0) {
      rawBlocks.forEach((item, idx) => {
        pipeline.push(...mapObjectBlocks(item, idx, lessonDefaults));
      });
    } else {
      const rootBlocks = mapObjectBlocks(
        { ...doc, type: undefined, blockType: undefined, kind: undefined },
        0,
        lessonDefaults
      );
      if (rootBlocks.length > 0) {
        pipeline.push(...rootBlocks);
      }
    }

    let description = doc.description ? String(doc.description).trim() : '';
    if (!description && pipeline.length > 0) {
      const infoBlock = pipeline.find(isInfoBlock);
      description = getInfoSummary(infoBlock);
    }

    let mapTopology: WorldMapSchema | undefined = undefined;
    if (asRecord(doc.mapTopology)) {
      mapTopology = normalizeWorldMapObject(doc.mapTopology, `Мапа: ${title}`);
    }

    const parsedMinutes = Number(doc.estimatedMinutes);
    const estimatedMinutes =
      Number.isFinite(parsedMinutes) && parsedMinutes > 0 ? Math.round(parsedMinutes) : undefined;
    const gradeBand = doc.gradeBand ? String(doc.gradeBand).trim() : undefined;
    const teacherHook = doc.teacherHook ? String(doc.teacherHook).trim() : undefined;
    const familyMission = doc.familyMission ? String(doc.familyMission).trim() : undefined;
    const rawDomainHint = doc.lifeDomainHint ? String(doc.lifeDomainHint).trim().toLowerCase() : undefined;
    const lifeDomainHint =
      rawDomainHint === 'law' ||
      rawDomainHint === 'valeology' ||
      rawDomainHint === 'ecology' ||
      rawDomainHint === 'diction' ||
      rawDomainHint === 'resilience'
        ? rawDomainHint
        : undefined;

    const microAnchors = Array.isArray(doc.microAnchors)
      ? doc.microAnchors
          .map((rawAnchor: unknown) => {
            const a = asRecord(rawAnchor);
            if (!a || !a.title || !a.associativeHook) return null;
            const mini = asRecord(a.miniCheck);
            const miniVars = mini ? asRecord(mini.vars) : null;
            return {
              id: a.id ? String(a.id).trim() : undefined,
              title: String(a.title).trim(),
              targetConceptId: a.targetConceptId ? String(a.targetConceptId).trim() : undefined,
              estimatedSec:
                Number.isFinite(Number(a.estimatedSec)) && Number(a.estimatedSec) >= 5
                  ? Math.min(60, Math.round(Number(a.estimatedSec)))
                  : undefined,
              associativeHook: String(a.associativeHook).trim(),
              anchorVisualHint: a.anchorVisualHint ? String(a.anchorVisualHint).trim() : undefined,
              explanation: a.explanation ? String(a.explanation).trim() : undefined,
              sourceStepId: a.sourceStepId ? String(a.sourceStepId).trim() : undefined,
              miniCheck:
                mini && mini.question
                  ? {
                      question: String(mini.question).trim(),
                      options: Array.isArray(mini.options)
                        ? mini.options.map((o: unknown) => String(o))
                        : undefined,
                      correctIndex:
                        typeof mini.correctIndex === 'number' ? mini.correctIndex : undefined,
                      expectedAnswer:
                        mini.expectedAnswer !== undefined ? String(mini.expectedAnswer) : undefined,
                      explanation: mini.explanation ? String(mini.explanation).trim() : undefined,
                      vars: miniVars ? (miniVars as Record<string, VarDefinition>) : undefined,
                    }
                  : undefined,
            };
          })
          .filter((a): a is NonNullable<typeof a> => a !== null)
      : undefined;

    const keepsakes = parseKeepsakesList(doc.keepsakes, {
      subjectId: subjectId !== undefined ? String(subjectId) : undefined,
      chapterId: questId,
    });
    const attribution = normalizeAttribution(doc);
    const chapterAuthorLabel =
      attribution?.authorLabel ||
      (doc.authorLabel ? String(doc.authorLabel).trim() : doc.author ? String(doc.author).trim() : undefined);

    return {
      id: questId,
      grade: typeof doc.grade === 'string' || typeof doc.grade === 'number' ? doc.grade : undefined,
      gradeId: gradeId !== undefined ? String(gradeId) : undefined,
      subject: typeof doc.subject === 'string' ? doc.subject : undefined,
      subjectId: subjectId !== undefined ? String(subjectId) : undefined,
      topic,
      title,
      description,
      islandStageName,
      estimatedMinutes,
      gradeBand,
      teacherHook,
      familyMission,
      lifeDomainHint,
      mapTopology,
      copilotAdvice,
      vars: docVars,
      microAnchors: microAnchors && microAnchors.length > 0 ? microAnchors : undefined,
      keepsakes,
      authorLabel: chapterAuthorLabel,
      attribution,
      pipeline,
    };
  }

  throw new Error('YAML не містить коректної структури об’єкта');
}

function loadStructuredDocument(rawContent: string): unknown {
  if (looksLikeJson(rawContent)) {
    const jsonRes = safeLoadJson(rawContent);
    if (jsonRes.error) {
      throw new Error(jsonRes.error);
    }
    return jsonRes.data;
  }
  return safeLoadYaml(rawContent);
}

export function parseQuestYaml(yamlContent: string, fallbackFileName: string = ''): ParsedYamlQuest {
  const isJsonInput = looksLikeJson(yamlContent);
  try {
    const loaded = loadStructuredDocument(yamlContent);
    return parseQuestObject(loaded, fallbackFileName);
  } catch (err) {
    console.error(isJsonInput ? 'JSON Parse Error:' : 'YAML Parse Error:', err);
    if (isJsonInput && err instanceof Error && err.message.startsWith('Помилка синтаксису JSON')) {
      throw err;
    }
    throw new Error(
      isJsonInput
        ? 'Помилка зчитування JSON-файлу. Перевірте синтаксис.'
        : 'Помилка зчитування YAML-файлу. Перевірте синтаксис.'
    );
  }
}

function isLessonObjectLike(rawEntry: unknown): boolean {
  const entry = asRecord(rawEntry);
  if (!entry) return false;
  if (
    Array.isArray(entry.blocks) ||
    Array.isArray(entry.pipeline) ||
    Array.isArray(entry.steps) ||
    Array.isArray(entry.stages) ||
    Array.isArray(entry.scenes) ||
    Array.isArray(entry.tasks) ||
    Array.isArray(entry.chapters) ||
    Array.isArray(entry.lessons)
  ) {
    return true;
  }
  return Boolean(
    (entry.title || entry.name) &&
      !entry.type &&
      !entry.blockType &&
      !entry.kind &&
      !entry.question &&
      !entry.dialogue
  );
}

function extractCourseMetaFromObject(courseRaw: UnknownRecord): Partial<SubjectConfig> {
  const attribution = normalizeAttribution(courseRaw);
  return {
    id: courseRaw.id ? String(courseRaw.id) : undefined,
    name: courseRaw.title ? String(courseRaw.title) : courseRaw.name ? String(courseRaw.name) : undefined,
    description: courseRaw.description ? String(courseRaw.description) : undefined,
    subjectCategory: courseRaw.subjectId
      ? String(courseRaw.subjectId)
      : courseRaw.subjectCategory
      ? String(courseRaw.subjectCategory)
      : courseRaw.subject
      ? String(courseRaw.subject)
      : undefined,
    authorLabel:
      attribution?.authorLabel ||
      (courseRaw.authorLabel
        ? String(courseRaw.authorLabel)
        : courseRaw.author
        ? String(courseRaw.author)
        : undefined),
    attribution,
    gradeId: courseRaw.gradeId
      ? String(courseRaw.gradeId)
      : courseRaw.grade
      ? String(courseRaw.grade)
      : undefined,
    keepsakes: parseKeepsakesList(courseRaw.keepsakes, {
      subjectId: courseRaw.subjectId ? String(courseRaw.subjectId) : courseRaw.id ? String(courseRaw.id) : undefined,
    }),
  };
}

export function parseBookLessonsYaml(
  yamlContent: string,
  fallbackFileName: string = ''
): {
  courseMeta?: Partial<SubjectConfig>;
  lessons: ParsedYamlQuest[];
} {
  const isJsonInput = looksLikeJson(yamlContent);
  try {
    const loaded = loadStructuredDocument(yamlContent);

    if (Array.isArray(loaded) && loaded.length > 0 && loaded.every(isLessonObjectLike)) {
      let courseMeta: Partial<SubjectConfig> | undefined;
      const lessons: ParsedYamlQuest[] = [];
      loaded.forEach((rawEntry: unknown, idx) => {
        const entry = asRecord(rawEntry);
        const nestedChapters = Array.isArray(entry?.chapters)
          ? entry.chapters
          : Array.isArray(entry?.lessons)
          ? entry.lessons
          : null;
        if (nestedChapters && nestedChapters.length > 0) {
          if (!courseMeta && entry) {
            courseMeta = extractCourseMetaFromObject(entry);
          }
          nestedChapters.forEach((ch: unknown, chIdx: number) => {
            lessons.push(parseQuestObject(ch, `lesson_${lessons.length + chIdx + 1}.yaml`));
          });
        } else {
          lessons.push(parseQuestObject(rawEntry, `lesson_${idx + 1}.yaml`));
        }
      });
      return { courseMeta, lessons };
    }

    const loadedObj = asRecord(loaded);
    if (loadedObj) {
      const courseObj = asRecord(loadedObj.course);
      const rawChapters = Array.isArray(loadedObj.chapters)
        ? loadedObj.chapters
        : Array.isArray(loadedObj.lessons)
        ? loadedObj.lessons
        : Array.isArray(courseObj?.chapters)
        ? courseObj.chapters
        : null;

      if (rawChapters && rawChapters.length > 0) {
        const courseRaw = courseObj || loadedObj;
        const courseMeta = extractCourseMetaFromObject(courseRaw);
        const lessons = rawChapters.map((ch: unknown, idx: number) =>
          parseQuestObject(ch, `lesson_${idx + 1}.yaml`)
        );
        return { courseMeta, lessons };
      }
    }
    return { lessons: [parseQuestObject(loaded, fallbackFileName)] };
  } catch (err) {
    console.error(isJsonInput ? 'JSON Book Parse Error:' : 'YAML Book Parse Error:', err);
    if (isJsonInput && err instanceof Error && err.message.startsWith('Помилка синтаксису JSON')) {
      throw err;
    }
    throw new Error(
      isJsonInput
        ? 'Помилка зчитування JSON-структури курсу. Перевірте синтаксис.'
        : 'Помилка зчитування YAML-структури курсу. Перевірте синтаксис.'
    );
  }
}

export function parseSubjectManifest(
  yamlContent: string,
  fallbackId: string = 'custom_subject'
): Partial<SubjectConfig> {
  const doc = asRecord(safeLoadYaml(yamlContent));
  if (!doc) {
    return { id: fallbackId, name: fallbackId, description: 'Навчальний предмет', iconName: '📘', isAvailable: true };
  }
  const attribution = normalizeAttribution(doc);
  return {
    id: String(doc.id || fallbackId),
    name: String(doc.name || doc.title || fallbackId),
    description: String(doc.description || 'Навчальний курс'),
    iconName: String(doc.iconName || doc.icon || '📘'),
    subjectCategory: doc.subjectCategory ? String(doc.subjectCategory) : String(doc.id || fallbackId),
    authorLabel:
      attribution?.authorLabel ||
      (doc.authorLabel ? String(doc.authorLabel) : doc.author ? String(doc.author) : undefined),
    attribution,
    gradeId: doc.gradeId !== undefined ? String(doc.gradeId) : doc.grade !== undefined ? String(doc.grade) : undefined,
    isAvailable: doc.isAvailable !== undefined ? Boolean(doc.isAvailable) : true,
    keepsakes: parseKeepsakesList(doc.keepsakes, {
      subjectId: String(doc.id || fallbackId),
    }),
  };
}

export function parseCharacterYaml(yamlContent: string): ParsedCharacterYaml[] | ParsedCharacterYaml {
  const rawDoc = safeLoadYaml(yamlContent);
  const doc = asRecord(rawDoc);
  const registerOne = (rawChar: unknown): ParsedCharacterYaml => {
    const c = asRecord(rawChar) || {};
    const voice = asRecord(c.voice) || {};
    const name = String(c.name || c.speaker || 'Персонаж');
    const id = String(c.id || name.toLowerCase().replace(/\s+/g, '_'));
    const pitch = Number(voice.pitch ?? voice.basePitch ?? c.pitch ?? c.pitchMultiplier) || 1.0;
    const speed = Number(voice.speed ?? c.speed ?? c.speedMultiplier) || 1.0;
    const tone = String(voice.tone ?? c.tone ?? c.toneLabel ?? 'Стандарт');

    advancedFormantSynth.registerVoiceProfile(name, {
      speakerId: id,
      pitchMultiplier: pitch,
      speedMultiplier: speed,
      toneLabel: tone,
    });

    const rawDesc = c.description ?? c.role;
    return {
      id,
      name,
      avatar: String(c.avatar || c.emoji || c.icon || '👤'),
      voice: { pitch, speed, tone },
      description: typeof rawDesc === 'string' ? rawDesc : undefined,
    };
  };

  if (doc && Array.isArray(doc.avatars || doc.characters)) {
    const list = (doc.avatars || doc.characters) as unknown[];
    return list.map(registerOne);
  }
  return registerOne(doc || {});
}
