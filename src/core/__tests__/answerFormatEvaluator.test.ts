import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  evaluateAnswerWithFormat,
  evaluateMultiFieldAnswers,
  splitMultiAnswerTokens,
} from '../math/answerFormatEvaluator';
import { ScenarioContractValidator } from '../ingestion/scenario-contract-validator';
import { mapTaskOrInteractiveBlock } from '../../services/yaml/blockTaskMapper';
import { MathExpressionInput } from '../../components/learning/MathExpressionInput';
import { StructuredAnswerInput } from '../../features/story-player/components/StructuredAnswerInput';

describe('Stage 2 (P0): multi-answer parser, unitPolicy, expression/equation checks, and UI forms', () => {
  it('accepts multi-value answers in both orders and across delimiters without breaking decimal commas', () => {
    expect(splitMultiAnswerTokens('2,5; 3,5')).toEqual(['2,5', '3,5']);
    expect(splitMultiAnswerTokens('30 і 60')).toEqual(['30', '60']);
    expect(splitMultiAnswerTokens('30° 60°')).toEqual(['30°', '60°']);

    expect(evaluateAnswerWithFormat('30, 60', '30, 60').isCorrect).toBe(true);
    expect(evaluateAnswerWithFormat('60, 30', '30, 60').isCorrect).toBe(true);
    expect(evaluateAnswerWithFormat('30; 60', '30, 60').isCorrect).toBe(true);
    expect(evaluateAnswerWithFormat('30 і 60', '30, 60').isCorrect).toBe(true);
    expect(evaluateAnswerWithFormat('30° 60°', '30, 60', { unit: '°' }).isCorrect).toBe(true);
    expect(evaluateAnswerWithFormat('2,5; 3,5', '2.5; 3.5').isCorrect).toBe(true);

    const partial = evaluateAnswerWithFormat('30, 45', '30, 60');
    expect(partial.isCorrect).toBe(false);
    expect(partial.status).toBe('partial_match');
    expect(partial.feedback).toContain('Одне значення правильне');

    const orderedWrong = evaluateAnswerWithFormat('60, 30', '30, 60', { answerOrder: 'ordered' });
    expect(orderedWrong.isCorrect).toBe(false);
    expect(orderedWrong.status).toBe('wrong_order');

    const orderedRight = evaluateAnswerWithFormat('30, 60', '30, 60', { answerOrder: 'ordered' });
    expect(orderedRight.isCorrect).toBe(true);
  });

  it('enforces unitPolicy: template_outside, optional_strip, and required_inline', () => {
    expect(
      evaluateAnswerWithFormat('60', '60°', { unit: '°', unitPolicy: 'template_outside' }).isCorrect
    ).toBe(true);

    expect(
      evaluateAnswerWithFormat('60', '60°', { unit: '°', unitPolicy: 'optional_strip' }).isCorrect
    ).toBe(true);
    expect(
      evaluateAnswerWithFormat('60°', '60°', { unit: '°', unitPolicy: 'optional_strip' }).isCorrect
    ).toBe(true);

    const missingDeg = evaluateAnswerWithFormat('60', '60°', {
      answerUnit: '°',
      unitPolicy: 'required_inline',
    });
    expect(missingDeg.isCorrect).toBe(false);
    expect(missingDeg.status).toBe('missing_or_wrong_unit');
    expect(missingDeg.feedback).toContain('°');

    expect(
      evaluateAnswerWithFormat('60°', '60°', {
        answerUnit: '°',
        unitPolicy: 'required_inline',
      }).isCorrect
    ).toBe(true);

    const missingPct = evaluateAnswerWithFormat('25', '25%', {
      answerUnit: '%',
      unitPolicy: 'required_inline',
    });
    expect(missingPct.isCorrect).toBe(false);
    expect(missingPct.status).toBe('missing_or_wrong_unit');

    expect(
      evaluateAnswerWithFormat('25%', '25%', {
        answerUnit: '%',
        unitPolicy: 'required_inline',
      }).isCorrect
    ).toBe(true);
  });

  it('validates algebraic expressions and full equations with Cyrillic homoglyph normalization', () => {
    expect(
      evaluateAnswerWithFormat('2*(a+b)', '2a+2b', { answerMode: 'expression' }).isCorrect
    ).toBe(true);

    expect(
      evaluateAnswerWithFormat('х + (х + 12) = 80', '80 = 2x + 12', {
        answerMode: 'equation',
        expressionCheck: { variables: ['x'], requireVariables: true },
      }).isCorrect
    ).toBe(true);

    const noEqSign = evaluateAnswerWithFormat('2x + 12', '2x + 12 = 80', {
      answerMode: 'equation',
    });
    expect(noEqSign.isCorrect).toBe(false);
    expect(noEqSign.feedback).toContain('=');

    const bareNumber = evaluateAnswerWithFormat('80', '2x + 12 = 80', {
      answerMode: 'equation',
      expressionCheck: { variables: ['x'], requireVariables: true },
    });
    expect(bareNumber.isCorrect).toBe(false);
    expect(bareNumber.status).toBe('invalid_variables');
  });

  it('evaluates multi_field answerFields[] and YAML mapping + validator warnings', () => {
    const fields = [
      { id: 'eq', label: 'Рівняння', expected: '2x + 12 = 80', kind: 'equation' as const },
      { id: 'root', label: 'Менше число', expected: '34', unit: 'см', unitPolicy: 'template_outside' as const },
    ];

    const partialRes = evaluateMultiFieldAnswers({ eq: 'x + (x + 12) = 80', root: '30' }, fields);
    expect(partialRes.isCorrect).toBe(false);
    expect(partialRes.status).toBe('partial_match');

    const okRes = evaluateMultiFieldAnswers({ eq: '80 = 2х + 12', root: '34' }, fields);
    expect(okRes.isCorrect).toBe(true);

    const mapped = mapTaskOrInteractiveBlock(
      'block_notebook_task',
      {
        title: 'Склади рівняння',
        notebookPrompt: 'Сума двох чисел 80',
        answerMode: 'multi_field',
        answerFormatHint: 'Спочатку рівняння, потім менше число',
        answerFields: fields,
      },
      { blockId: 'b_eq_1', hints: [], extractedSteps: [] }
    ) as any;

    expect(mapped.answerMode).toBe('multi_field');
    expect(mapped.answerFields).toHaveLength(2);

    const contractWithFields = ScenarioContractValidator.validateLessonContract({
      blocks: [mapped],
    });
    expect(contractWithFields.errors).toHaveLength(0);

    const ambiguousContract = ScenarioContractValidator.validateLessonContract({
      blocks: [
        {
          id: 'b_ambig',
          type: 'block_notebook_task',
          title: 'Два кути',
          notebookPrompt: 'Знайдіть два кути',
          correctAnswer: '30, 60',
          hint: 'Сума 90',
        },
        {
          id: 'b_deg',
          type: 'block_notebook_task',
          title: 'Кут',
          notebookPrompt: 'Знайдіть кут',
          correctAnswer: '60°',
          hint: 'Поділіть 180 на 3',
        },
      ],
    });
    expect(ambiguousContract.errors).toHaveLength(0);
    const codes = new Set(ambiguousContract.warnings.map((w) => w.code));
    expect(codes.has('AMBIGUOUS_MULTI_ANSWER_FORMAT')).toBe(true);
    expect(codes.has('UNSPECIFIED_UNIT_POLICY')).toBe(true);
  });

  it('renders inline hints, accessible aria-labels, required_inline quick symbols, and multi_field cells cleanly', () => {
    const requiredInlineHtml = renderToStaticMarkup(
      React.createElement(MathExpressionInput, {
        value: '',
        onChange: () => {},
        answerUnit: '°',
        unitPolicy: 'required_inline',
        answerFormatHint: 'Обов’язково вкажіть знак °',
        placeholder: 'Напр., 60°',
      })
    );
    expect(requiredInlineHtml).toContain('Обов’язково вкажіть знак °');
    expect(requiredInlineHtml).toContain('Швидкі символи:');
    expect(requiredInlineHtml).toContain('aria-label="Математична або текстова відповідь. Обов’язково вкажіть знак °. Обов’язково вкажіть одиницю ° у полі вводу"');

    const multiFieldHtml = renderToStaticMarkup(
      React.createElement(StructuredAnswerInput, {
        value: '',
        onChange: () => {},
        answerMode: 'multi_field',
        answerFormatHint: 'Заповніть обидва кути',
        answerFields: [
          { id: 'a', label: 'Менший кут', expected: 30, unit: '°', unitPolicy: 'template_outside' },
          { id: 'b', label: 'Більший кут', expected: 60, unit: '°', unitPolicy: 'template_outside' },
        ],
        onEvaluated: () => {},
      })
    );
    expect(multiFieldHtml).toContain('Менший кут');
    expect(multiFieldHtml).toContain('Більший кут');
    expect(multiFieldHtml).toContain('Заповніть обидва кути');
  });
});
