import { beforeEach, describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { ScenarioContractValidator } from '../scenario-contract-validator';
import {
  registerImportedCanvasGame,
  resetImportedCanvasGamesRegistryForTests,
} from '../canvasGameAvailabilityStore';
import { isUnresolvedExternalGameStep } from '../../../features/story-player/blocks/blockCapabilities';
import {
  dismissExternalGameDiscovery,
  getNewlyAvailableExternalGamesForQuest,
  markExternalGamesRecentlyAdded,
  recordSkippedExternalGamesForQuest,
} from '../externalGameDiscoveryTracker';
import { ArchiveExtractor } from '../archive-extractor';
import { STORAGE_KEYS } from '../../storage/storageRegistry';
import { composeTieredPrompt } from '../../../features/author-studio/presets/promptSpecComposer';
import { StoryBlock } from '../../contracts/campaign.contract';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('External game resilience, discovery & whole-subject ZIP handling', () => {
  beforeEach(() => {
    resetImportedCanvasGamesRegistryForTests();
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('validates missing external/optional games as non-blocking PENDING_EXTERNAL_GAME warnings while keeping UNKNOWN_ENGINE_ID for unmarked typos', () => {
    const missingOptionalRes = ScenarioContractValidator.validateLessonContract({
      title: 'Урок з майбутньою грою',
      blocks: [
        {
          id: 't1',
          type: 'block_theory_rule',
          title: 'Правило',
          ruleSummary: 'Дроби показують частини цілого.',
        },
        {
          id: 'g1',
          type: 'block_interactive_sandbox',
          title: 'Гра на майбутнє',
          engineId: 'future-fraction-dash',
          blockRoleTag: 'sandbox_game',
          optional: true,
          instruction: 'Збери дроби в аркаді.',
        },
      ],
    });

    expect(missingOptionalRes.isValid).toBe(true);
    expect(missingOptionalRes.errors).toHaveLength(0);
    expect(
      missingOptionalRes.warnings.some(
        (w) => w.code === 'PENDING_EXTERNAL_GAME' && w.message.includes('future-fraction-dash')
      )
    ).toBe(true);

    // Unmarked typo must still be flagged as a blocking error
    const unmarkedTypoRes = ScenarioContractValidator.validateLessonContract({
      title: 'Урок з опечаткою',
      blocks: [
        {
          id: 'g_typo',
          type: 'block_interactive_sandbox',
          title: 'Помилка рушія',
          engineId: 'nonexistent-typo-engine',
          instruction: 'Тест.',
        },
      ],
    });

    expect(unmarkedTypoRes.isValid).toBe(false);
    expect(
      unmarkedTypoRes.errors.some((e) => e.code === 'UNKNOWN_ENGINE_ID')
    ).toBe(true);

    // Once imported/registered, even the warning clears
    registerImportedCanvasGame({
      engineId: 'future-fraction-dash',
      title: 'Fraction Dash',
      subjectId: 'math',
    });
    const resolvedRes = ScenarioContractValidator.validateLessonContract({
      title: 'Урок з наявною грою',
      blocks: [
        {
          id: 'g1',
          type: 'block_interactive_sandbox',
          title: 'Гра на майбутнє',
          engineId: 'future-fraction-dash',
          blockRoleTag: 'sandbox_game',
          optional: true,
          instruction: 'Збери дроби в аркаді.',
        },
      ],
    });
    expect(resolvedRes.isValid).toBe(true);
    expect(resolvedRes.warnings.some((w) => w.code === 'PENDING_EXTERNAL_GAME')).toBe(false);
  });

  it('silently filters missing external games from lesson steps and activates immediately once registered', () => {
    const externalSandbox: StoryBlock = {
      id: 'ext_1',
      type: 'block_interactive_sandbox',
      engineId: 'missing-orbit-game',
      config: {},
      blockRoleTag: 'sandbox_game',
      optional: true,
      instruction: 'Побудуй орбіту.',
    };
    const builtInSandbox: StoryBlock = {
      id: 'builtin_1',
      type: 'block_interactive_sandbox',
      engineId: 'fraction-slicer',
      config: {},
      instruction: 'Поділи круг.',
    };
    const bossWithFallback: StoryBlock = {
      id: 'boss_fallback',
      type: 'block_boss_challenge',
      title: 'Фінальний виклик',
      notebookPrompt: 'Скільки буде 3 * 4?',
      correctAnswer: '12',
      engineId: 'missing-boss-arcade',
      optional: true,
    };
    const bossGameOnly: StoryBlock = {
      id: 'boss_game_only',
      type: 'block_boss_challenge',
      title: 'Бос-аркада',
      notebookPrompt: 'Переможи боса.',
      correctAnswer: '',
      engineId: 'missing-boss-arcade',
      blockRoleTag: 'sandbox_game',
      optional: true,
    };

    expect(isUnresolvedExternalGameStep(externalSandbox, 'physics')).toBe(true);
    expect(isUnresolvedExternalGameStep(builtInSandbox, 'math')).toBe(false);
    expect(isUnresolvedExternalGameStep(bossWithFallback, 'math')).toBe(false);
    expect(isUnresolvedExternalGameStep(bossGameOnly, 'math')).toBe(true);

    registerImportedCanvasGame({
      engineId: 'missing-orbit-game',
      title: 'Orbit Game',
      subjectId: 'physics',
    });

    expect(isUnresolvedExternalGameStep(externalSandbox, 'physics')).toBe(false);
  });

  it('tracks skipped external games in completed lessons and surfaces a non-disruptive notice once the game arrives', () => {
    const steps: StoryBlock[] = [
      {
        id: 't1',
        type: 'block_theory_rule',
        title: 'Теорія',
        ruleSummary: 'Опорний факт.',
      },
      {
        id: 'g_future',
        type: 'block_interactive_sandbox',
        title: 'Зоряний навігатор',
        engineId: 'star-navigator',
        config: {},
        blockRoleTag: 'sandbox_game',
        optional: true,
        instruction: 'Проклади курс.',
      },
    ];

    // Student completes the lesson before the game file exists
    recordSkippedExternalGamesForQuest('quest-sky-1', 'geography', steps);
    expect(localStorage.getItem(STORAGE_KEYS.EXTERNAL_GAME_DISCOVERY)).toBeTruthy();

    // While file is still missing -> no notice
    expect(
      getNewlyAvailableExternalGamesForQuest({
        questId: 'quest-sky-1',
        subjectId: 'geography',
        steps,
        activeSteps: [steps[0]],
        completedQuestIds: ['quest-sky-1'],
        completedTaskIds: [],
      })
    ).toHaveLength(0);

    // Later, the game archive is imported
    registerImportedCanvasGame({
      engineId: 'star-navigator',
      title: 'Зоряний навігатор',
      subjectId: 'geography',
    });
    markExternalGamesRecentlyAdded(['star-navigator']);

    const notices = getNewlyAvailableExternalGamesForQuest({
      questId: 'quest-sky-1',
      subjectId: 'geography',
      steps,
      activeSteps: steps,
      completedQuestIds: ['quest-sky-1'],
      completedTaskIds: [],
    });
    expect(notices).toHaveLength(1);
    expect(notices[0].engineId).toBe('star-navigator');
    expect(notices[0].stepIndex).toBe(1);

    // Dismissing hides the notice cleanly
    dismissExternalGameDiscovery('quest-sky-1', 'star-navigator');
    expect(
      getNewlyAvailableExternalGamesForQuest({
        questId: 'quest-sky-1',
        subjectId: 'geography',
        steps,
        activeSteps: steps,
        completedQuestIds: ['quest-sky-1'],
        completedTaskIds: [],
      })
    ).toHaveLength(0);
  });

  it('ignores README.txt and games/*/README.md inside whole-subject ZIPs instead of parsing them as lessons', async () => {
    const zipBytes = zipSync({
      'subject-math/README.txt': strToU8('Інструкція по структурі папки предмета.'),
      'subject-math/subject.yaml': strToU8('id: math\nname: Математика 5 клас\n'),
      'subject-math/chapters/01-intro.yaml': strToU8(`
id: math-01
title: Натуральні числа
blocks:
  - id: b1
    type: block_theory_rule
    title: Лічба
    ruleSummary: Числа використовуються для лічби.
`),
      'subject-math/games/live-arcade/README.md': strToU8(
        '# Live Arcade\nengineId: live-arcade\nКлавіатура: int'
      ),
      'subject-math/games/live-arcade/index.html': strToU8(
        '<!doctype html><html><head><title>Жива аркада</title></head><body><canvas></canvas></body></html>'
      ),
    });

    const mockFile = {
      name: 'subject-math.zip',
      size: zipBytes.byteLength,
      arrayBuffer: async () => zipBytes.buffer.slice(zipBytes.byteOffset, zipBytes.byteOffset + zipBytes.byteLength),
    } as unknown as File;

    const extracted = await ArchiveExtractor.extract(mockFile);
    const lessonItems = extracted.lessons.filter((l) => l.fileType === 'lesson');
    const gameItems = extracted.lessons.filter((l) => l.fileType === 'canvas_game');

    expect(lessonItems).toHaveLength(1);
    expect(lessonItems[0].id).toBe('math-01');
    expect(gameItems).toHaveLength(1);
    expect(gameItems[0].canvasGameMeta?.engineId).toBe('live-arcade');
    expect(extracted.ignoredFiles.some((f) => f.endsWith('README.txt'))).toBe(true);
    expect(extracted.ignoredFiles.some((f) => f.endsWith('README.md'))).toBe(true);
  });

  it('includes unified external game tags (blockRoleTag: sandbox_game + optional: true) in AI prompts within token budgets', () => {
    const extRes = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      lessonTitle: 'Дроби',
      outputFormat: 'json',
      selectedEngineIds: [],
      developmentalMode: 'external_game',
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      includeFewShot: false,
    });
    expect(extRes.promptText).toContain('blockRoleTag:"sandbox_game"');
    expect(extRes.promptText).toContain('optional:true');
    expect(extRes.estimatedTokens).toBeLessThanOrEqual(1200);

    const lessonPrompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      outputFormat: 'json',
      selectedEngineIds: ['sandbox-game-bridge'],
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(lessonPrompt.promptText).toContain('sandbox_game');
    expect(lessonPrompt.promptText).toContain('optional:true');
    expect(lessonPrompt.estimatedTokens).toBeLessThanOrEqual(1500);
  });
});
