import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  aggregateSubjectAttribution,
  getSafeExternalHttpUrl,
  mergeContentAttributions,
  normalizeAttribution,
  resolveChapterVerificationMarker,
  resolveLicenseDetails,
  resolveShareSplit,
} from '../curriculum/attributionHelper';
import {
  parseBookLessonsYaml,
  parseQuestYaml,
  parseSubjectManifest,
} from '../../services/yaml/questAndManifestParser';
import { serializeLessonToYaml } from '../export/course-exporter';
import { BookAttributionContent } from '../../features/curriculum/BookAttributionModal';
import { BookshelfView } from '../../components/layout/BookshelfView';
import { ClassicTopicListView } from '../../components/layout/ClassicTopicListView';
import {
  PROMPT_PRESETS,
  composeTieredPrompt,
} from '../../features/author-studio/presets/promptSpecComposer';
import type { Chapter, SubjectConfig } from '../../curriculum/types';

describe('Book Attribution, Licensing & Per-Chapter Co-authorship', () => {
  it('normalizes AI provenance, license presets, custom permissions, and co-authors', () => {
    const attr = normalizeAttribution({
      author: 'Олена Ковальчук',
      coAuthors: [
        { name: 'Олена Ковальчук', role: 'Методика', kind: 'human' },
        { name: 'Claude 3.7', role: 'Чернетка задач', kind: 'ai', aiModel: 'Claude 3.7' },
      ],
      originKind: 'ai_generated_reviewed',
      aiModel: 'Gemini 2.5 Pro',
      license: 'CC0 1.0',
      sourceTitle: 'Відкрита збірка завдань',
      sourceUrl: 'https://example.org/open-math',
      version: '1.2',
      updatedYear: '2026',
    });

    expect(attr).toBeDefined();
    expect(attr?.authorLabel).toBe('Олена Ковальчук');
    expect(attr?.originKind).toBe('ai_generated_reviewed');
    expect(attr?.aiModel).toBe('Gemini 2.5 Pro');
    expect(attr?.licenseId).toBe('cc0');
    expect(attr?.creators).toHaveLength(2);

    const resolved = resolveLicenseDetails(attr);
    expect(resolved.presetId).toBe('cc0');
    expect(resolved.shortCode).toBe('CC0 1.0');
    expect(resolved.permissions.canCopy).toBe(true);
    expect(resolved.permissions.canModify).toBe(true);
    expect(resolved.permissions.canCommercialUse).toBe(true);
    expect(resolved.permissions.requiresAttribution).toBe(false);
  });

  it('supports custom license objects with granular permission overrides', () => {
    const attr = normalizeAttribution({
      authorLabel: 'Школа «Джерело»',
      license: {
        id: 'custom',
        name: 'Шкільна ліцензія 2026',
        summary: 'Дозволено друк у школі та адаптацію вчителями, без комерції.',
        permissions: {
          canCopy: true,
          canModify: true,
          canCommercialUse: false,
          requiresAttribution: true,
        },
      },
    });

    const resolved = resolveLicenseDetails(attr, true);
    expect(resolved.presetId).toBe('custom');
    expect(resolved.title).toBe('Шкільна ліцензія 2026');
    expect(resolved.permissions.canCopy).toBe(true);
    expect(resolved.permissions.canModify).toBe(true);
    expect(resolved.permissions.canCommercialUse).toBe(false);
    expect(resolved.permissions.requiresAttribution).toBe(true);
  });

  it('sanitizes unsafe URLs while preserving valid https links', () => {
    expect(getSafeExternalHttpUrl('https://creativecommons.org/licenses/by/4.0/')).toBe(
      'https://creativecommons.org/licenses/by/4.0/'
    );
    expect(getSafeExternalHttpUrl('javascript:alert(1)')).toBeUndefined();
    expect(getSafeExternalHttpUrl('data:text/html,<script>')).toBeUndefined();
  });

  it('parses manifest & multi-chapter course YAML with per-chapter co-authorship and round-trips export', () => {
    const manifest = parseSubjectManifest(`
id: custom_open_bio
name: Біологія відкритого світу
authorLabel: Редакція «Освіта»
attribution:
  originKind: ai_assisted
  aiModel: Gemini 2.5
  licenseId: cc_by
  provenanceNote: Структура авторська, приклади доопрацьовані з ШІ.
`);

    expect(manifest.attribution?.licenseId).toBe('cc_by');
    expect(manifest.attribution?.aiModel).toBe('Gemini 2.5');
    expect(manifest.authorLabel).toBe('Редакція «Освіта»');

    const parsedBook = parseBookLessonsYaml(`
id: custom_open_bio
title: Біологія відкритого світу
author: Редакція «Освіта»
license: CC BY 4.0
chapters:
  - id: ch_cell
    title: Будова клітини
    authorLabel: Іван Мельник
    attribution:
      originKind: human_authored
      licenseId: cc0
      creators:
        - name: Іван Мельник
          role: Автор глави
    blocks:
      - type: theory
        title: Клітина
        text: Основна одиниця живого.
  - id: ch_dna
    title: Генетичний код
    attribution:
      authorLabel: Марія Лисенко
      originKind: ai_generated_reviewed
      aiModel: GPT-4o
      licenseId: cc_by_nc
    blocks:
      - type: theory
        title: ДНК
        text: Носій спадкової інформації.
`);

    expect(parsedBook.courseMeta?.attribution?.licenseId).toBe('cc_by');
    expect(parsedBook.lessons).toHaveLength(2);
    expect(parsedBook.lessons[0].attribution?.licenseId).toBe('cc0');
    expect(parsedBook.lessons[0].authorLabel).toBe('Іван Мельник');
    expect(parsedBook.lessons[1].attribution?.aiModel).toBe('GPT-4o');
    expect(parsedBook.lessons[1].attribution?.licenseId).toBe('cc_by_nc');

    const exportedYaml = serializeLessonToYaml({
      id: parsedBook.lessons[1].id,
      title: parsedBook.lessons[1].title,
      authorLabel: parsedBook.lessons[1].authorLabel,
      attribution: parsedBook.lessons[1].attribution,
      blocks: parsedBook.lessons[1].pipeline,
    });
    const reParsed = parseQuestYaml(exportedYaml);
    expect(reParsed.authorLabel).toBe('Марія Лисенко');
    expect(reParsed.attribution?.licenseId).toBe('cc_by_nc');
    expect(reParsed.attribution?.aiModel).toBe('GPT-4o');
  });

  const makeChapter = (
    overrides: Partial<Chapter> & Pick<Chapter, 'id' | 'title' | 'description'>
  ): Chapter => ({
    ...overrides,
    lesson: {
      id: overrides.id,
      title: overrides.title,
      description: overrides.description,
      storyText: '',
      conceptTitle: overrides.title,
      conceptBreakdown: {
        number1: 1,
        tens1: 0,
        ones1: 1,
        number2: 1,
        tens2: 0,
        ones2: 1,
        sumTens: 0,
        sumOnes: 2,
        totalSum: 2,
      },
      recognitionQuestion: {
        id: 'rq_1',
        question: 'Q',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'E',
      },
      multipleChoiceTasks: [],
      notebookManualTasks: [],
      independentChallengeTask: {
        id: 'ic_1',
        title: 'Task',
        contextStory: '',
        notebookPrompt: '',
        question: 'Q',
        correctAnswer: '1',
        hint: 'H',
        reward: { wood: 1, stone: 1, energy: 1 },
      },
    },
  });

  it('aggregates unique contributors across chapters and flags mixed licenses', () => {
    const chapters: Chapter[] = [
      makeChapter({
        id: 'ch_1',
        title: 'Глава 1: Вступ',
        description: 'Перша глава',
        authorLabel: 'Дмитро Савченко',
        attribution: {
          authorLabel: 'Дмитро Савченко',
          originKind: 'human_authored',
          licenseId: 'cc0',
        },
      }),
      makeChapter({
        id: 'ch_2',
        title: 'Глава 2: Дослідження з ШІ',
        description: 'Друга глава',
        attribution: {
          authorLabel: 'Софія Бондар',
          originKind: 'ai_generated_reviewed',
          aiModel: 'Gemini 2.5',
          licenseId: 'cc_by_nc',
          creators: [
            { name: 'Софія Бондар', role: 'Редакторка глави', kind: 'human' },
            { name: 'Gemini 2.5', role: 'Генерація вправ', kind: 'ai', aiModel: 'Gemini 2.5' },
          ],
        },
      }),
    ];

    const subject: SubjectConfig = {
      id: 'custom_mix',
      name: 'Природознавство',
      description: 'Збірний курс',
      iconName: '🌿',
      isAvailable: true,
      isCustom: true,
      authorLabel: 'Олег Ткачук',
      attribution: {
        authorLabel: 'Олег Ткачук',
        originKind: 'third_party',
        licenseId: 'cc_by',
        sourceTitle: 'Відкрита бібліотека',
        sourceUrl: 'https://example.org/lib',
      },
      chapters,
    };

    const agg = aggregateSubjectAttribution(subject, chapters);
    expect(agg.hasChapterOverrides).toBe(true);
    expect(agg.hasMixedLicenses).toBe(true);
    expect(agg.contributors.map((c) => c.name)).toEqual([
      'Олег Ткачук',
      'Дмитро Савченко',
      'Софія Бондар',
      'Gemini 2.5',
    ]);
    expect(agg.chapterRows[0].licenseShortCode).toBe('CC0 1.0');
    expect(agg.chapterRows[1].licenseShortCode).toBe('CC BY-NC 4.0');
    expect(agg.compactBannerBadge).toContain('CC BY 4.0');
    expect(agg.compactBannerBadge).toContain('співавторів: 4');
  });

  it('renders BookAttributionModal with license permissions and per-chapter co-authors and BookshelfView with Info button', () => {
    const chapters: Chapter[] = [
      makeChapter({
        id: 'ch_a',
        title: 'Символ і образ',
        description: 'Теорія',
        attribution: {
          authorLabel: 'Аліна Кравченко',
          licenseId: 'cc0',
          originKind: 'human_authored',
        },
      }),
      makeChapter({
        id: 'ch_b',
        title: 'ШІ-тренажер',
        description: 'Практика',
        attribution: {
          authorLabel: 'Тарас Гнатюк',
          licenseId: 'cc_by_nc',
          originKind: 'ai_assisted',
          aiModel: 'Gemini Flash',
        },
      }),
    ];

    const subject: SubjectConfig = {
      id: 'lit_open',
      name: 'Сучасна література',
      description: 'Колективний курс',
      iconName: '📚',
      isAvailable: true,
      isCustom: true,
      attribution: {
        authorLabel: 'Клуб словесності',
        originKind: 'third_party',
        licenseId: 'cc_by',
        sourceTitle: 'Портал відкритих уроків',
        sourceUrl: 'https://example.org/lit',
      },
      chapters,
    };

    const modalHtml = renderToStaticMarkup(
      React.createElement(BookAttributionContent, {
        subject,
        chaptersOverride: chapters,
        onClose: () => {},
      })
    );

    expect(modalHtml).toContain('Походження, участь ШІ та внесок людини');
    expect(modalHtml).toContain('Ліцензія та права використання');
    expect(modalHtml).toContain('CC BY 4.0');
    expect(modalHtml).toContain('Аліна Кравченко');
    expect(modalHtml).toContain('Тарас Гнатюк');
    expect(modalHtml).toContain('Gemini Flash');
    expect(modalHtml).toContain('CC0 1.0');
    expect(modalHtml).toContain('CC BY-NC 4.0');
    expect(modalHtml).toContain('https://example.org/lit');
    expect(modalHtml).not.toContain('<a ');
    expect(modalHtml).not.toContain('target="_blank"');
    expect(modalHtml).not.toContain('https://creativecommons.org/');

    const noExplicitLicenseHtml = renderToStaticMarkup(
      React.createElement(BookAttributionContent, {
        subject: {
          ...subject,
          isCustom: false,
          attribution: {
            authorLabel: 'Базова редакція',
            originKind: 'ai_assisted',
          },
        },
        chaptersOverride: [],
        onClose: () => {},
      })
    );
    expect(noExplicitLicenseHtml).not.toContain('Ліцензія та права використання');
    expect(noExplicitLicenseHtml).not.toContain('<a ');

    const explicitLicenseUrlHtml = renderToStaticMarkup(
      React.createElement(BookAttributionContent, {
        subject: {
          ...subject,
          attribution: {
            ...subject.attribution,
            licenseUrl: 'https://example.org/custom-license-text',
          },
        },
        chaptersOverride: [],
        onClose: () => {},
      })
    );
    expect(explicitLicenseUrlHtml).toContain('https://example.org/custom-license-text');
    expect(explicitLicenseUrlHtml).not.toContain('<a ');
    expect(explicitLicenseUrlHtml).not.toContain('target="_blank"');

    const shelfHtml = renderToStaticMarkup(
      React.createElement(BookshelfView, {
        selectedGradeId: 'grade-05',
        onBackToDoors: () => {},
        onOpenSubject: () => {},
      })
    );
    expect(shelfHtml).toContain('Інфо');
    expect(shelfHtml).toContain('Тестується');
    expect(shelfHtml).toContain('можливі неточності');
  });

  it('normalizes human roles, AI/human percentage splits, per-modality breakdown, and verification/endorsement statuses', () => {
    expect(resolveShareSplit(70, undefined)).toEqual({
      aiSharePercent: 70,
      humanSharePercent: 30,
    });
    expect(resolveShareSplit(80, 40)).toEqual({
      aiSharePercent: 67,
      humanSharePercent: 33,
    });

    const attr = normalizeAttribution({
      originKind: 'ai_generated_reviewed',
      aiModel: 'Gemini 2.5',
      humanRoles: ['authoring', 'editing', 'review', 'mentoring', 'normalization'],
      aiSharePercent: 65,
      modalityBreakdown: {
        text: { originKind: 'ai_assisted', aiSharePercent: 60, humanSharePercent: 40 },
        minigames: { originKind: 'ai_generated', aiModel: 'Claude 3.7', aiSharePercent: 90 },
        tasks: 'human_authored',
      },
      reviewStatus: 'expert_approved',
      reviewedBy: 'Кафедра математики (д-р І. Петренко)',
      endorsedBy: 'Методична рада ліцею №12',
      reviewNote: 'Перевірено формули й інтерактивні завдання для 5 класу.',
      licenseId: 'cc_by',
    });

    expect(attr?.humanRoles).toEqual([
      'authoring',
      'editing',
      'review',
      'mentoring',
      'normalization',
    ]);
    expect(attr?.aiSharePercent).toBe(65);
    expect(attr?.humanSharePercent).toBe(35);
    expect(attr?.modalityBreakdown).toHaveLength(3);
    expect(attr?.modalityBreakdown?.find((m) => m.modality === 'minigames')?.aiSharePercent).toBe(90);
    expect(attr?.modalityBreakdown?.find((m) => m.modality === 'tasks')?.originKind).toBe('human_authored');
    expect(attr?.reviewStatus).toBe('expert_approved');
    expect(attr?.reviewedBy).toContain('Кафедра математики');
    expect(attr?.endorsedBy).toContain('Методична рада');

    const merged = mergeContentAttributions(attr, {
      reviewStatus: undefined,
      licenseId: 'cc0',
    });
    expect(merged?.reviewStatus).toBe('expert_approved');
    expect(merged?.licenseId).toBe('cc0');
    expect(merged?.aiSharePercent).toBe(65);
  });

  it('renders verification disclaimers, % split, modality table, and per-topic verification markers', () => {
    const chUnverified = makeChapter({
      id: 'ch_unv',
      title: 'Дроби без перевірки',
      description: 'Новий чорновий матеріал',
      attribution: {
        originKind: 'ai_generated',
        aiModel: 'Gemini 2.5',
        aiSharePercent: 90,
        humanSharePercent: 10,
        humanRoles: ['mentoring'],
        reviewStatus: 'unverified',
        reviewNote: 'Згенеровано ШІ, потрібна звірка прикладів учителем.',
      },
    });
    const chApproved = makeChapter({
      id: 'ch_ok',
      title: 'Відсотки',
      description: 'Затверджена тема',
      attribution: {
        authorLabel: 'Н. Мельник',
        originKind: 'ai_assisted',
        aiSharePercent: 30,
        humanSharePercent: 70,
        humanRoles: ['authoring', 'review', 'normalization'],
        reviewStatus: 'institution_endorsed',
        endorsedBy: 'Інститут інноваційної освіти',
      },
    });

    const subject: SubjectConfig = {
      id: 'math_test',
      name: 'Математика (експериментальний курс)',
      description: 'Курс із кількох модулів',
      iconName: '📐',
      isAvailable: true,
      isCustom: true,
      attribution: {
        authorLabel: 'Спільнота вчителів',
        originKind: 'ai_assisted',
        aiModel: 'Gemini 2.5',
        aiSharePercent: 55,
        humanSharePercent: 45,
        humanRoles: ['editing', 'review', 'normalization'],
        reviewStatus: 'testing',
        modalityBreakdown: [
          { modality: 'text', originKind: 'ai_assisted', aiSharePercent: 50, humanSharePercent: 50 },
          { modality: 'minigames', originKind: 'ai_generated', aiSharePercent: 95, humanSharePercent: 5 },
        ],
      },
      chapters: [chUnverified, chApproved],
    };

    expect(resolveChapterVerificationMarker(chUnverified, subject).status).toBe('unverified');
    expect(resolveChapterVerificationMarker(chApproved, subject).status).toBe('institution_endorsed');

    const modalHtml = renderToStaticMarkup(
      React.createElement(BookAttributionContent, {
        subject,
        chaptersOverride: [chUnverified, chApproved],
        onClose: () => {},
      })
    );

    expect(modalHtml).toContain('Етап тестування та пілотної перевірки');
    expect(modalHtml).toContain('можливі окремі помилки');
    expect(modalHtml).toContain('Участь людини: 45%');
    expect(modalHtml).toContain('Участь ШІ: 55%');
    expect(modalHtml).toContain('Ролі людини');
    expect(modalHtml).toContain('Що саме створено людиною чи ШІ за типами матеріалів');
    expect(modalHtml).toContain('Мініігри та симулятори');
    expect(modalHtml).toContain('Інститут інноваційної освіти');

    const unverifiedModalHtml = renderToStaticMarkup(
      React.createElement(BookAttributionContent, {
        subject: {
          ...subject,
          attribution: {
            ...subject.attribution,
            reviewStatus: 'unverified',
          },
        },
        chaptersOverride: [chUnverified, chApproved],
        onClose: () => {},
      })
    );
    expect(unverifiedModalHtml).toContain('можливі помилки та неточності');

    const topicsHtml = renderToStaticMarkup(
      React.createElement(ClassicTopicListView, {
        subjectName: subject.name,
        subject,
        chapters: [chUnverified, chApproved],
        currentChapterIndex: 0,
        startedQuestIds: [],
        completedQuestIds: [],
        onSelectChapter: () => {},
      })
    );

    expect(topicsHtml).toContain('Не перевірено');
    expect(topicsHtml).toContain('можливі неточності');
    expect(topicsHtml).toContain('Рекомендовано');
    expect(topicsHtml).toContain('ШІ 90%');
  });

  it('includes compact attribution and verification instructions in AI prompts within token limits', () => {
    const standard = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      outputFormat: 'json',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(standard.promptText).toContain('modalityBreakdown');
    expect(standard.promptText).toContain('reviewStatus:"unverified"');
    expect(standard.promptText).toContain('humanRoles');
    expect(standard.estimatedTokens).toBeLessThanOrEqual(1500);

    const game = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      outputFormat: 'json',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'external_game',
      includeFewShot: false,
    });
    expect(game.promptText).toContain('reviewStatus:"unverified"');
    expect(game.promptText).toContain('aiSharePercent');
    expect(game.estimatedTokens).toBeLessThanOrEqual(1200);

    const blueprintPreset = PROMPT_PRESETS.find((p) => p.id === 'new_subject_blueprint')!;
    const blueprint = composeTieredPrompt(
      blueprintPreset.apply({
        gradeBand: '5-6',
        subject: 'history',
        outputFormat: 'json',
        selectedEngineIds: [],
        includeVarsAndProfiles: false,
        includeAntiGuessing: false,
        includePedagogicalBridge: true,
        developmentalMode: 'none',
        includeFewShot: false,
      })
    );
    expect(blueprint.promptText).toContain('modalityBreakdown');
    expect(blueprint.promptText).toContain('reviewStatus:"unverified"');
    expect(blueprint.estimatedTokens).toBeLessThanOrEqual(1600);
  });
});
