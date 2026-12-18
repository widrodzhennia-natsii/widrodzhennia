import { describe, expect, it } from 'vitest';
import {
  EDUCATION_DOMAIN_ORDER,
  EDUCATION_SUBJECT_CATALOG,
  getSubjectDisplayInfo,
  resolveSubjectTagBuckets,
} from '../../../core/curriculum/educationSubjectCatalog';
import { canonicalizeSubjectKey } from '../../../core/pedagogy/subjectIdentity';
import { getSubjectCategoryName } from '../../../services/content/subjectFallbackCatalog';
import { EngineRegistry } from '../../../engines/registry';
import {
  GUIDE_WIDGET_EXAMPLES,
  SUBJECT_FILTERS,
  matchesGuideSubjectFilter,
} from '../presets/authorGuideCatalog';
import {
  PROMPT_SUBJECT_OPTIONS,
  getAllowedInlineTagsForContext,
  getAllowedWidgetsForContext,
  getRecommendedEnginesForContext,
  normalizePromptSubject,
} from '../presets/promptTagRegistry';
import { composeTieredPrompt } from '../presets/promptSpecComposer';

describe('Unified Education Subject Catalog & Stage 1 Parity', () => {
  it('covers 25+ Ukrainian school subjects grouped across all 6 core educational domains', () => {
    expect(EDUCATION_SUBJECT_CATALOG.length).toBeGreaterThanOrEqual(25);
    const coveredDomains = new Set(EDUCATION_SUBJECT_CATALOG.map((s) => s.domain));
    for (const dom of EDUCATION_DOMAIN_ORDER) {
      expect(coveredDomains.has(dom), `Missing subjects in domain: ${dom}`).toBe(true);
    }
  });

  it('syncs PROMPT_SUBJECT_OPTIONS and authorGuide SUBJECT_FILTERS with EDUCATION_SUBJECT_CATALOG', () => {
    const promptIds = new Set(PROMPT_SUBJECT_OPTIONS.map((o) => o.id));
    const guideIds = new Set(SUBJECT_FILTERS.map((o) => o.id));

    for (const subj of EDUCATION_SUBJECT_CATALOG) {
      expect(promptIds.has(subj.id as any), `Missing in PROMPT_SUBJECT_OPTIONS: ${subj.id}`).toBe(true);
      expect(guideIds.has(subj.id as any), `Missing in SUBJECT_FILTERS: ${subj.id}`).toBe(true);
    }
  });

  it('resolves Ukrainian aliases, grade prefixes, and custom Cyrillic subject names accurately', () => {
    expect(getSubjectCategoryName('chemistry')).toBe('Хімія');
    expect(getSubjectCategoryName('world_literature')).toBe('Зарубіжна література');
    expect(getSubjectCategoryName('law')).toBe('Правознавство');
    expect(getSubjectCategoryName('Робототехніка та Arduino')).toBe('Робототехніка та Arduino');

    expect(canonicalizeSubjectKey('grade_7_хімія')).toBe('chemistry');
    expect(canonicalizeSubjectKey('алгебра')).toBe('algebra');
    expect(canonicalizeSubjectKey('grade_9_english')).toBe('foreign');

    expect(normalizePromptSubject('Хімія')).toBe('chemistry');
    expect(normalizePromptSubject('Географія')).toBe('geography');
    expect(normalizePromptSubject('Правознавство')).toBe('law');

    const customInfo = getSubjectDisplayInfo('Фінансова грамотність на практиці', 'social');
    expect(customInfo.label).toBe('Фінансова грамотність на практиці');
    expect(customInfo.domain).toBe('social');
    expect(customInfo.isCatalogSubject).toBe(false);
    expect(customInfo.defaultBookTitle).toBe('');

    expect(getSubjectDisplayInfo('правопис_і_мовлення').isCatalogSubject).toBe(false);
    expect(getSubjectDisplayInfo('правопис_і_мовлення').defaultBookTitle).toBe('');
  });

  it('provides domain-fallback widgets, inline tags, and engines for chemistry, geography, law, and custom subjects', () => {
    for (const subjectId of ['chemistry', 'geography', 'law', 'economics', 'world_literature'] as const) {
      expect(resolveSubjectTagBuckets(subjectId).length).toBeGreaterThan(0);
      expect(getAllowedWidgetsForContext('7-9', subjectId).length).toBeGreaterThan(0);
      expect(getAllowedInlineTagsForContext('7-9', subjectId).length).toBeGreaterThan(0);
      expect(getRecommendedEnginesForContext('7-9', subjectId).length).toBeGreaterThan(0);
      expect(EngineRegistry.getRecommendedEnginesWithFallbacks(subjectId, 8).engines.length).toBeGreaterThan(0);
    }

    const customRes = EngineRegistry.getRecommendedEnginesWithFallbacks('Робототехніка', 7, 'informatics');
    expect(customRes.engines.length).toBeGreaterThan(0);

    const matchingChemWidgets = GUIDE_WIDGET_EXAMPLES.filter((w) =>
      matchesGuideSubjectFilter(w.subjects, 'chemistry')
    );
    expect(matchingChemWidgets.length).toBeGreaterThan(0);
  });

  it('composes bounded AI prompts for extended school subjects like chemistry and geography', () => {
    const chemPrompt = composeTieredPrompt({
      gradeBand: '7-9',
      subject: 'chemistry',
      outputFormat: 'yaml',
      selectedEngineIds: [],
      includeVarsAndProfiles: true,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(chemPrompt.promptText).toContain('Хімія');
    expect(chemPrompt.promptText).toContain('subjectId: "chemistry"');
    expect(chemPrompt.includedWidgetIds.length).toBeGreaterThan(0);
    expect(chemPrompt.estimatedTokens).toBeLessThanOrEqual(1500);
  });
});
