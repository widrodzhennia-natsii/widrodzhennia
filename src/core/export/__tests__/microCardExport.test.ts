import { describe, expect, it } from 'vitest';
import { MicroFrame } from '../../contracts/microFeed.contract';
import {
  buildMicroCardExportTimeline,
  buildStandaloneTextDialogueFrame,
  computeAdaptiveSegmentDurationMs,
  computeExportMurmurCadenceMs,
  cssColorToRgbTuple,
  drawMicroCardSceneFrame,
  drawMicroCardStaticSnapshot,
  evaluateExportTimelineAt,
  evaluateStaticSnapshotState,
  EXPORT_ASPECT_DIMENSIONS,
  resolveExportDimensions,
} from '../microCardCanvasRenderer';
import { encodeCanvasFramesToGif } from '../offlineGifEncoder';

function makeAnimatedComicFrame(overrides?: Partial<MicroFrame>): MicroFrame {
  return {
    id: 'comic_math_angle_export',
    kind: 'associative_anchor',
    origin: 'interdisciplinary_seed',
    gradeId: 'grade_5',
    gradeLabel: 'grade_5',
    subjectId: 'grade_5_math',
    subjectTitle: 'grade 5 math',
    chapterId: 'ch_angles_5',
    chapterIndex: 0,
    chapterTitle: 'Види кутів',
    estimatedSec: 20,
    headline: 'Хто тут тупий?!',
    associativeHook: 'Гострий кут менший за 90°, прямий рівно 90°, а тупий — більший за 90°.',
    bodyText: 'Дивись, як змінюється промінь!',
    comicScene: {
      sceneType: 'angle_humor',
      isPlayfulHumor: true,
      speaker: 'Пан Транспортир',
      avatar: '📐',
      defaultEmote: 'idea',
      keyframes: [
        {
          label: 'Гострий кут',
          paramLabel: 'Кут',
          paramValue: 35,
          unit: '°',
          bubbleText: 'Я гострий, всього 35°!',
          emote: 'joy',
          durationMs: 2000,
        },
        {
          label: 'Тупий кут',
          paramLabel: 'Кут',
          paramValue: 135,
          unit: '°',
          bubbleText: 'А я розширився до 135°!',
          emote: 'question',
          durationMs: 2200,
        },
      ],
    },
    interaction: {
      kind: 'self_recall',
      prompt: 'Перевір себе:',
      revealText: 'Більший за 90° — тупий кут.',
      actionLabel: 'Зрозумів',
    },
    ...overrides,
  };
}

function makeBirdCafeCard(): MicroFrame {
  return {
    id: 'seed_uk_cafe_ptah',
    kind: 'associative_anchor',
    origin: 'interdisciplinary_seed',
    gradeId: 'grade_5',
    gradeLabel: '5 клас',
    subjectId: 'ukrainian',
    subjectTitle: 'Українська мова',
    chapterId: 'ch_prefixes',
    chapterIndex: 0,
    chapterTitle: 'Префікси з-, с-',
    estimatedSec: 20,
    headline: 'Сизий ПТаХ у КаФе',
    associativeHook:
      'У затишному КаФе сів Сизий ПТаХ. Його Сизий колір підказує префікс «С-» перед літерами К, Ф, П, Т, Х.',
    bodyText: 'Перед усіма іншими пишемо З-.',
    illustrationKind: 'bird_cafe',
    interaction: {
      kind: 'quick_check',
      question: 'Який префікс оберемо в слові «(_)фотографувати»?',
      options: ['С- (бо «ф» є в КаФе ПТаХ)', 'З- (бо слово довге)', 'Зі- (бо зручніше)'],
      correctIndex: 0,
      explanation: 'Літера «Ф» входить до фрази КаФе ПТаХ — отже пишемо префікс С-.',
    },
  };
}

function createMockCanvasCtx() {
  const drawnTexts: string[] = [];
  const noop = () => {};
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    font: '14px sans-serif',
    globalAlpha: 1,
    save: noop,
    restore: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    setLineDash: noop,
    measureText: (txt: string) => ({ width: txt.length * 7.5 }),
    fillText: (txt: string) => {
      drawnTexts.push(txt);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, drawnTexts };
}

