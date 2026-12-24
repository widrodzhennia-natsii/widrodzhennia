import type { EngineWrongAttemptDetails } from '../../core/contracts/engine.contract';
import { VERB_MAP } from './presets';
import type {
  DialogueBuilderMode,
  DialoguePhraseConfig,
  DialogueTemplate,
  GrammarSlotItem,
  GrammarTenseType,
  SentenceFormType,
  VocabPairSpec,
} from './types';

export function buildConjugatedSlots(
  subject: string,
  tense: GrammarTenseType,
  form: SentenceFormType,
  verbKey: 'study' | 'go' | 'play' | 'build'
): {
  slots: GrammarSlotItem[];
  sentence: string;
  ruleNote: string;
} {
  const entry = VERB_MAP[verbKey] || VERB_MAP.study;
  const isThird = subject === 'He' || subject === 'She';
  const timeMarker =
    tense === 'present_simple' ? 'every week' : tense === 'past_simple' ? 'yesterday' : 'tomorrow';

  if (tense === 'present_simple') {
    const aux = isThird ? 'does' : 'do';
    const auxCap = isThird ? 'Does' : 'Do';
    if (form === 'statement') {
      const mainVerb = isThird ? entry.thirdPerson : entry.base;
      const slots: GrammarSlotItem[] = [
        { role: 'subj', text: subject, label: 'Підмет', glyph: '●' },
        { role: 'verb', text: mainVerb, label: isThird ? 'Дієслово +s/es' : 'Дієслово (V1)', glyph: '▲' },
        { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct', text: '.', label: 'Крапка', glyph: '·' },
      ];
      return {
        slots,
        sentence: `${subject} ${mainVerb} ${entry.complement} ${timeMarker}.`,
        ruleNote: isThird
          ? `Для 3-ї особи однини (${subject}) у Present Simple до дієслова додаємо -s/-es → «${mainVerb}».`
          : `Для «${subject}» у ствердженні Present Simple використовується базова форма «${entry.base}».`,
      };
    }
    if (form === 'question') {
      const slots: GrammarSlotItem[] = [
        { role: 'aux', text: auxCap, label: 'Допоміжне', glyph: '◆' },
        { role: 'subj', text: subject === 'I' ? 'I' : subject.toLowerCase(), label: 'Підмет', glyph: '●' },
        { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
        { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct', text: '?', label: 'Знак питання', glyph: '·' },
      ];
      return {
        slots,
        sentence: `${auxCap} ${subject === 'I' ? 'I' : subject.toLowerCase()} ${entry.base} ${entry.complement} ${timeMarker}?`,
        ruleNote: isThird
          ? `У питанні «Does» забирає закінчення -s на себе, тому основне дієслово стоїть у базовій формі «${entry.base}».`
          : `У питанні Present Simple допоміжне «Do» виноситься перед підметом.`,
      };
    }
    const slots: GrammarSlotItem[] = [
      { role: 'subj', text: subject, label: 'Підмет', glyph: '●' },
      { role: 'aux', text: aux, label: 'Допоміжне', glyph: '◆' },
      { role: 'neg', text: 'not', label: 'Заперечення', glyph: '✕' },
      { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct', text: '.', label: 'Крапка', glyph: '·' },
    ];
    return {
      slots,
      sentence: `${subject} ${aux} not ${entry.base} ${entry.complement} ${timeMarker}.`,
      ruleNote: `У запереченні «${aux} not» ставиться перед базовою формою «${entry.base}».`,
    };
  }

  if (tense === 'past_simple') {
    if (form === 'statement') {
      const slots: GrammarSlotItem[] = [
        { role: 'subj', text: subject, label: 'Підмет', glyph: '●' },
        { role: 'verb', text: entry.past, label: 'Минула форма (V2)', glyph: '▲' },
        { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct', text: '.', label: 'Крапка', glyph: '·' },
      ];
      return {
        slots,
        sentence: `${subject} ${entry.past} ${entry.complement} ${timeMarker}.`,
        ruleNote: `У ствердженні Past Simple вживається 2-га форма дієслова «${entry.past}» (однакова для всіх осіб!).`,
      };
    }
    if (form === 'question') {
      const slots: GrammarSlotItem[] = [
        { role: 'aux', text: 'Did', label: 'Допоміжне (минуле)', glyph: '◆' },
        { role: 'subj', text: subject === 'I' ? 'I' : subject.toLowerCase(), label: 'Підмет', glyph: '●' },
        { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
        { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct', text: '?', label: 'Знак питання', glyph: '·' },
      ];
      return {
        slots,
        sentence: `Did ${subject === 'I' ? 'I' : subject.toLowerCase()} ${entry.base} ${entry.complement} ${timeMarker}?`,
        ruleNote: `Допоміжне «Did» вже показує минулий час, тому повертаємо базове дієслово «${entry.base}» замість «${entry.past}»!`,
      };
    }
    const slots: GrammarSlotItem[] = [
      { role: 'subj', text: subject, label: 'Підмет', glyph: '●' },
      { role: 'aux', text: 'did', label: 'Допоміжне (минуле)', glyph: '◆' },
      { role: 'neg', text: 'not', label: 'Заперечення', glyph: '✕' },
      { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct', text: '.', label: 'Крапка', glyph: '·' },
    ];
    return {
      slots,
      sentence: `${subject} did not ${entry.base} ${entry.complement} ${timeMarker}.`,
      ruleNote: `Після «did not» дієслово повертається у початкову форму «${entry.base}».`,
    };
  }

  if (form === 'statement') {
    const slots: GrammarSlotItem[] = [
      { role: 'subj', text: subject, label: 'Підмет', glyph: '●' },
      { role: 'aux', text: 'will', label: 'Майбутнє допоміжне', glyph: '◆' },
      { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct', text: '.', label: 'Крапка', glyph: '·' },
    ];
    return {
      slots,
      sentence: `${subject} will ${entry.base} ${entry.complement} ${timeMarker}.`,
      ruleNote: `У Future Simple «will + ${entry.base}» незмінне для всіх підметів.`,
    };
  }
  if (form === 'question') {
    const slots: GrammarSlotItem[] = [
      { role: 'aux', text: 'Will', label: 'Майбутнє допоміжне', glyph: '◆' },
      { role: 'subj', text: subject === 'I' ? 'I' : subject.toLowerCase(), label: 'Підмет', glyph: '●' },
      { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct', text: '?', label: 'Знак питання', glyph: '·' },
    ];
    return {
      slots,
      sentence: `Will ${subject === 'I' ? 'I' : subject.toLowerCase()} ${entry.base} ${entry.complement} ${timeMarker}?`,
      ruleNote: `Для запитання у майбутньому часі «Will» переноситься на початок речення.`,
    };
  }
  const slots: GrammarSlotItem[] = [
    { role: 'subj', text: subject, label: 'Підмет', glyph: '●' },
    { role: 'aux', text: 'will', label: 'Майбутнє допоміжне', glyph: '◆' },
    { role: 'neg', text: 'not', label: 'Заперечення', glyph: '✕' },
    { role: 'verb', text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
    { role: 'obj', text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
    { role: 'punct', text: '.', label: 'Крапка', glyph: '·' },
  ];
  return {
    slots,
    sentence: `${subject} will not ${entry.base} ${entry.complement} ${timeMarker}.`,
    ruleNote: `У запереченні Future Simple додаємо «not» між «will» та дієсловом «${entry.base}».`,
  };
}

export const normalizeSentence = (raw: string) =>
  raw
    .replace(/\s+([?.!,])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

export interface DialogueVerifyOutcome {
  ok: boolean;
  feedback: string;
  submitPayload?: Record<string, unknown>;
  wrongAttempt?: EngineWrongAttemptDetails;
}

export function verifyDialoguePhraseState(params: {
  activeMode: DialogueBuilderMode;
  config: DialoguePhraseConfig;
  vocabPairs: VocabPairSpec[];
  vocabMatches: Record<string, string>;
  hasCustomSentence: boolean;
  activeTemplate: DialogueTemplate;
  assembledSentence: string;
  assembledCount: number;
  sourceBankCount: number;
  subject: string;
  tense: GrammarTenseType;
  form: SentenceFormType;
  conjugatedSentence: string;
}): DialogueVerifyOutcome {
  const {
    activeMode,
    config,
    vocabPairs,
    vocabMatches,
    hasCustomSentence,
    activeTemplate,
    assembledSentence,
    assembledCount,
    sourceBankCount,
    subject,
    tense,
    form,
    conjugatedSentence,
  } = params;

  if (activeMode === 'vocab_match') {
    const unassigned = vocabPairs.filter((p) => !vocabMatches[p.id]);
    if (unassigned.length > 0) {
      return {
        ok: false,
        feedback: `🔤 З’єднайте всі слова з перекладом (залишилось: ${unassigned.length}).`,
      };
    }
    const wrong = vocabPairs.filter((p) => vocabMatches[p.id] !== p.id);
    if (wrong.length === 0) {
      return {
        ok: true,
        feedback: `✅ Усі ${vocabPairs.length} слів підібрано безпомилково!`,
        submitPayload: { mode: 'vocab_match', vocabMatches },
      };
    }
    const hint = `Неправильних пар: ${wrong.length}. Перевірте слово «${wrong[0].word}».`;
    return {
      ok: false,
      feedback: `⚠️ ${hint}`,
      wrongAttempt: {
        signature: `vocab_${wrong[0].id}_${vocabMatches[wrong[0].id]}`,
        expected: wrong[0].translation,
        actual: vocabMatches[wrong[0].id],
        misconceptionHint: hint,
      },
    };
  }

  if (activeMode === 'sentence_order') {
    const expectedText = hasCustomSentence
      ? normalizeSentence(config.targetSentence || (config.targetTokens || []).join(' '))
      : normalizeSentence(activeTemplate.targetTokens.join(' '));

    if (!assembledSentence) {
      return {
        ok: false,
        feedback: '🧩 Спочатку складіть репліку зі слів банку нижче.',
      };
    }

    if (!expectedText) {
      if (assembledCount === sourceBankCount) {
        return {
          ok: true,
          feedback: `✅ Репліку зібрано: «${assembledSentence}».`,
          submitPayload: { mode: 'sentence_order', sentence: assembledSentence },
        };
      }
      const hint = 'Використайте всі слова з банку, щоб утворити повне речення.';
      return {
        ok: false,
        feedback: `📏 ${hint}`,
        wrongAttempt: {
          signature: `dialogue_incomplete_${assembledCount}`,
          misconceptionHint: hint,
        },
      };
    }

    if (assembledSentence.toLowerCase() === expectedText.toLowerCase()) {
      return {
        ok: true,
        feedback: `✅ Точний порядок слів! «${assembledSentence}»`,
        submitPayload: { mode: 'sentence_order', sentence: assembledSentence },
      };
    }
    const hint = `Зараз вийшло: «${assembledSentence}». Зверніть увагу на порядок підмета, допоміжного та основного дієслова.`;
    return {
      ok: false,
      feedback: `🔍 ${hint}`,
      wrongAttempt: {
        signature: `dialogue_order_${assembledSentence}`,
        expected: expectedText,
        actual: assembledSentence,
        misconceptionHint: hint,
      },
    };
  }

  const okSubj = !config.targetSubject || subject === config.targetSubject;
  const okTense = !config.targetTense || tense === config.targetTense;
  const okForm = !config.targetForm || form === config.targetForm;
  const okSentence =
    !config.targetAgreementSentence ||
    normalizeSentence(conjugatedSentence).toLowerCase() ===
      normalizeSentence(config.targetAgreementSentence).toLowerCase();

  if (okSubj && okTense && okForm && okSentence) {
    return {
      ok: true,
      feedback: `✅ Узгодження граматики бездоганне! «${conjugatedSentence}»`,
      submitPayload: {
        mode: 'tense_agreement',
        subject,
        tense,
        form,
        sentence: conjugatedSentence,
      },
    };
  }

  const hint = `Зараз: «${conjugatedSentence}». Перевірте потрібний підмет, граматичний час або тип речення (+ / ? / −).`;
  return {
    ok: false,
    feedback: `🔎 ${hint}`,
    wrongAttempt: {
      signature: `dialogue_tense_${subject}_${tense}_${form}`,
      expected: config.targetAgreementSentence || {
        subject: config.targetSubject,
        tense: config.targetTense,
        form: config.targetForm,
      },
      actual: conjugatedSentence,
      misconceptionHint: hint,
    },
  };
}
