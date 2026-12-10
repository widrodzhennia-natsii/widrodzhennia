import { describe, expect, it } from 'vitest';
import { MicroFrame } from '../../contracts/microFeed.contract';
import {
  buildMicroFrameSpeechText,
  latexToReadableUk,
  normalizeTextForSpeech,
} from '../speechTextBuilder';

function baseFrame(overrides: Partial<MicroFrame>): MicroFrame {
  return {
    id: 'test_frame_1',
    kind: 'associative_anchor',
    origin: 'extracted_scenario',
    gradeId: 'grade_5',
    gradeLabel: '5 клас',
    subjectId: 'grade_5_physics',
    subjectTitle: 'Фізика',
    chapterId: 'ch_1',
    chapterIndex: 0,
    chapterTitle: 'Густина',
    estimatedSec: 20,
    headline: 'Чи важчий кілограм заліза за кілограм пуху?',
    associativeHook: 'Їхня маса однакова (1 кг = 1 кг).',
    bodyText: 'Їхня маса однакова (1 кг = 1 кг).',
    interaction: {
      kind: 'self_recall',
      prompt: 'Згадай пояснення',
      revealText: 'Їхня маса однакова (1 кг = 1 кг).',
      actionLabel: 'Запам’ятати якір',
    },
    ...overrides,
  };
}

describe('speechTextBuilder: readable math & complete slide speech', () => {
  it('converts LaTeX formulas into natural Ukrainian speech without raw backslashes', () => {
    const density = latexToReadableUk('\\rho = \\frac{m}{V}');
    expect(density).toBe('ро дорівнює m поділити на V');
    expect(density).not.toContain('\\');

    const chain = latexToReadableUk('ρ = m / V | m = ρ · V');
    expect(chain).toContain('ро дорівнює m поділити на V');
    expect(chain).toContain('m дорівнює ро помножити на V');

    const sq = latexToReadableUk('S = a \\cdot b^2');
    expect(sq).toContain('a помножити на b у квадраті');
  });

  it('cleans inline markup, widgets, cloze gaps, and embedded math for speech synthesis', () => {
    const clean = normalizeTextForSpeech(
      'У слові [[ortho:КаФе]] густина $$\\rho = \\frac{m}{V}$$ становить **1 г/см³**, а пропуск [[gap:с]] заповнюємо {{compare:a=1;b=2}}.'
    );
    expect(clean).toContain('КаФе');
    expect(clean).toContain('ро дорівнює m поділити на V');
    expect(clean).toContain('1 г/см³');
    expect(clean).toContain('пропуск');
    expect(clean).not.toContain('[[');
    expect(clean).not.toContain('{{');
    expect(clean).not.toContain('**');
    expect(clean).not.toContain('$$');
  });

  it('builds complete speech text for anchor cards including fullBodyText, formula, steps, and avoids duplicate prefix', () => {
    const frame = baseFrame({
      associativeHook: 'Їхня маса однакова (1 кг = 1 кг).',
      bodyText: 'Їхня маса однакова (1 кг = 1 кг).',
      fullBodyText: 'Їхня маса однакова (1 кг = 1 кг). Густина води дорівнює 1 г/см³.',
      formulaText: 'ρ = m / V',
      stepHighlights: ['Виміряйте масу.', 'Поділіть на об’єм.'],
    });

    const { text, lang } = buildMicroFrameSpeechText(frame);
    expect(lang).toBe('uk-UA');
    expect(text).toContain('Чи важчий кілограм заліза за кілограм пуху?');
    expect(text).toContain('Густина води дорівнює 1 г/см³');
    expect(text).toContain('Формула: ро дорівнює m поділити на V');
    expect(text).toContain('Крок 1: Виміряйте масу');
    expect(text).toContain('Крок 2: Поділіть на об’єм');
    // Should not repeat the first sentence twice
    expect(text.match(/Їхня маса однакова/g)?.length).toBe(1);
  });

  it('respects FSRS hidden notes unless revealed and reads quiz/cloze/vocab/comic interactions completely', () => {
    const fsrs = baseFrame({
      origin: 'fsrs_due',
      headline: 'Площа прямокутника',
      associativeHook: 'Спробуй згадати правило.',
      bodyText: '',
      interaction: {
        kind: 'self_recall',
        prompt: 'Згадай:',
        revealText: 'Множимо довжину на ширину.',
        actionLabel: 'Перевірити свою нотатку',
      },
    });
    expect(buildMicroFrameSpeechText(fsrs, { includeRevealed: false }).text).not.toContain(
      'Множимо довжину'
    );
    expect(buildMicroFrameSpeechText(fsrs, { includeRevealed: true }).text).toContain(
      'Множимо довжину'
    );

    const quiz = baseFrame({
      kind: 'quick_check',
      headline: 'Перевірка префіксів',
      associativeHook: 'Швидка перевірка',
      interaction: {
        kind: 'quick_check',
        question: 'Який префікс перед ф?',
        options: ['Префікс с-', 'Префікс з-'],
        correctIndex: 0,
        explanation: 'КаФе ПТаХ',
      },
    });
    const quizSpeech = buildMicroFrameSpeechText(quiz).text;
    expect(quizSpeech).toContain('Який префікс перед ф?');
    expect(quizSpeech).toContain('1. Префікс с-');
    expect(quizSpeech).toContain('2. Префікс з-');

    const vocab = baseFrame({
      kind: 'vocabulary_card',
      interaction: {
        kind: 'vocabulary_card',
        vocabulary: {
          word: 'gravity',
          langCode: 'en',
          meaning: 'сила тяжіння',
          usageExample: 'Gravity keeps planets in orbit.',
          practiceMode: 'flip_reveal',
        },
      },
    });
    const vocabSpeech = buildMicroFrameSpeechText(vocab, { includeRevealed: true });
    expect(vocabSpeech.lang).toBe('en-US');
    expect(vocabSpeech.text).toContain('gravity');
    expect(vocabSpeech.text).toContain('сила тяжіння');
    expect(vocabSpeech.text).toContain('Gravity keeps planets in orbit');
  });
});
