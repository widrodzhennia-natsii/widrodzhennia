import { StoryBlock } from '../../core/contracts/campaign.contract';
import { SubjectConfig, WorldMapSchema } from '../../curriculum/types';
import { advancedFormantSynth } from '../../core/audio/formant-synth';
import { LessonDefaults, ParsedCharacterYaml, ParsedYamlQuest } from './yamlTypes';
import { looksLikeJson, safeLoadJson, safeLoadYaml } from './yamlSyntaxSanitizer';
import { extractRawBlocksArray } from './yamlFieldExtractors';
import { mapObjectBlocks } from './blockNormalizer';
import { normalizeWorldMapObject } from './worldMapParser';

function humanizeFallbackTitle(fallbackFileName: string, topic?: string): string {
  if (topic && topic.trim()) return topic.trim();
  if (!fallbackFileName) return 'Навчальний урок';
  const base = fallbackFileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base || /^(lesson|chapter|quest|topic)\s*\d*$/i.test(base)) {
    return 'Навчальний урок';
  }
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function parseQuestObject(loaded: any, fallbackFileName: string = ''): ParsedYamlQuest {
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
    const firstInfo: any = pipeline.find(
      (b: any) => b.type === 'block_anchor_fact' || b.type === 'block_theory_rule'
    );
    return {
      id: questId,
      title,
      description: firstInfo?.contentSummary || firstInfo?.ruleSummary || '',
      pipeline,
    };
  }

  if (typeof loaded === 'object') {
    const metaBlock =
      (loaded.meta && typeof loaded.meta === 'object' && loaded.meta) ||
      (loaded.metadata && typeof loaded.metadata === 'object' && loaded.metadata) ||
      (loaded.header && typeof loaded.header === 'object' && loaded.header) ||
      null;
    const baseDoc = metaBlock ? { ...metaBlock, ...loaded } : loaded;

    const nested =
      baseDoc.lesson ||
      baseDoc.chapter ||
      baseDoc.scenario ||
      baseDoc.quest ||
      baseDoc.data ||
      baseDoc.module ||
      baseDoc.unit ||
      baseDoc.topic ||
      baseDoc.course ||
      baseDoc.episode ||
      baseDoc.curriculum ||
      (baseDoc.content && typeof baseDoc.content === 'object' && !Array.isArray(baseDoc.content)
        ? baseDoc.content
        : null);

    const doc =
      nested && typeof nested === 'object' && !Array.isArray(nested) && extractRawBlocksArray(baseDoc).length === 0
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
    const islandStageName = doc.islandStageName || doc.location || doc.stage || undefined;
    const gradeId = doc.gradeId ?? doc.grade;
    const subjectId = doc.subjectId ?? doc.subject;
    const copilotAdvice = doc.copilotAdvice ? String(doc.copilotAdvice) : undefined;
    const docVars = doc.vars && typeof doc.vars === 'object' && !Array.isArray(doc.vars) ? doc.vars : undefined;

    const lessonDefaults: LessonDefaults = {
      speaker: doc.speaker ? String(doc.speaker) : undefined,
      speakerAvatar: doc.speakerAvatar ? String(doc.speakerAvatar) : undefined,
      islandStageName: islandStageName ? String(islandStageName) : undefined,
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
      const infoBlock: any = pipeline.find(
        (b: any) => b.type === 'block_anchor_fact' || b.type === 'block_theory_rule'
      );
      description = infoBlock?.contentSummary || infoBlock?.ruleSummary || '';
    }

    let mapTopology: WorldMapSchema | undefined = undefined;
    if (doc.mapTopology && typeof doc.mapTopology === 'object') {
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
          .filter((a: any) => a && typeof a === 'object' && a.title && a.associativeHook)
          .map((a: any) => ({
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
              a.miniCheck && typeof a.miniCheck === 'object' && a.miniCheck.question
                ? {
                    question: String(a.miniCheck.question).trim(),
                    options: Array.isArray(a.miniCheck.options)
                      ? a.miniCheck.options.map((o: any) => String(o))
                      : undefined,
                    correctIndex:
                      typeof a.miniCheck.correctIndex === 'number'
                        ? a.miniCheck.correctIndex
                        : undefined,
                    expectedAnswer:
                      a.miniCheck.expectedAnswer !== undefined
                        ? String(a.miniCheck.expectedAnswer)
                        : undefined,
                    explanation: a.miniCheck.explanation
                      ? String(a.miniCheck.explanation).trim()
                      : undefined,
                    vars:
                      a.miniCheck.vars && typeof a.miniCheck.vars === 'object'
                        ? a.miniCheck.vars
                        : undefined,
                  }
                : undefined,
          }))
      : undefined;

    return {
      id: questId,
      grade: doc.grade,
      gradeId: gradeId !== undefined ? String(gradeId) : undefined,
      subject: doc.subject,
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
      pipeline,
    };
  }

  throw new Error('YAML не містить коректної структури об’єкта');
}

