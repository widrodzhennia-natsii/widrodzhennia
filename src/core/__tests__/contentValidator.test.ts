import { describe, expect, it } from 'vitest';
import { ContentValidator, validateTextMarkingParity } from '../ingestion/content-validator';

describe('ContentValidator: Zod block schemas & domain parity rules', () => {
  it('accepts block_text_marking with [[subj:...]] when availableTools includes subj', () => {
    const res = ContentValidator.validateBlocks([
      {
        id: 'tm_1',
        type: 'block_text_marking',
        prompt: 'Знайдіть підмет і присудок у реченні.',
        sentence: '[[subj:Сонце]] [[pred:зійшло]] над степом.',
        availableTools: ['subj', 'pred'],
      },
    ]);
    expect(res.isValid).toBe(true);
    expect(res.issues).toHaveLength(0);
  });

  it('supports [[morpheme_parts:...]] and [[morpheme_word:...]] parity against availableTools', () => {
    const okRes = ContentValidator.validateBlocks([
      {
        id: 'tm_morph_ok',
        type: 'block_text_marking',
        prompt: 'Розбери слово за будовою.',
        sentence: '[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]',
        availableTools: ['prefix', 'root', 'suffix', 'ending'],
      },
    ]);
    expect(okRes.isValid).toBe(true);

    const missingToolIssues = validateTextMarkingParity(
      {
        type: 'block_text_marking',
        prompt: 'Знайди корінь та префікс слова.',
        sentence: '[[morpheme_word:prefix:за|root:ліс|ending:ся]]',
        availableTools: ['root', 'ending'],
      },
      0
    );
    expect(missingToolIssues.some((i) => i.message.includes('prefix'))).toBe(true);
  });

  it('flags missing tools hinted in Ukrainian prompt or absent markup', () => {
    const res = ContentValidator.validateBlocks([
      {
        id: 'tm_bad',
        type: 'block_text_marking',
        prompt: 'Познач орфограму в тексті.',
        sentence: 'Чисте слово без розмітки.',
        availableTools: ['subj'],
      },
    ]);
    expect(res.isValid).toBe(false);
    expect(res.issues.length).toBeGreaterThanOrEqual(2);
  });

  it('accepts block_recognition_quiz with options[].isCorrect and optional correctIndex / multiSelect', () => {
    const singleQuiz = ContentValidator.validateBlocks([
      {
        id: 'q_1',
        type: 'block_recognition_quiz',
        question: 'Скільки буде 2 + 2?',
        options: [
          { text: '3', isCorrect: false },
          { text: '4', isCorrect: true },
        ],
      },
      {
        id: 'q_multi',
        type: 'block_recognition_quiz',
        question: 'Оберіть парні числа:',
        multiSelect: true,
        options: [
          { text: '2', isCorrect: true },
          { text: '3', isCorrect: false },
          { text: '4', isCorrect: true },
        ],
      },
    ]);
    expect(singleQuiz.isValid).toBe(true);
    expect(singleQuiz.data).toHaveLength(2);
  });

  it('preserves nextBlockId, graphPosition, conceptId, difficultyTier, and diagnosticTraps', () => {
    const res = ContentValidator.validateBlocks([
      {
        id: 'step_a',
        type: 'block_recognition_quiz',
        question: 'Оберіть правильне число:',
        options: [
          { text: '10', isCorrect: true },
          { text: '20', isCorrect: false },
        ],
        nextBlockId: 'step_b',
        graphPosition: { x: 120, y: 80 },
        conceptId: 'math.g5.intro',
        conceptLabel: 'Вступ',
        difficultyTier: 'scaffold',
        diagnosticTraps: [
          {
            optionIndex: 1,
            misconceptionTag: 'order_confusion',
            diagnosticFeedback: 'Зверніть увагу на порядок дій.',
          },
        ],
      },
    ]);
    expect(res.isValid).toBe(true);
    const parsed = res.data?.[0] as any;
    expect(parsed.nextBlockId).toBe('step_b');
    expect(parsed.graphPosition).toEqual({ x: 120, y: 80 });
    expect(parsed.conceptId).toBe('math.g5.intro');
    expect(parsed.difficultyTier).toBe('scaffold');
    expect(parsed.diagnosticTraps).toHaveLength(1);
  });

  it('rejects quiz with fewer than 2 options and validates campaign manifests', () => {
    const badQuiz = ContentValidator.validateBlocks([
      {
        id: 'q_too_short',
        type: 'block_recognition_quiz',
        question: 'Питання?',
        options: [{ text: 'Єдиний варіант', isCorrect: true }],
      },
    ]);
    expect(badQuiz.isValid).toBe(false);

    const goodCampaign = ContentValidator.validateCampaign({
      id: 'grade5_math_demo',
      title: 'Математика 5 клас',
      chapters: [
        {
          id: 'ch_01',
          title: 'Натуральні числа',
          pipeline: [{ id: 'b1', type: 'block_dialogue', speaker: 'Вчитель', text: 'Старт!' }],
        },
      ],
    });
    expect(goodCampaign.isValid).toBe(true);
  });
});
