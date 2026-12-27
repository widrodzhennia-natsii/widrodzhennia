import { describe, expect, it } from 'vitest';
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import {
  extractOrSynthesizeGamePassport,
  extractPassportFromHtml,
  inspectCanvasGameTelemetry,
  looksLikeCanvasGameHtml,
  parsePassportDescriptor,
} from '../canvasGamePassportParser';
import { ArchiveExtractor } from '../archive-extractor';
import { ScenarioContractValidator } from '../scenario-contract-validator';
import { buildSubjectScaffoldZipBytes } from '../../../features/importer/subjectScaffoldZip';
import {
  detectMonoTheme,
  readSystemThemeTokens,
  resolveEffectivePaletteMode,
} from '../../../engines/external-canvas/themeBridge';
import {
  findBundledCanvasGame,
  listBundledCanvasGames,
} from '../bundledCanvasGamesIndex';

describe('Canvas game passport parser', () => {
  it('extracts passport from <script id="game-passport"> JSON block', () => {
    const html = `<!doctype html><html><head>
      <script type="application/json" id="game-passport">
      {
        "engineId": "Fraction-Builder",
        "title": "Конструктор дробів",
        "subject": "math",
        "sandboxPalette": "game_native",
        "themePolicy": "user_toggle",
        "defaultConfig": { "levels": 3 }
      }
      </script>
    </head><body><canvas></canvas></body></html>`;

    const passport = extractPassportFromHtml(html, 'games/fraction-builder/index.html');
    expect(passport).not.toBeNull();
    expect(passport?.engineId).toBe('fraction-builder');
    expect(passport?.title).toBe('Конструктор дробів');
    expect(passport?.sandboxPalette).toBe('game_native');
    expect(passport?.themePolicy).toBe('user_toggle');
    expect(passport?.defaultConfig).toEqual({ levels: 3 });
  });

  it('extracts passport from HTML comment and JS block comment', () => {
    const htmlComment = `<!-- GAME_PASSPORT:
engineId: orbit-lab
title: Орбітальна лабораторія
themePolicy: combine_theme
--><html><body><canvas></canvas></body></html>`;
    const p1 = extractPassportFromHtml(htmlComment, 'orbit.html');
    expect(p1?.engineId).toBe('orbit-lab');
    expect(p1?.themePolicy).toBe('combine_theme');

    const jsComment = `<script>/* GAME_PASSPORT {"id":"wave_sim","name":"Хвилі","sandboxPalette":"combine_theme"} */</script>`;
    const p2 = extractPassportFromHtml(jsComment, 'wave.html');
    expect(p2?.engineId).toBe('wave-sim');
    expect(p2?.title).toBe('Хвилі');
  });

  it('synthesizes editable draft passport from <title> and parent folder for index.html', () => {
    const html = `<html><head><title>Міст Архімеда</title></head><body><canvas></canvas></body></html>`;
    const p = extractOrSynthesizeGamePassport(html, 'games/archimedes-bridge/index.html');
    expect(p.engineId).toBe('archimedes-bridge');
    expect(p.title).toBe('Міст Архімеда');
    expect(p.sandboxPalette).toBe('combine_theme');
    expect(p.themePolicy).toBe('user_toggle');
    expect(looksLikeCanvasGameHtml(html, 'games/archimedes-bridge/index.html')).toBe(true);
  });

  it('parses standalone game.json descriptor', () => {
    const json = JSON.stringify({
      engineId: 'compass-quest',
      title: 'Квест компаса',
      subject: 'geography',
      themePolicy: 'game_native',
      sandboxPalette: 'game_native',
    });
    const p = parsePassportDescriptor(json, 'games/compass/game.json');
    expect(p?.engineId).toBe('compass-quest');
    expect(p?.sandboxPalette).toBe('game_native');
    expect(p?.themePolicy).toBe('game_native');
  });
});

