import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { parseIndentedDiagram } from '../indentedDiagramParser';
import { IndentedDiagramSvg } from '../IndentedDiagramSvg';
import { TimelineSvg, TreeSvg } from '../../../components/widgets/humanities/HistoryAndLogicWidgets';
import { CycleDiagramSvg } from '../../../components/widgets/humanities/ScienceInlineWidgets';
import { VennSvg } from '../../../components/widgets/humanities/VennDiagramWidget';
import { selectTheoryWarmupFrames } from '../../../features/diary/GuidedScheduleHost';
import { stripInlineMarkup } from '../../utils/stripInlineMarkup';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import type { MicroFrame } from '../../contracts/microFeed.contract';

describe('UI readability & pedagogy fixes', () => {
  it('wraps 5-node linear chains into compact readable snake rows without dropping or slicing text', () => {
    const src = "Експозиція -> Зав'язка -> Розвиток дії -> Кульмінація -> Розв'язка";
    const graph = parseIndentedDiagram(src);

    expect(graph.isWrappedChain).toBe(true);
    expect(graph.nodes).toHaveLength(5);
    expect(graph.width).toBeLessThan(650);
    expect(graph.height).toBeGreaterThan(150);

    const html = renderToStaticMarkup(React.createElement(IndentedDiagramSvg, { sourceText: src }));
    expect(html).toContain('Експозиція');
    expect(html).toContain('Кульмінація');
    expect(html).toContain('Розв&#x27;язка');
    expect(html).not.toContain('…');
  });

  it('renders all 5+ items in TreeSvg, TimelineSvg, CycleDiagramSvg, and full VennSvg callouts', () => {
    const treeHtml = renderToStaticMarkup(
      React.createElement(TreeSvg, {
        root: 'Члени речення',
        children: ['Підмет', 'Присудок', 'Означення', 'Додаток', 'Обставина'],
      })
    );
    expect(treeHtml).toContain('Підмет');
    expect(treeHtml).toContain('Обставина');

    const timelineHtml = renderToStaticMarkup(
      React.createElement(TimelineSvg, {
        eventsRaw: '1556:Січ|1648:Гетьманщина|1710:Конституція Орлика|1840:Кобзар|1918:УНР|1991:Незалежність України',
      })
    );
    expect(timelineHtml).toContain('1991');
    expect(timelineHtml).toContain('Незалежність');

    const cycleHtml = renderToStaticMarkup(
      React.createElement(CycleDiagramSvg, {
        nodes: ['Випаровування', 'Конденсація', 'Хмароутворення', 'Опади', 'Поверхневий стік'],
        title: 'Кругообіг води',
      })
    );
    expect(cycleHtml).toContain('Поверхневий стік');

    const vennHtml = renderToStaticMarkup(
      React.createElement(VennSvg, {
        a: 'Множина натуральних чисел без нуля',
        b: 'Парні додатні числа до ста',
        both: 'Спільна область перетину обох множин із дуже довгим поясненням для повної читабельності',
      })
    );
    expect(vennHtml).toContain('читабельності');
  });

  it('filters warmup theses strictly to theory frames and leaves zero raw square brackets', () => {
    const sampleFrames: MicroFrame[] = [
      {
        id: 'task_1',
        kind: 'quick_check',
        blockRoleTag: 'practice_task',
        headline: 'Перевірка',
        bodyText: 'Обери правильний варіант ___',
      } as MicroFrame,
      {
        id: 'task_2',
        kind: 'micro_cloze_input',
        blockRoleTag: 'practice_task',
        headline: 'Встав слово',
        bodyText: 'Знаменник стоїть ___ рискою',
      } as MicroFrame,
      {
        id: 'task_3',
        kind: 'express_concept',
        blockRoleTag: 'practice_task',
        headline: 'Приклад завдання',
        bodyText: 'Це завдання не має бути в тезах',
      } as MicroFrame,
      {
        id: 'theory_1',
        kind: 'express_concept',
        blockRoleTag: 'theory',
        headline: 'Класи та розряди',
        bodyText: 'Числа ділять на [[law_warn:класи по три розряди]] (справа наліво!).',
      } as MicroFrame,
      {
        id: 'theory_2',
        kind: 'associative_anchor',
        blockRoleTag: 'theory',
        headline: 'Десяткова кома',
        bodyText: 'Найголовніше — [[thesis:записати кому точно під комою]].',
      } as MicroFrame,
    ];

    const selected = selectTheoryWarmupFrames(sampleFrames, 3);
    expect(selected.map((f) => f.id)).toEqual(['theory_1', 'theory_2']);

    const renderedBody = renderToStaticMarkup(
      React.createElement(RichBlockText, { text: selected[0].bodyText || '' })
    );
    expect(renderedBody).toContain('класи по три розряди');
    expect(renderedBody).not.toContain('[[');
    expect(renderedBody).not.toContain('law_warn:');

    expect(stripInlineMarkup('Перевір [[morpheme_parts:префікс]] і [[gap:пропуск')).toBe(
      'Перевір префікс і пропуск'
    );
  });

  it('shows contextual captcha SVGs only when text matches the diagram and keeps feedback prose out of options', async () => {
    const { resolveMatchingVisualKind } = await import(
      '../../../features/captcha/VisualAssociativeCaptcha'
    );
    expect(resolveMatchingVisualKind('math', 'Додавання дробів із різними знаменниками')).toBeUndefined();
    expect(resolveMatchingVisualKind('math', 'Знайди площу прямокутника зі сторонами a і b')).toBe('rect_area');
    expect(resolveMatchingVisualKind('ukrainian', 'Правопис префіксів пре- та при-')).toBeUndefined();
    expect(resolveMatchingVisualKind('ukrainian', 'Визнач підмет у простому реченні')).toBe('sentence_subject');
    expect(resolveMatchingVisualKind('physics', 'Сила струму в електричному колі з вимикачем')).toBe('physics_circuit');
  });

  it('supports inline blueprint objects in classifier, recognition quizzes, depth schematics, and translations', async () => {
    const { normalizeBlockType } = await import('../../../services/yaml/blockTypeClassifier');
    const { GenericSchematicSvg } = await import(
      '../../../features/story-player/diagrams/BridgeAndGenericSvg'
    );
    const { formatBlueprintSpec } = await import(
      '../../../features/story-player/diagrams/blueprintSpecMeta'
    );
    const { truncateAtWordBoundary } = await import(
      '../../../services/pedagogy/curriculumContextBridge'
    );

    expect(
      normalizeBlockType({
        title: 'Корпус шкатулки',
        blueprint: { title: 'Брусок', geometry: { widthMm: 80, heightMm: 60, depthMm: 50 } },
      })
    ).toBe('block_notebook_task');

    const schematicHtml = renderToStaticMarkup(
      React.createElement(GenericSchematicSvg, {
        blueprint: { title: 'Деталь корпуса', geometry: { widthMm: 80, heightMm: 60, depthMm: 50 } },
        geo: { widthMm: 80, heightMm: 60, depthMm: 50 },
        gridPatternId: 'g',
        hatchPatternId: 'h',
        arrowStartId: 'as',
        arrowEndId: 'ae',
        isMasked: () => false,
        isUnlocked: () => false,
      })
    );
    expect(schematicHtml).toContain('Ширина: 80 мм');
    expect(schematicHtml).toContain('50 мм');
    expect(schematicHtml).toContain('Глибина: 50 мм');

    expect(formatBlueprintSpec('framePitchMm', 120)).toEqual({
      label: 'Каркас крок',
      value: '120 мм',
      unit: 'мм',
    });
    expect(formatBlueprintSpec('maxLoadKg', 45)).toEqual({
      label: 'Макс. навантаження',
      value: '45 кг',
      unit: 'кг',
    });

    const truncated = truncateAtWordBoundary('Дуже довге правило про правильне додавання дробів', 24);
    expect(truncated.endsWith('…')).toBe(true);
    expect(truncated).not.toContain('правил…');
  });
});