function loadStructuredDocument(rawContent: string): any {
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

function isLessonObjectLike(entry: any): boolean {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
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

function extractCourseMetaFromObject(courseRaw: any): Partial<SubjectConfig> {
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
    authorLabel: courseRaw.authorLabel
      ? String(courseRaw.authorLabel)
      : courseRaw.author
      ? String(courseRaw.author)
      : undefined,
    gradeId: courseRaw.gradeId
      ? String(courseRaw.gradeId)
      : courseRaw.grade
      ? String(courseRaw.grade)
      : undefined,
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
      loaded.forEach((entry, idx) => {
        const nestedChapters = Array.isArray(entry?.chapters)
          ? entry.chapters
          : Array.isArray(entry?.lessons)
          ? entry.lessons
          : null;
        if (nestedChapters && nestedChapters.length > 0) {
          if (!courseMeta) {
            courseMeta = extractCourseMetaFromObject(entry);
          }
          nestedChapters.forEach((ch: any, chIdx: number) => {
            lessons.push(parseQuestObject(ch, `lesson_${lessons.length + chIdx + 1}.yaml`));
          });
        } else {
          lessons.push(parseQuestObject(entry, `lesson_${idx + 1}.yaml`));
        }
      });
      return { courseMeta, lessons };
    }

    if (loaded && typeof loaded === 'object' && !Array.isArray(loaded)) {
      const rawChapters = Array.isArray(loaded.chapters)
        ? loaded.chapters
        : Array.isArray(loaded.lessons)
        ? loaded.lessons
        : Array.isArray(loaded.course?.chapters)
        ? loaded.course.chapters
        : null;

      if (rawChapters && rawChapters.length > 0) {
        const courseRaw = loaded.course && typeof loaded.course === 'object' ? loaded.course : loaded;
        const courseMeta = extractCourseMetaFromObject(courseRaw);
        const lessons = rawChapters.map((ch: any, idx: number) =>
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
  const doc = safeLoadYaml(yamlContent);
  if (!doc || typeof doc !== 'object') {
    return { id: fallbackId, name: fallbackId, description: 'Навчальний предмет', iconName: '📘', isAvailable: true };
  }
  return {
    id: String(doc.id || fallbackId),
    name: String(doc.name || doc.title || fallbackId),
    description: String(doc.description || 'Навчальний курс'),
    iconName: String(doc.iconName || doc.icon || '📘'),
    subjectCategory: doc.subjectCategory ? String(doc.subjectCategory) : String(doc.id || fallbackId),
    authorLabel: doc.authorLabel ? String(doc.authorLabel) : doc.author ? String(doc.author) : undefined,
    gradeId: doc.gradeId !== undefined ? String(doc.gradeId) : doc.grade !== undefined ? String(doc.grade) : undefined,
    isAvailable: doc.isAvailable !== undefined ? Boolean(doc.isAvailable) : true,
  };
}

export function parseCharacterYaml(yamlContent: string): ParsedCharacterYaml[] | ParsedCharacterYaml {
  const doc = safeLoadYaml(yamlContent);
  const registerOne = (c: any): ParsedCharacterYaml => {
    const name = String(c?.name || c?.speaker || 'Персонаж');
    const id = String(c?.id || name.toLowerCase().replace(/\s+/g, '_'));
    const pitch = Number(c?.voice?.pitch ?? c?.voice?.basePitch ?? c?.pitch ?? c?.pitchMultiplier) || 1.0;
    const speed = Number(c?.voice?.speed ?? c?.speed ?? c?.speedMultiplier) || 1.0;
    const tone = String(c?.voice?.tone ?? c?.tone ?? c?.toneLabel ?? 'Стандарт');

    advancedFormantSynth.registerVoiceProfile(name, {
      speakerId: id,
      pitchMultiplier: pitch,
      speedMultiplier: speed,
      toneLabel: tone,
    });

    return {
      id,
      name,
      avatar: String(c?.avatar || c?.emoji || c?.icon || '👤'),
      voice: { pitch, speed, tone },
      description: c?.description || c?.role,
    };
  };

  if (doc && Array.isArray(doc.avatars || doc.characters)) {
    return (doc.avatars || doc.characters).map(registerOne);
  }
  return registerOne(doc || {});
}