describe('Stage 4: Multi-aspect Canvas timeline & Offline GIF89a encoder', () => {
  it('supports 9:16, 1:1, and 16:9 canvas aspect dimensions accurately across 540p, 720p, and 1080p', () => {
    expect(EXPORT_ASPECT_DIMENSIONS['9:16'].width).toBe(540);
    expect(EXPORT_ASPECT_DIMENSIONS['9:16'].height).toBe(960);
    expect(EXPORT_ASPECT_DIMENSIONS['1:1'].width).toBe(640);
    expect(EXPORT_ASPECT_DIMENSIONS['1:1'].height).toBe(640);
    expect(EXPORT_ASPECT_DIMENSIONS['16:9'].width).toBe(960);
    expect(EXPORT_ASPECT_DIMENSIONS['16:9'].height).toBe(540);

    expect(resolveExportDimensions('9:16', 'compact')).toMatchObject({ width: 540, height: 960 });
    expect(resolveExportDimensions('9:16', 'standard')).toMatchObject({ width: 720, height: 1280 });
    expect(resolveExportDimensions('9:16', 'hd')).toMatchObject({ width: 1080, height: 1920 });
    expect(resolveExportDimensions('1:1', 'hd')).toMatchObject({ width: 1080, height: 1080 });
    expect(resolveExportDimensions('16:9', 'hd')).toMatchObject({ width: 1920, height: 1080 });
  });

  it('computes adaptive segment durations for long hooks and compresses long recorded pauses when enabled', () => {
    const shortDur = computeAdaptiveSegmentDurationMs('Коротка теза.');
    const longText =
      'Ця дуже довга навчальна підказка містить багато слів, пояснень та прикладів для спокійного читання з екрана без поспіху.';
    const longDur = computeAdaptiveSegmentDurationMs(longText);
    expect(longDur).toBeGreaterThan(shortDur);

    const staticLongFrame = makeAnimatedComicFrame({
      comicScene: undefined,
      associativeHook: longText,
      bodyText: longText,
    });
    const timeline = buildMicroCardExportTimeline(staticLongFrame);
    const seg0Dur = timeline.segments[0].endMs - timeline.segments[0].startMs;
    expect(seg0Dur).toBeGreaterThanOrEqual(4500);

    const actions = [
      { offsetMs: 4200, actionType: 'quiz_pick' as const, label: 'Варіант А', value: 0, passed: true },
      { offsetMs: 9500, actionType: 'fsrs_rate' as const, label: 'Оцінка 4', value: 4, passed: true },
    ];
    const compressed = buildMicroCardExportTimeline(staticLongFrame, actions, {
      compressLongPauses: true,
    });
    const uncompressed = buildMicroCardExportTimeline(staticLongFrame, actions, {
      compressLongPauses: false,
    });
    expect(compressed.totalDurationMs).toBeLessThan(uncompressed.totalDurationMs);
    expect(compressed.segments[1].recordedAction).toMatchObject({
      actionType: 'quiz_pick',
      value: 0,
      passed: true,
    });
  });

  it('renders authentic 1:1 standard cards (bird_cafe + quick_check) without substituting comic avatar template', () => {
    const birdCard = makeBirdCafeCard();
    const timeline = buildMicroCardExportTimeline(birdCard, [
      {
        offsetMs: 1400,
        actionType: 'quiz_pick',
        label: 'Обрано варіант 1: С-',
        value: 0,
        passed: true,
      },
    ]);
    const dims = resolveExportDimensions('9:16', 'compact');
    const theme = {
      bg: '#f5f2eb',
      surface: '#ffffff',
      surfaceAlt: '#f9f6f0',
      border: '#d6cfc2',
      text: '#1f2937',
      textMuted: '#5b6472',
      primaryDark: '#1d4d3e',
      accent: '#d97706',
      accentText: '#ffffff',
      okBorder: '#15803d',
      hlBg: '#fef3c7',
      fontFamily: 'sans-serif',
    };

    const { ctx, drawnTexts } = createMockCanvasCtx();
    drawMicroCardSceneFrame(ctx, timeline, timeline.segments[1].startMs + 400, dims, theme);
    const joined = drawnTexts.join(' ');
    expect(joined).toContain('Сизий ПТаХ');
    expect(joined).toContain('Префікс «С-»');
    expect(joined).toContain('фотографувати');
    expect(joined).toContain('✓ 1.');
    expect(joined).toContain('✓ Правильно!');
    expect(joined).not.toContain('📚');
  });

  it('sanitizes technical IDs in timeline metadata and smoothly interpolates comic parameters', () => {
    const timeline = buildMicroCardExportTimeline(makeAnimatedComicFrame());
    expect(timeline.frame.gradeLabel).toBe('5 клас');
    expect(timeline.frame.subjectTitle).toBe('Математика');
    expect(timeline.segments.length).toBe(2);
    expect(timeline.outroStartMs).toBe(4200);
    expect(timeline.totalDurationMs).toBe(5500);

    // At start of segment 1 (t = 0ms): parameter starts at 35
    const atStart = evaluateExportTimelineAt(timeline, 0);
    expect(atStart.interpolatedParam).toBe(35);
    expect(atStart.inOutro).toBe(false);

    // Mid-transition into segment 2 (t = 2200ms, 200ms after seg2 starts at 2000ms)
    const midTransition = evaluateExportTimelineAt(timeline, 2200);
    expect(midTransition.activeSegment.index).toBe(1);
    expect(midTransition.interpolatedParam).toBeGreaterThan(35);
    expect(midTransition.interpolatedParam).toBeLessThan(135);

    // After transition completes (t = 3000ms): settled at 135
    const settled = evaluateExportTimelineAt(timeline, 3000);
    expect(Math.round(settled.interpolatedParam)).toBe(135);
    expect(settled.visibleBubbleText.length).toBeGreaterThan(5);

    // Final outro segment (t = 4800ms)
    const outro = evaluateExportTimelineAt(timeline, 4800);
    expect(outro.inOutro).toBe(true);
    expect(outro.outroProgress).toBeGreaterThan(0);
  });

  it('encodes valid GIF89a binary bytes with Netscape looping block and 0x3B trailer completely offline', () => {
    const w = 16;
    const h = 16;
    const frameA = new Uint8ClampedArray(w * h * 4);
    const frameB = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      frameA[i * 4] = 245;
      frameA[i * 4 + 1] = 242;
      frameA[i * 4 + 2] = 235;
      frameA[i * 4 + 3] = 255;

      frameB[i * 4] = 217;
      frameB[i * 4 + 1] = 119;
      frameB[i * 4 + 2] = 6;
      frameB[i * 4 + 3] = 255;
    }

    const bytes = encodeCanvasFramesToGif(
      [
        { width: w, height: h, rgba: frameA, delayMs: 100 },
        { width: w, height: h, rgba: frameB, delayMs: 150 },
      ],
      {
        themeSeedColors: [
          cssColorToRgbTuple('#f5f2eb')!,
          cssColorToRgbTuple('#d97706')!,
        ],
      }
    );

    const header = String.fromCharCode(...bytes.slice(0, 6));
    expect(header).toBe('GIF89a');
    expect(bytes[bytes.length - 1]).toBe(0x3b);
    const bodyText = Array.from(bytes.slice(0, 900))
      .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.'))
      .join('');
    expect(bodyText).toContain('NETSCAPE2.0');
    expect(bytes.length).toBeGreaterThan(800);
  });

  it('supports optional comic_dialogue presentation mode on any plain card and scales typing+murmur cadence together', () => {
    const birdCard = makeBirdCafeCard();

    const fastTimeline = buildMicroCardExportTimeline(birdCard, undefined, {
      presentationMode: 'comic_dialogue',
      typingSpeedMs: 25,
    });
    const slowTimeline = buildMicroCardExportTimeline(birdCard, undefined, {
      presentationMode: 'comic_dialogue',
      typingSpeedMs: 75,
    });

    expect(fastTimeline.presentationMode).toBe('comic_dialogue');
    expect(slowTimeline.presentationMode).toBe('comic_dialogue');
    expect(fastTimeline.totalDurationMs).toBeLessThan(slowTimeline.totalDurationMs);
    expect(computeExportMurmurCadenceMs(25)).toBeLessThan(computeExportMurmurCadenceMs(75));

    const dims = resolveExportDimensions('9:16', 'compact');
    const theme = {
      bg: '#f5f2eb',
      surface: '#ffffff',
      surfaceAlt: '#f9f6f0',
      border: '#d6cfc2',
      text: '#1f2937',
      textMuted: '#5b6472',
      primaryDark: '#1d4d3e',
      accent: '#d97706',
      accentText: '#ffffff',
      okBorder: '#15803d',
      hlBg: '#fef3c7',
      fontFamily: 'sans-serif',
    };
    const { ctx, drawnTexts } = createMockCanvasCtx();
    drawMicroCardSceneFrame(ctx, fastTimeline, 600, dims, theme);
    const joined = drawnTexts.join(' ');
    expect(joined).toContain('📚');
    expect(joined).toContain('Українська мова');
  });

  it('builds standalone multi-paragraph text dialogue frames and renders dialogue_sequence wave stage', () => {
    const customFrame = buildStandaloneTextDialogueFrame({
      title: 'Коротка пам’ятка',
      speaker: 'Професор Дуб',
      avatar: '🦉',
      emote: 'joy',
      text: 'Перший абзац пояснює головну ідею.\n\nДругий абзац дає конкретний приклад для повторення.',
      typingSpeedMs: 35,
    });

    expect(customFrame.comicScene?.sceneType).toBe('dialogue_sequence');
    expect(customFrame.comicScene?.keyframes.length).toBe(2);
    expect(customFrame.comicScene?.speaker).toBe('Професор Дуб');

    const timeline = buildMicroCardExportTimeline(customFrame, undefined, {
      presentationMode: 'comic_dialogue',
      typingSpeedMs: 35,
    });
    const dims = resolveExportDimensions('16:9', 'compact');
    const theme = {
      bg: '#f5f2eb',
      surface: '#ffffff',
      surfaceAlt: '#f9f6f0',
      border: '#d6cfc2',
      text: '#1f2937',
      textMuted: '#5b6472',
      primaryDark: '#1d4d3e',
      accent: '#d97706',
      accentText: '#ffffff',
      okBorder: '#15803d',
      hlBg: '#fef3c7',
      fontFamily: 'sans-serif',
    };
    const { ctx, drawnTexts } = createMockCanvasCtx();
    drawMicroCardSceneFrame(ctx, timeline, 350, dims, theme);
    const joined = drawnTexts.join(' ');
    expect(joined).toContain('Професор Дуб');
    expect(joined).toContain('🦉');
    expect(joined).toContain('крок 1/2');
  });

  it('smoothly interpolates recorded widget_param snapshots for perspective_guide and draws live horizon/vanishing coordinates', () => {
    const perspCard = makeAnimatedComicFrame({
      id: 'persp_export_test',
      comicScene: undefined,
      headline: 'Лінія горизонту і точка сходу',
      associativeHook: 'Потягни точку сходу F у полотні та подивись, як сходяться промені.',
      inlineWidgetMarkup: '{{perspective_guide:horizon=40;vanishing=50}}',
      interaction: {
        kind: 'self_recall',
        prompt: 'Перевір себе:',
        revealText: 'Точка F завжди лежить на лінії горизонту.',
        actionLabel: 'Закріпити образ',
      },
    });

    const timeline = buildMicroCardExportTimeline(perspCard, [
      {
        offsetMs: 1200,
        actionType: 'widget_param',
        widgetType: 'perspective_guide',
        paramKey: 'vanishing',
        label: 'Перспектива: горизонт 72%, точка сходу 25%',
        value: '72/25',
        paramSnapshot: { horizon: 72, vanishing: 25 },
      },
      {
        offsetMs: 3600,
        actionType: 'widget_param',
        widgetType: 'perspective_guide',
        paramKey: 'horizon',
        label: 'Перспектива: горизонт 24%, точка сходу 80%',
        value: '24/80',
        paramSnapshot: { horizon: 24, vanishing: 80 },
      },
      {
        offsetMs: 5600,
        actionType: 'reveal_anchor',
        label: 'Опорне пояснення',
        passed: true,
      },
    ]);

    expect(timeline.segments.length).toBe(4);

    // Segment 0 starts at inline defaults (40 / 50)
    const seg0 = evaluateExportTimelineAt(timeline, 100);
    expect(seg0.animatedWidgetParams.horizon).toBe(40);
    expect(seg0.animatedWidgetParams.vanishing).toBe(50);

    // Mid-transition during Segment 1 -> smoothly interpolates between (40, 50) and (72, 25)
    const seg1Mid = evaluateExportTimelineAt(timeline, timeline.segments[1].startMs + 180);
    expect(seg1Mid.animatedWidgetParams.horizon).toBeGreaterThan(40);
    expect(seg1Mid.animatedWidgetParams.horizon).toBeLessThan(72);
    expect(seg1Mid.animatedWidgetParams.vanishing).toBeLessThan(50);
    expect(seg1Mid.animatedWidgetParams.vanishing).toBeGreaterThan(25);

    // Settled at end of Segment 2 (24 / 80) and retained during Segment 3 reveal_anchor
    const seg2Settled = evaluateExportTimelineAt(timeline, timeline.segments[2].endMs - 20);
    expect(Math.round(seg2Settled.animatedWidgetParams.horizon)).toBe(24);
    expect(Math.round(seg2Settled.animatedWidgetParams.vanishing)).toBe(80);

    const seg3Hold = evaluateExportTimelineAt(timeline, timeline.segments[3].startMs + 200);
    expect(Math.round(seg3Hold.animatedWidgetParams.horizon)).toBe(24);
    expect(Math.round(seg3Hold.animatedWidgetParams.vanishing)).toBe(80);

    const dims = resolveExportDimensions('9:16', 'compact');
    const theme = {
      bg: '#f5f2eb',
      surface: '#ffffff',
      surfaceAlt: '#f9f6f0',
      border: '#d6cfc2',
      text: '#1f2937',
      textMuted: '#5b6472',
      primaryDark: '#1d4d3e',
      accent: '#d97706',
      accentText: '#ffffff',
      okBorder: '#15803d',
      hlBg: '#fef3c7',
      fontFamily: 'sans-serif',
    };
    const { ctx, drawnTexts } = createMockCanvasCtx();
    drawMicroCardSceneFrame(ctx, timeline, timeline.segments[2].endMs - 20, dims, theme);
    expect(drawnTexts.join(' ')).toContain('Горизонт 24% · F(80%)');
  });

  it('replays recorded svg_axis_drag and comic_step canvas positions in exported frames', () => {
    const axisCard = makeAnimatedComicFrame({
      id: 'axis_export_test',
      comicScene: undefined,
      headline: 'Координатна пряма',
      associativeHook: 'Потягни повзунок до позначки 7.',
      interaction: {
        kind: 'touch_micro',
        mode: 'svg_axis_drag',
        prompt: 'Постав мітку на 7:',
        explanation: 'Точка лежить на 7 одиниць праворуч від нуля.',
        axisData: { min: 0, max: 10, step: 1, start: 2, target: 7 },
      },
    });

    const axisTimeline = buildMicroCardExportTimeline(axisCard, [
      {
        offsetMs: 1400,
        actionType: 'touch_step',
        paramKey: 'axisValue',
        label: 'Позначка на осі: 7',
        value: 7,
        passed: true,
        paramSnapshot: { axisValue: 7 },
      },
    ]);

    const midAxis = evaluateExportTimelineAt(axisTimeline, axisTimeline.segments[1].startMs + 150);
    expect(midAxis.animatedWidgetParams.axisValue).toBeGreaterThan(2);
    expect(midAxis.animatedWidgetParams.axisValue).toBeLessThan(7);

    const dims = resolveExportDimensions('1:1', 'compact');
    const theme = {
      bg: '#f5f2eb',
      surface: '#ffffff',
      surfaceAlt: '#f9f6f0',
      border: '#d6cfc2',
      text: '#1f2937',
      textMuted: '#5b6472',
      primaryDark: '#1d4d3e',
      accent: '#d97706',
      accentText: '#ffffff',
      okBorder: '#15803d',
      hlBg: '#fef3c7',
      fontFamily: 'sans-serif',
    };
    const { ctx, drawnTexts } = createMockCanvasCtx();
    drawMicroCardSceneFrame(ctx, axisTimeline, axisTimeline.segments[1].endMs - 20, dims, theme);
    expect(drawnTexts.join(' ')).toContain('[ 7 ]');

    const comicRecorded = buildMicroCardExportTimeline(makeAnimatedComicFrame(), [
      {
        offsetMs: 1100,
        actionType: 'comic_step',
        paramKey: 'paramValue',
        label: 'Крок «Тупий кут»: 135°',
        value: 135,
        paramSnapshot: { paramValue: 135 },
      },
    ]);
    const comicMid = evaluateExportTimelineAt(comicRecorded, comicRecorded.segments[1].startMs + 180);
    expect(comicMid.interpolatedParam).toBeGreaterThan(35);
    expect(comicMid.interpolatedParam).toBeLessThan(135);
  });

  it('evaluates and draws static PNG card snapshot at final completed action state without typing cursor', () => {
    const widgetFrame: MicroFrame = {
      ...makeAnimatedComicFrame(),
      id: 'static_snapshot_quiz_and_widget',
      comicScene: undefined,
      inlineWidgetMarkup: '{{perspective_guide horizonY=45 depth=30}}',
      interaction: {
        kind: 'quick_check',
        question: 'Як змінюється лінія горизонту?',
        options: ['Підіймається разом із поглядом', 'Зникає назавжди'],
        correctIndex: 0,
        explanation: 'Горизонт відповідає рівню очей спостерігача.',
      },
    };

    const recordedActions = [
      {
        offsetMs: 800,
        actionType: 'widget_param' as const,
        paramKey: 'horizonY',
        label: 'Горизонт: 72%',
        value: 72,
        paramSnapshot: { horizonY: 72, depth: 55 },
      },
      {
        offsetMs: 1600,
        actionType: 'quiz_pick' as const,
        paramKey: 'selectedOptionIndex',
        label: 'Варіант 1 (Вірно)',
        value: 0,
        passed: true,
        paramSnapshot: { horizonY: 72, depth: 55 },
      },
      {
        offsetMs: 2400,
        actionType: 'fsrs_rate' as const,
        paramKey: 'fsrsRating',
        label: 'Оцінка: Добре',
        value: 'Добре',
        passed: true,
        paramSnapshot: { horizonY: 72, depth: 55 },
      },
    ];

    const timeline = buildMicroCardExportTimeline(widgetFrame, recordedActions);
    const snapshot = evaluateStaticSnapshotState(timeline);

    expect(snapshot.progress).toBe(1);
    expect(snapshot.segmentProgress).toBe(1);
    expect(snapshot.isSpeakingCharBoundary).toBe(false);
    expect(snapshot.inOutro).toBe(false);
    expect(snapshot.animatedWidgetParams.horizonY).toBe(72);
    expect(snapshot.animatedWidgetParams.depth).toBe(55);

    const dims = resolveExportDimensions('9:16', 'standard');
    const theme = {
      bg: '#f5f2eb',
      surface: '#ffffff',
      surfaceAlt: '#f9f6f0',
      border: '#d6cfc2',
      text: '#1f2937',
      textMuted: '#5b6472',
      primaryDark: '#1d4d3e',
      accent: '#d97706',
      accentText: '#ffffff',
      okBorder: '#15803d',
      hlBg: '#fef3c7',
      fontFamily: 'sans-serif',
    };
    const { ctx, drawnTexts } = createMockCanvasCtx();
    drawMicroCardStaticSnapshot(ctx, timeline, dims, theme, '1/3');

    const joined = drawnTexts.join(' ');
    expect(joined).toContain('✓ Виконано дій: 3');
    expect(joined).toContain('1/3');
    expect(joined).not.toMatch(/\|$/);
  });
});
