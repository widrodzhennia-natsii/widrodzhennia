import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Chapter } from '../../../curriculum/types';
import { StoryBlock } from '../../contracts/campaign.contract';
import { AnchorAndConceptFrameBody } from '../../../features/micro-feed/frames/AnchorAndConceptFrameBody';
import { extractMicroFramesFromChapter } from '../microFeedExtractor';
import {
  partitionInlineAndVisualWidgets,
  preserveRichTextForCard,
  toVisiblePlainText,
  truncateRichTextSafely,
} from '../microFeedRichText';
import { stripInlineMarkup } from '../../utils/stripInlineMarkup';
import { scanInlineTokens } from '../../../components/ui/richtext/inlineTokenScanner';

function makeDummyChapter(title: string): Chapter {
  return {
    id: 'ch_rich_test',
    title,
    description: 'Тест інлайнів і віджетів',
    lesson: {} as any,
  };
}

describe('microFeedRichText & rich inline rendering in Micro-Feed cards', () => {
  it('keeps prose-inline widgets (tangle, scope_expr, scope_var, calc) in prose while extracting visual widgets', () => {
    const raw =
      '[[thesis:Площа дорівнює $S = a \\cdot b$.]] Сторони: {{tangle:var=a;min=1;max=10;value=6;unit="см"}} і {{tangle:var=b;min=1;max=10;value=4;unit="см"}} дають {{scope_expr:expr="a*b";unit="см²";label="S"}}.\n{{rect_geo:w=6;h=4;unit="см"}} {{deep_dive:title="Детальніше";body="Пояснення"}}';

    const { proseWithInlineWidgets, visualWidgets } = partitionInlineAndVisualWidgets(raw);

    expect(proseWithInlineWidgets).toContain('[[thesis:Площа дорівнює $S = a \\cdot b$.]]');
    expect(proseWithInlineWidgets).toContain('{{tangle:var=a;min=1;max=10;value=6;unit="см"}}');
    expect(proseWithInlineWidgets).toContain('{{scope_expr:expr="a*b";unit="см²";label="S"}}');
    expect(proseWithInlineWidgets).not.toContain('{{rect_geo:');
    expect(proseWithInlineWidgets).not.toContain('{{deep_dive:');
    expect(visualWidgets).toHaveLength(2);
    expect(visualWidgets[0]).toContain('{{rect_geo:');
    expect(visualWidgets[1]).toContain('{{deep_dive:');
  });

  it('never truncates inside [[...]], {{...}}, **...**, or $...$ tokens', () => {
    const sample =
      'Слово [[ortho:без[з/с]платно]] та [[subj:Сонце]] і число {{tangle:var=n;min=1;max=9;value=5;unit="шт"}} плюс $S = a \\cdot b$ та **важливий підсумок** для перевірки.';
    const cut = truncateRichTextSafely(sample, 45);

    const openBrackets = (cut.match(/\[\[/g) || []).length;
    const closeBrackets = (cut.match(/\]\]/g) || []).length;
    const openBraces = (cut.match(/\{\{/g) || []).length;
    const closeBraces = (cut.match(/\}\}/g) || []).length;
    const dollarCount = (cut.match(/\$/g) || []).length;
    const boldMarkers = (cut.match(/\*\*/g) || []).length;

    expect(openBrackets).toBe(closeBrackets);
    expect(openBraces).toBe(closeBraces);
    expect(dollarCount % 2).toBe(0);
    expect(boldMarkers % 2).toBe(0);
  });

  it('extracts multi-widget real curriculum blocks and keeps semantic/morpheme/tangle inlines intact', () => {
    const pipeline: StoryBlock[] = [
      {
        id: 'ukr-02-theory',
        type: 'block_theory_rule',
        title: 'Словотвір і синтаксис',
        ruleSummary:
          '[[thesis:Основа задає форму речення.]] У реченні «[[attr:Світлий]] [[subj:промінь]] [[pred:торкнувся]] [[obj:води]]» префікс [[ortho:пре[и/е]красний]] має корінь [[morpheme:prefix:пре|root:крас|suffix:н|ending:ий]].\n{{morpheme_builder:prefix="пре";root="крас";suffix="н";ending="ий"}}\n{{before_after:before="прекрасний";after="пре+крас+н+ий";label="Розбір"}}',
      } as any,
      {
        id: 'm5-01-theory',
        type: 'block_theory_rule',
        title: 'Площа прямокутника',
        ruleSummary:
          'Змінюй ширину {{tangle:var=w;min=2;max=10;value=6;unit="см"}} і бач {{scope_expr:expr="w*4";unit="см²";label="S"}}.\n{{rect_geo:w=6;h=4;unit="см"}}',
      } as any,
    ];

    const frames = extractMicroFramesFromChapter({
      chapter: makeDummyChapter('Урок з інлайнами'),
      pipeline,
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      chapterIndex: 0,
    });

    const ukrFrame = frames.find((f) => f.stepIndex === 0);
    expect(ukrFrame).toBeDefined();
    expect(ukrFrame?.bodyText).toContain('[[thesis:');
    expect(ukrFrame?.fullBodyText).toContain('[[attr:Світлий]]');
    expect(ukrFrame?.fullBodyText).toContain('[[subj:промінь]]');
    expect(ukrFrame?.fullBodyText).toContain('[[ortho:пре[и/е]красний]]');
    expect(ukrFrame?.fullBodyText).toContain('[[morpheme:prefix:пре');
    expect(ukrFrame?.inlineWidgetMarkup).toContain('{{morpheme_builder:');
    expect(ukrFrame?.inlineWidgetMarkup).toContain('{{before_after:');

    const mathFrame = frames.find((f) => f.stepIndex === 1);
    expect(mathFrame).toBeDefined();
    expect(mathFrame?.bodyText).toContain('{{tangle:var=w');
    expect(mathFrame?.bodyText).toContain('{{scope_expr:expr="w*4"');
    expect(mathFrame?.inlineWidgetMarkup).toContain('{{rect_geo:');
  });

  it('renders rich inline HTML markers inside AnchorAndConceptFrameBody identically to lessons', () => {
    const pipeline: StoryBlock[] = [
      {
        id: 'render-rich-theory',
        type: 'block_theory_rule',
        title: 'Перевірка рендерингу інлайнів',
        ruleSummary:
          '[[thesis:Теза для картки.]] Синтаксис: [[subj:Сонце]] [[pred:світить]], орфограма [[ortho:з[е/и]лений]], будова [[morpheme:root:зелен|ending:ий]], число {{tangle:var=k;min=1;max=9;value=3;unit="шт"}} та {{scope_expr:expr="k*2";unit="шт";label="2k"}}.',
      } as any,
    ];

    const frames = extractMicroFramesFromChapter({
      chapter: makeDummyChapter('Рендер інлайнів'),
      pipeline,
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      chapterIndex: 0,
    });

    const frame = frames.find((f) => f.stepIndex === 0)!;
    expect(frame).toBeDefined();

    const html = renderToStaticMarkup(
      React.createElement(AnchorAndConceptFrameBody, {
        frame,
        onInteract: () => {},
        onAnchorSaved: () => {},
      })
    );

    expect(html).toContain('sem-thesis');
    expect(html).toContain('sem-subj');
    expect(html).toContain('sem-pred');
    expect(html).toContain('ortho-mark');
    expect(html).toContain('morpheme-chip');
    expect(html).toContain('morpheme-root');
    expect(html).not.toContain('[[thesis:');
    expect(html).not.toContain('[[ortho:');
    expect(html).not.toContain('{{tangle:');
    expect(html).toContain('3');
    expect(html).toContain('2k');
  });

  it('keeps stripInlineMarkup and toVisiblePlainText readable for TTS & Canvas export', () => {
    const rich =
      '[[thesis:Головне.]] [[subj:Ширина]] {{tangle:var=a;min=1;max=10;value=6;unit="см"}} дає {{scope_expr:expr="a*2";unit="см";label="P"}}.';
    const tts = stripInlineMarkup(rich);
    const plain = toVisiblePlainText(preserveRichTextForCard(rich));

    expect(tts).toContain('Ширина 6 см');
    expect(tts).toContain('P (см)');
    expect(tts).not.toContain('[[');
    expect(tts).not.toContain('{{');
    expect(plain).toContain('Ширина 6 см');
    expect(plain).toContain('P (см)');
  });

  it('recovers gracefully from unclosed [[law_warn: tags without leaking raw markup', () => {
    const broken = 'При додаванні дробів важливо — [[law_warn:записати кому точно під комою.';
    const tokens = scanInlineTokens(broken);
    expect(tokens.some((t) => t.kind === 'callout' && t.role === 'warn')).toBe(true);
    expect(tokens.map((t) => ('value' in t ? t.value : '')).join('')).not.toContain('[[law_warn:');
    expect(stripInlineMarkup(broken)).toBe('При додаванні дробів важливо — записати кому точно під комою.');
    expect(toVisiblePlainText(broken)).toBe('При додаванні дробів важливо — записати кому точно під комою.');
  });
});
