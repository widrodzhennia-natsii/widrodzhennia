import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import type { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import {
  buildDualPurposeTopicNodes,
  DualPurposeTopicMapBar,
} from '../components/DualPurposeTopicMapBar';
import {
  DualPurposeAnchorBanner,
  resolveStepDualPurposeAnchor,
} from '../components/DualPurposeAnchorBanner';

describe('Dual-purpose associative anchors in Lesson Player', () => {
  const sampleSteps: StoryBlock[] = [
    {
      id: 'step_intro',
      type: 'block_anchor_fact',
      headline: 'Дроби навколо нас',
      contentSummary: 'Дріб показує, на скільки частин поділили ціле і скільки взяли.',
      conceptId: 'math.fraction_core',
    } as StoryBlock,
    {
      id: 'step_rule',
      type: 'block_theory_rule',
      title: 'Чисельник і знаменник',
      ruleSummary: 'Знаменник стоїть під рискою, чисельник — над рискою.',
      associativeHook: '[[thesis:Знаменник — «підвал» дробу]], а чисельник — «горище».',
      microSummary: 'Низ ділить, верх лічить.',
      conceptId: 'math.fraction_parts',
    } as StoryBlock,
  ];

  const sampleAnchors: MicroAnchorSpec[] = [
    {
      id: 'anchor_1',
      title: 'Ціле та частини',
      sourceStepId: 'step_intro',
      targetConceptId: 'math.fraction_core',
      associativeHook: 'Піца на 8 шматків: кожен шматок — 1/8 цілого.',
      explanation: 'Дріб описує частку від цілого.',
    },
  ];

  it('builds deduplicated associative topic nodes linking microAnchors and step hooks', () => {
    const nodes = buildDualPurposeTopicNodes(sampleSteps, sampleAnchors);
    expect(nodes).toHaveLength(2);
    expect(nodes[0]).toMatchObject({
      id: 'anchor_1',
      stepIndex: 0,
      origin: 'anchor',
      conceptId: 'math.fraction_core',
    });
    expect(nodes[1]).toMatchObject({
      id: 'step_rule',
      stepIndex: 1,
      origin: 'step',
      conceptId: 'math.fraction_parts',
    });
  });

  it('resolves associativeHook with vars and filters duplicate microSummary', () => {
    const stepWithVars = {
      id: 's_var',
      type: 'block_theory_rule',
      title: 'Площа',
      ruleSummary: 'Площа прямокутника дорівнює {{w}} * 3.',
      associativeHook: 'Уяви килим завширшки {{w}} м.',
      microSummary: 'Площа прямокутника дорівнює {{w}} * 3.',
      conceptId: 'math.rect_area',
    } as StoryBlock;

    const resolved = resolveStepDualPurposeAnchor(stepWithVars, undefined, { w: 5 });
    expect(resolved).not.toBeNull();
    expect(resolved?.hookText).toBe('Уяви килим завширшки 5 м.');
    expect(resolved?.distinctSummary).toBe('');
  });

  it('returns null / empty markup when a lesson or block has no dual-purpose hooks', () => {
    const plainStep = {
      id: 'plain_1',
      type: 'block_dialogue',
      speaker: 'Гід',
      text: 'Привіт!',
    } as StoryBlock;

    expect(resolveStepDualPurposeAnchor(plainStep)).toBeNull();

    const emptyBannerHtml = renderToStaticMarkup(
      React.createElement(DualPurposeAnchorBanner, {
        step: plainStep,
        activeLens: 'all',
      })
    );
    expect(emptyBannerHtml).toBe('');

    const emptyMapHtml = renderToStaticMarkup(
      React.createElement(DualPurposeTopicMapBar, {
        questId: 'q1',
        steps: [plainStep],
        safeIndex: 0,
        onJumpToStep: vi.fn(),
      })
    );
    expect(emptyMapHtml).toBe('');
  });

  it('renders rich dual-purpose anchor banner and topic map bar cleanly', () => {
    const bannerHtml = renderToStaticMarkup(
      React.createElement(DualPurposeAnchorBanner, {
        step: sampleSteps[1],
        activeLens: 'all',
      })
    );
    expect(bannerHtml).toContain('Асоціативний орієнтир підтеми');
    expect(bannerHtml).toContain('Знаменник — «підвал» дробу');
    expect(bannerHtml).toContain('Низ ділить, верх лічить.');

    const mapHtml = renderToStaticMarkup(
      React.createElement(DualPurposeTopicMapBar, {
        questId: 'q_frac',
        questTitle: 'Звичайні дроби',
        subjectId: 'math',
        gradeId: 'grade_5',
        steps: sampleSteps,
        microAnchors: sampleAnchors,
        safeIndex: 0,
        onJumpToStep: vi.fn(),
      })
    );
    expect(mapHtml).toContain('Асоціативна карта підтем');
    expect(mapHtml).toContain('Ціле та частини');
    expect(mapHtml).toContain('Чисельник і знаменник');
    expect(mapHtml).toContain('Повторити в мікрострічці');

    const collapsedMapHtml = renderToStaticMarkup(
      React.createElement(DualPurposeTopicMapBar, {
        questId: 'q_frac',
        questTitle: 'Звичайні дроби',
        subjectId: 'math',
        gradeId: 'grade_5',
        steps: sampleSteps,
        microAnchors: sampleAnchors,
        safeIndex: 0,
        defaultCollapsed: true,
        onJumpToStep: vi.fn(),
      })
    );
    expect(collapsedMapHtml).toContain('Асоціативна карта підтем');
    expect(collapsedMapHtml).toContain('Показати');
    expect(collapsedMapHtml).not.toContain('Ціле та частини');

    const chipMapHtml = renderToStaticMarkup(
      React.createElement(DualPurposeTopicMapBar, {
        questId: 'q_frac',
        questTitle: 'Звичайні дроби',
        subjectId: 'math',
        gradeId: 'grade_5',
        steps: sampleSteps,
        microAnchors: sampleAnchors,
        safeIndex: 0,
        variant: 'chip',
        onJumpToStep: vi.fn(),
      })
    );
    expect(chipMapHtml).toContain('Карта теми (2)');
    expect(chipMapHtml).toContain('aria-expanded="false"');
    expect(chipMapHtml).not.toContain('section');
  });
});