describe('Subject folder scaffold ZIP', () => {
  it('generates a valid self-contained subject folder archive', () => {
    const zipBytes = buildSubjectScaffoldZipBytes({
      gradeId: 'grade-05',
      subjectId: 'history',
      subjectTitle: 'Історія України',
      authorLabel: 'Тестовий автор',
    });
    const files = unzipSync(zipBytes);
    const paths = Object.keys(files);

    expect(paths.some((p) => p.endsWith('subject.yaml'))).toBe(true);
    expect(paths.some((p) => p.includes('/chapters/'))).toBe(true);
    expect(paths.some((p) => p.includes('/blueprints/'))).toBe(true);
    expect(paths.some((p) => p.includes('/assets/'))).toBe(true);
    expect(paths.some((p) => p.includes('/games/'))).toBe(true);

    const manifestPath = paths.find((p) => p.endsWith('subject.yaml'))!;
    const manifestText = strFromU8(files[manifestPath]);
    expect(manifestText).toContain('Історія України');
  });
});

describe('ArchiveExtractor canvas_game detection', () => {
  it('classifies games/*.html as canvas_game and merges sibling game.json without parsing it as a lesson', async () => {
    const zipBytes = zipSync({
      'subject.yaml': strToU8('id: math\nname: Математика\n'),
      'chapters/01-intro.yaml': strToU8(`
id: intro-math
title: Вступ
blocks:
  - id: b1
    type: block_theory_rule
    title: Правило
    ruleSummary: Коротке правило.
  - id: g1
    type: block_interactive_sandbox
    title: Гра
    engineId: tile-matcher
    instruction: Зберіть пари.
`),
      'games/tile-matcher/game.json': strToU8(
        JSON.stringify({
          engineId: 'tile-matcher',
          title: 'Матчер плиток',
          sandboxPalette: 'game_native',
          themePolicy: 'user_toggle',
        })
      ),
      'games/tile-matcher/index.html': strToU8(
        '<!doctype html><html><body><canvas id="c"></canvas></body></html>'
      ),
    });

    const file = new File([zipBytes], 'math-pack.zip', { type: 'application/zip' });
    const result = await ArchiveExtractor.extract(file);

    const gameItems = result.lessons.filter((l) => l.fileType === 'canvas_game');
    expect(gameItems).toHaveLength(1);
    expect(gameItems[0].id).toBe('tile-matcher');
    expect(gameItems[0].title).toBe('Матчер плиток');
    expect(gameItems[0].canvasGameMeta?.sandboxPalette).toBe('game_native');

    // Sibling game.json must NOT be emitted as a lesson or media item
    const lessons = result.lessons.filter((l) => l.fileType === 'lesson');
    expect(lessons).toHaveLength(1);
    expect(lessons[0].id).toBe('intro-math');
  });
});

describe('ScenarioContractValidator external/queued Canvas game ids', () => {
  it('accepts queued canvas_game engineId via extraEngineIds and rejects unknown ids', () => {
    const lessonBlocks = [
      {
        id: 'b_game',
        type: 'block_interactive_sandbox',
        title: 'Симуляція',
        engineId: 'custom-queued-game',
        instruction: 'Виконайте дію у грі.',
      },
    ];

    const withoutExtra = ScenarioContractValidator.validateLessonContract({
      blocks: lessonBlocks,
      title: 'Тестовий урок',
    });
    expect(withoutExtra.errors.some((e) => e.code === 'UNKNOWN_ENGINE_ID')).toBe(true);

    const withExtra = ScenarioContractValidator.validateLessonContract({
      blocks: lessonBlocks,
      title: 'Тестовий урок',
      extraEngineIds: ['custom-queued-game'],
    });
    expect(withExtra.errors.some((e) => e.code === 'UNKNOWN_ENGINE_ID')).toBe(false);
  });
});

describe('Canvas game theme bridge', () => {
  it('returns complete token bag and respects themePolicy overrides', () => {
    const tokens = readSystemThemeTokens();
    expect(tokens.bg).toBeTruthy();
    expect(tokens.surface).toBeTruthy();
    expect(tokens.accent).toBeTruthy();
    expect(typeof tokens.isMono).toBe('boolean');

    expect(resolveEffectivePaletteMode('combine_theme', 'native_game')).toBe('combine_theme');
    expect(resolveEffectivePaletteMode('game_native', 'combine_theme')).toBe('native_game');
    expect(resolveEffectivePaletteMode('user_toggle', 'native_game')).toBe('native_game');
    expect(resolveEffectivePaletteMode('user_toggle', 'combine_theme')).toBe('combine_theme');

    const fakeEl = { dataset: { theme: 'paper-mono' }, className: '' } as unknown as HTMLElement;
    expect(detectMonoTheme(fakeEl)).toBe(true);
    const fakeColorEl = { dataset: { theme: 'warm-sage' }, className: '' } as unknown as HTMLElement;
    expect(detectMonoTheme(fakeColorEl)).toBe(false);
  });
});

