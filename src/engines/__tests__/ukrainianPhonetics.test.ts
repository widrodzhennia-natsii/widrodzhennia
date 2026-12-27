import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  COMBINING_ACUTE,
  UK_PHONETIC_CONSONANTS,
  UK_PHONETIC_VOWELS,
  compareTranscriptions,
  computeSyllableRanges,
  extractExtraTaskSymbols,
  findPrimaryVowelIndex,
  isVowelLetter,
  toggleStressOnToken,
} from '../curriculum-1-12/ukrainianPhonetics';
import { PhoneticTranscriptionEngine } from '../curriculum-1-12/PhoneticTranscriptionEngine';
import { OrthoPunctuationLabEngine } from '../ortho-punctuation/OrthoPunctuationLabEngine';

describe('Ukrainian phonetics keyboard, stress & normalization', () => {
  it('provides the full Ukrainian phonetic vowel and consonant set', () => {
    for (const v of ['а', 'е', 'и', 'і', 'о', 'у']) {
      expect(UK_PHONETIC_VOWELS).toContain(v);
    }
    for (const c of ['б', 'в', 'г', 'ґ', 'д', 'ж', 'з', 'й', 'к', 'л', 'м', 'н', 'п', 'р', 'с', 'т', 'ф', 'х', 'ц', 'ч', 'ш', 'дж', 'дз']) {
      expect(UK_PHONETIC_CONSONANTS).toContain(c);
    }
  });

  it('allows stressing only vowel letters and toggles combining stress cleanly', () => {
    expect(isVowelLetter('і')).toBe(true);
    expect(isVowelLetter('Ї')).toBe(true);
    expect(isVowelLetter('я')).toBe(true);
    expect(isVowelLetter('м')).toBe(false);
    expect(isVowelLetter('ь')).toBe(false);

    expect(toggleStressOnToken('і')).toBe(`і${COMBINING_ACUTE}`);
    expect(toggleStressOnToken(`і${COMBINING_ACUTE}`)).toBe('і');
    expect(toggleStressOnToken('м')).toBe('м');

    expect(findPrimaryVowelIndex('ви')).toBe(1);
    expect(findPrimaryVowelIndex('тан')).toBe(1);
    expect(findPrimaryVowelIndex('бд')).toBe(-1);
  });

  it('normalizes transcription marks fairly while catching missing stress or softness', () => {
    expect(compareTranscriptions('[місто]', '[місто]').exactMatch).toBe(true);
    expect(compareTranscriptions(`[м-і${COMBINING_ACUTE}с-то]`, '[місто]').exactMatch).toBe(true);
    expect(compareTranscriptions("[мʹісто]", "[м'істо]").exactMatch).toBe(true);
    expect(compareTranscriptions("[п'іч]", '[п’іч]').exactMatch).toBe(false);
    expect(compareTranscriptions("[жит':а]", `[жит':а${COMBINING_ACUTE}]`).stressMissingOrWrong).toBe(true);
    expect(compareTranscriptions('[місто]', "[м'істо]").softnessOrLengthMismatch).toBe(true);
  });

  it('filters redundant paired/soft-sign extras while keeping genuinely needed target symbols', () => {
    expect(extractExtraTaskSymbols('[місто]', ['м', "м'", 'ь'])).toEqual([]);
    expect(extractExtraTaskSymbols('[єдиний]', [])).toContain('є');
  });

  it('computes syllable ranges cleanly from letter-break flags', () => {
    expect(computeSyllableRanges(5, [false, false, true, false])).toEqual([
      { start: 0, end: 2 },
      { start: 3, end: 4 },
    ]);
  });

  it('renders 3 grouped phonetic sections with explanations in learning mode and hides notes in arena mode', () => {
    const learningHtml = renderToStaticMarkup(
      React.createElement(PhoneticTranscriptionEngine, {
        config: {
          word: 'книга',
          targetSyllables: 'кни-га',
          targetStressedIndex: 2,
          targetTranscription: '[книга]',
        },
      })
    );
    expect(learningHtml).toContain('Голосні звуки');
    expect(learningHtml).toContain('Приголосні звуки');
    expect(learningHtml).toContain('Знаки транскрипції та наголосу');
    expect(learningHtml).toContain('М’якість');
    expect(learningHtml).toContain('Напівпом’як.');
    expect(learningHtml).toContain('Подовження');
    expect(learningHtml).toContain('г');
    expect(learningHtml).toContain('и');

    const arenaHtml = renderToStaticMarkup(
      React.createElement(PhoneticTranscriptionEngine, {
        config: {
          word: 'книга',
          targetSyllables: 'кни-га',
          targetStressedIndex: 2,
          targetTranscription: '[книга]',
          hideHelperNotes: true,
        },
      })
    );
    expect(arenaHtml).not.toContain('Творять склад; лише на них ставиться наголос');
    expect(arenaHtml).not.toContain('Позначає довгий приголосний звук при подвоєнні букв');

    const bossHtml = renderToStaticMarkup(
      React.createElement(PhoneticTranscriptionEngine, {
        config: {
          word: 'місто',
          difficultyTier: 'boss',
        },
      })
    );
    expect(bossHtml).not.toContain('Творять склад; лише на них ставиться наголос');
  });

  it('renders OrthoPunctuationLabEngine stress mode without errors', () => {
    const stressHtml = renderToStaticMarkup(
      React.createElement(OrthoPunctuationLabEngine, {
        config: { mode: 'stress' },
      })
    );
    expect(stressHtml).toContain('ви');
    expect(stressHtml).toContain('мо');
    expect(stressHtml).toContain('ва');
  });
});