describe('Bundled Canvas games index', () => {
  it('discovers all 14 subject-colocated games for both math and math-meridian', () => {
    const expectedIds = [
      'average-scales',
      'coordinate-treasure',
      'fraction-brew',
      'mirror-light',
      'order-of-ops-tower',
      'percent-shop',
      'perimeter-fence',
      'rounding-races',
      'rumb-great-escape',
      'sorting-mayhem-rumb',
      'speed-race',
      'symmetry-vault',
      'tectonic-balance',
      'volume-architect',
    ];

    const meridianGames = listBundledCanvasGames('math-meridian');
    const mathGames = listBundledCanvasGames('math');
    expect(meridianGames.length).toBe(expectedIds.length);
    expect(mathGames.length).toBe(expectedIds.length);

    for (const id of expectedIds) {
      const mEntry = findBundledCanvasGame(id, 'math-meridian');
      expect(mEntry, `Missing math-meridian game ${id}`).not.toBeNull();
      expect(mEntry?.subjectId).toBe('math-meridian');
      expect(mEntry?.assetPath).toContain('/math-meridian/games/');
      expect(mEntry?.htmlContent).toContain('GAME_READY');

      const baseEntry = findBundledCanvasGame(id, 'math');
      expect(baseEntry, `Missing math game ${id}`).not.toBeNull();
      expect(baseEntry?.subjectId).toBe('math');
      expect(baseEntry?.assetPath).toContain('/math/games/');
    }
  });

  it('detects missing GAME_SUBMIT/roundsLog/GAME_WRONG softly and validates sandbox-game-bridge rounds[] bounds', () => {
    const legacyHtml = `<script>window.parent.postMessage({ type: 'GAME_SUBMIT', score: 90 }, '*');</script>`;
    const legacyCheck = inspectCanvasGameTelemetry(legacyHtml);
    expect(legacyCheck.hasGameSubmit).toBe(true);
    expect(legacyCheck.hasRoundsLog).toBe(false);
    expect(legacyCheck.warning).toContain('roundsLog');

    const fullHtml = `<script>
      parent.postMessage({ type: 'GAME_WRONG', expected: '5', actual: '4' }, '*');
      parent.postMessage({ type: 'GAME_SUBMIT', roundsLog: [] }, '*');
    </script>`;
    expect(inspectCanvasGameTelemetry(fullHtml).warning).toBeUndefined();

    const invalidRoundRes = ScenarioContractValidator.validateLessonContract({
      title: 'Тест раундів',
      blocks: [
        {
          id: 'sb1',
          type: 'block_interactive_sandbox',
          engineId: 'sandbox-game-bridge',
          instruction: 'Обери відповідь',
          engineConfig: {
            rounds: [
              { id: 'r1', prompt: '2 + 2 = ?', options: ['3', '4'], correctIndex: 5 },
            ],
          },
        },
      ],
    });
    expect(invalidRoundRes.isValid).toBe(false);
    expect(invalidRoundRes.errors.some((e) => e.code === 'INVALID_SANDBOX_BRIDGE_ROUND')).toBe(true);

    const validRoundRes = ScenarioContractValidator.validateLessonContract({
      title: 'Тест раундів OK',
      blocks: [
        {
          id: 'sb2',
          type: 'block_interactive_sandbox',
          engineId: 'sandbox-game-bridge',
          instruction: 'Обери відповідь',
          engineConfig: {
            rounds: [
              { id: 'r1', prompt: '2 + 2 = ?', options: ['3', '4'], correctIndex: 1 },
            ],
          },
        },
      ],
    });
    expect(validRoundRes.errors.some((e) => e.code === 'INVALID_SANDBOX_BRIDGE_ROUND')).toBe(false);
  });
});
