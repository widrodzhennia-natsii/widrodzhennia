import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { useComfortStore, resolveEffectiveDualCoding } from '../../core/state/useComfortStore';
import { useThemeStore } from '../../core/state/useThemeStore';

export type DialogueBuilderMode = 'sentence_order' | 'tense_agreement' | 'vocab_match';
export type SentenceFormType = 'statement' | 'question' | 'negative';
export type GrammarTenseType = 'present_simple' | 'past_simple' | 'future_simple';

export interface VocabPairSpec {
  id: string;
  word: string;
  translation: string;
  cue?: string;
}

export interface DialoguePhraseConfig {
  mode?: DialogueBuilderMode | 'all';
  langCode?: string;
  // Sentence order mode
  promptQuestion?: string;
  translationUa?: string;
  tokens?: string[];
  targetTokens?: string[];
  targetSentence?: string;
  sentenceType?: SentenceFormType;
  // Tense & agreement mode
  initialSubject?: string;
  initialTense?: GrammarTenseType;
  initialForm?: SentenceFormType;
  verbKey?: 'study' | 'go' | 'play' | 'build';
  targetSubject?: string;
  targetTense?: GrammarTenseType;
  targetForm?: SentenceFormType;
  targetAgreementSentence?: string;
  // Vocab match mode
  vocabPairs?: VocabPairSpec[];
  instruction?: string;
}

const DEFAULT_VOCAB_PAIRS: VocabPairSpec[] = [
  { id: 'v1', word: 'backpack', translation: 'рюкзак', cue: '🎒' },
  { id: 'v2', word: 'timetable', translation: 'розклад уроків', cue: '📅' },
  { id: 'v3', word: 'library', translation: 'бібліотека', cue: '📚' },
  { id: 'v4', word: 'experiment', translation: 'дослід', cue: '🧪' },
];

interface DialogueTemplate {
  id: string;
  label: string;
  promptQuestion: string;
  translationUa: string;
  sentenceType: SentenceFormType;
  targetTokens: string[];
  shuffledTokens: string[];
}

const DEFAULT_DIALOGUES: DialogueTemplate[] = [
  {
    id: 'present_q',
    label: 'Питання (Present Simple)',
    promptQuestion: 'Partner: "Tell me about your morning routine!"',
    translationUa: 'О котрій годині зазвичай починаються твої уроки?',
    sentenceType: 'question',
    targetTokens: ['What', 'time', 'do', 'your', 'lessons', 'usually', 'start', '?'],
    shuffledTokens: ['usually', 'lessons', 'do', 'What', '?', 'start', 'your', 'time'],
  },
  {
    id: 'third_person_neg',
    label: 'Заперечення (He / She)',
    promptQuestion: 'Partner: "Does your brother drink coffee every day?"',
    translationUa: 'Ні, він не п’є каву вранці.',
    sentenceType: 'negative',
    targetTokens: ['No,', 'he', 'does', 'not', 'drink', 'coffee', 'in', 'the', 'morning', '.'],
    shuffledTokens: ['coffee', 'not', 'he', 'morning', 'does', 'No,', 'drink', 'the', 'in', '.'],
  },
  {
    id: 'past_s',
    label: 'Минулий час (Past Simple)',
    promptQuestion: 'Partner: "Where did your team go yesterday?"',
    translationUa: 'Ми вчора ходили до наукового музею.',
    sentenceType: 'statement',
    targetTokens: ['We', 'went', 'to', 'the', 'science', 'museum', 'yesterday', '.'],
    shuffledTokens: ['museum', 'We', 'yesterday', 'to', 'went', 'science', '.', 'the'],
  },
];

interface VerbEntry {
  base: string;
  thirdPerson: string;
  past: string;
  complement: string;
  uaHint: string;
}

const VERB_MAP: Record<'study' | 'go' | 'play' | 'build', VerbEntry> = {
  study: {
    base: 'study',
    thirdPerson: 'studies',
    past: 'studied',
    complement: 'astronomy',
    uaHint: 'вивчати астрономію',
  },
  go: {
    base: 'go',
    thirdPerson: 'goes',
    past: 'went',
    complement: 'to the library',
    uaHint: 'ходити до бібліотеки',
  },
  play: {
    base: 'play',
    thirdPerson: 'plays',
    past: 'played',
    complement: 'chess',
    uaHint: 'грати в шахи',
  },
  build: {
    base: 'build',
    thirdPerson: 'builds',
    past: 'built',
    complement: 'robots',
    uaHint: 'складати роботів',
  },
};

const SUBJECTS = ['I', 'You', 'He', 'She', 'We', 'They'];

function buildConjugatedSlots(
  subject: string,
  tense: GrammarTenseType,
  form: SentenceFormType,
  verbKey: 'study' | 'go' | 'play' | 'build'
): {
  slots: Array<{ role: 'aux' | 'subj' | 'neg' | 'verb' | 'obj' | 'punct'; text: string; label: string; glyph: string }>;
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
      const slots = [
        { role: 'subj' as const, text: subject, label: 'Підмет', glyph: '●' },
        { role: 'verb' as const, text: mainVerb, label: isThird ? 'Дієслово +s/es' : 'Дієслово (V1)', glyph: '▲' },
        { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct' as const, text: '.', label: 'Крапка', glyph: '·' },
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
      const slots = [
        { role: 'aux' as const, text: auxCap, label: 'Допоміжне', glyph: '◆' },
        { role: 'subj' as const, text: subject === 'I' ? 'I' : subject.toLowerCase(), label: 'Підмет', glyph: '●' },
        { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
        { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct' as const, text: '?', label: 'Знак питання', glyph: '·' },
      ];
      return {
        slots,
        sentence: `${auxCap} ${subject === 'I' ? 'I' : subject.toLowerCase()} ${entry.base} ${entry.complement} ${timeMarker}?`,
        ruleNote: isThird
          ? `У питанні «Does» забирає закінчення -s на себе, тому основне дієслово стоїть у базовій формі «${entry.base}».`
          : `У питанні Present Simple допоміжне «Do» виноситься перед підметом.`,
      };
    }
    const slots = [
      { role: 'subj' as const, text: subject, label: 'Підмет', glyph: '●' },
      { role: 'aux' as const, text: aux, label: 'Допоміжне', glyph: '◆' },
      { role: 'neg' as const, text: 'not', label: 'Заперечення', glyph: '✕' },
      { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct' as const, text: '.', label: 'Крапка', glyph: '·' },
    ];
    return {
      slots,
      sentence: `${subject} ${aux} not ${entry.base} ${entry.complement} ${timeMarker}.`,
      ruleNote: `У запереченні «${aux} not» ставиться перед базовою формою «${entry.base}».`,
    };
  }

  if (tense === 'past_simple') {
    if (form === 'statement') {
      const slots = [
        { role: 'subj' as const, text: subject, label: 'Підмет', glyph: '●' },
        { role: 'verb' as const, text: entry.past, label: 'Минула форма (V2)', glyph: '▲' },
        { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct' as const, text: '.', label: 'Крапка', glyph: '·' },
      ];
      return {
        slots,
        sentence: `${subject} ${entry.past} ${entry.complement} ${timeMarker}.`,
        ruleNote: `У ствердженні Past Simple вживається 2-га форма дієслова «${entry.past}» (однакова для всіх осіб!).`,
      };
    }
    if (form === 'question') {
      const slots = [
        { role: 'aux' as const, text: 'Did', label: 'Допоміжне (минуле)', glyph: '◆' },
        { role: 'subj' as const, text: subject === 'I' ? 'I' : subject.toLowerCase(), label: 'Підмет', glyph: '●' },
        { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
        { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
        { role: 'punct' as const, text: '?', label: 'Знак питання', glyph: '·' },
      ];
      return {
        slots,
        sentence: `Did ${subject === 'I' ? 'I' : subject.toLowerCase()} ${entry.base} ${entry.complement} ${timeMarker}?`,
        ruleNote: `Допоміжне «Did» вже показує минулий час, тому повертаємо базове дієслово «${entry.base}» замість «${entry.past}»!`,
      };
    }
    const slots = [
      { role: 'subj' as const, text: subject, label: 'Підмет', glyph: '●' },
      { role: 'aux' as const, text: 'did', label: 'Допоміжне (минуле)', glyph: '◆' },
      { role: 'neg' as const, text: 'not', label: 'Заперечення', glyph: '✕' },
      { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct' as const, text: '.', label: 'Крапка', glyph: '·' },
    ];
    return {
      slots,
      sentence: `${subject} did not ${entry.base} ${entry.complement} ${timeMarker}.`,
      ruleNote: `Після «did not» дієслово повертається у початкову форму «${entry.base}».`,
    };
  }

  // Future Simple
  if (form === 'statement') {
    const slots = [
      { role: 'subj' as const, text: subject, label: 'Підмет', glyph: '●' },
      { role: 'aux' as const, text: 'will', label: 'Майбутнє допоміжне', glyph: '◆' },
      { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct' as const, text: '.', label: 'Крапка', glyph: '·' },
    ];
    return {
      slots,
      sentence: `${subject} will ${entry.base} ${entry.complement} ${timeMarker}.`,
      ruleNote: `У Future Simple «will + ${entry.base}» незмінне для всіх підметів.`,
    };
  }
  if (form === 'question') {
    const slots = [
      { role: 'aux' as const, text: 'Will', label: 'Майбутнє допоміжне', glyph: '◆' },
      { role: 'subj' as const, text: subject === 'I' ? 'I' : subject.toLowerCase(), label: 'Підмет', glyph: '●' },
      { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
      { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
      { role: 'punct' as const, text: '?', label: 'Знак питання', glyph: '·' },
    ];
    return {
      slots,
      sentence: `Will ${subject === 'I' ? 'I' : subject.toLowerCase()} ${entry.base} ${entry.complement} ${timeMarker}?`,
      ruleNote: `Для запитання у майбутньому часі «Will» переноситься на початок речення.`,
    };
  }
  const slots = [
    { role: 'subj' as const, text: subject, label: 'Підмет', glyph: '●' },
    { role: 'aux' as const, text: 'will', label: 'Майбутнє допоміжне', glyph: '◆' },
    { role: 'neg' as const, text: 'not', label: 'Заперечення', glyph: '✕' },
    { role: 'verb' as const, text: entry.base, label: 'Базова форма (V1)', glyph: '▲' },
    { role: 'obj' as const, text: `${entry.complement} ${timeMarker}`, label: 'Додаток + час', glyph: '■' },
    { role: 'punct' as const, text: '.', label: 'Крапка', glyph: '·' },
  ];
  return {
    slots,
    sentence: `${subject} will not ${entry.base} ${entry.complement} ${timeMarker}.`,
    ruleNote: `У запереченні Future Simple додаємо «not» між «will» та дієсловом «${entry.base}».`,
  };
}

const normalizeSentence = (raw: string) =>
  raw
    .replace(/\s+([?.!,])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

export const DialoguePhraseBuilderEngine: React.FC<EngineProps<DialoguePhraseConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const theme = useThemeStore((s) => s.themeMode);
  const { cvdMode, highContrast, dualCodingMode } = useComfortStore();
  const useDualCoding = resolveEffectiveDualCoding({ theme, cvdMode, highContrast, dualCodingMode });

  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<DialogueBuilderMode>(lockedMode || 'sentence_order');

  // Vocab match state
  const vocabPairs = useMemo(
    () => (Array.isArray(config.vocabPairs) && config.vocabPairs.length > 0 ? config.vocabPairs : DEFAULT_VOCAB_PAIRS),
    [config.vocabPairs]
  );
  const shuffledTranslations = useMemo(
    () => [...vocabPairs].sort((a, b) => a.translation.localeCompare(b.translation, 'uk')),
    [vocabPairs]
  );
  const [selectedVocabId, setSelectedVocabId] = useState<string | null>(null);
  const [vocabMatches, setVocabMatches] = useState<Record<string, string>>({});

  // Sentence order state
  const [templateIdx, setTemplateIdx] = useState(0);
  const hasCustomSentence = Array.isArray(config.tokens) && config.tokens.length > 0;
  const activeTemplate = DEFAULT_DIALOGUES[templateIdx] || DEFAULT_DIALOGUES[0];

  const sourceBank = useMemo(() => {
    const raw = hasCustomSentence ? config.tokens! : activeTemplate.shuffledTokens;
    return raw.map((text, idx) => ({ id: `${templateIdx}_${idx}`, text }));
  }, [hasCustomSentence, config.tokens, activeTemplate, templateIdx]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Tense agreement state
  const [subject, setSubject] = useState<string>(config.initialSubject || 'She');
  const [tense, setTense] = useState<GrammarTenseType>(config.initialTense || 'present_simple');
  const [form, setForm] = useState<SentenceFormType>(config.initialForm || 'question');
  const [verbKey, setVerbKey] = useState<'study' | 'go' | 'play' | 'build'>(config.verbKey || 'study');

  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setSelectedIds([]);
    setSelectedVocabId(null);
    setVocabMatches({});
    setSubject(config.initialSubject || 'She');
    setTense(config.initialTense || 'present_simple');
    setForm(config.initialForm || 'question');
    setVerbKey(config.verbKey || 'study');
    setFeedback(null);
    setIsSuccess(false);
    setSpeechNotice(null);
  }, [config]);

  const assembledItems = useMemo(
    () =>
      selectedIds
        .map((id) => sourceBank.find((t) => t.id === id))
        .filter((t): t is { id: string; text: string } => Boolean(t)),
    [selectedIds, sourceBank]
  );

  const assembledSentence = useMemo(
    () => normalizeSentence(assembledItems.map((i) => i.text).join(' ')),
    [assembledItems]
  );

  const conjugated = useMemo(
    () => buildConjugatedSlots(subject, tense, form, verbKey),
    [subject, tense, form, verbKey]
  );

  useEffect(() => {
    onStateChange?.({
      activeMode,
      assembledSentence,
      assembledTokens: assembledItems.map((i) => i.text),
      subject,
      tense,
      form,
      verbKey,
      agreementSentence: conjugated.sentence,
    });
  }, [
    activeMode,
    assembledSentence,
    assembledItems,
    subject,
    tense,
    form,
    verbKey,
    conjugated.sentence,
    onStateChange,
  ]);

  const handleSpeak = (text: string) => {
    if (!text.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Озвучення (Web Speech API) недоступне у цьому середовищі.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = config.langCode || 'en-US';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
      setSpeechNotice(`🔊 Прослуховування: «${text}»`);
    } catch {
      setSpeechNotice('Не вдалося запустити синтез мовлення.');
    }
  };

  const addToken = (id: string) => {
    if (isReadOnly || selectedIds.includes(id)) return;
    setSelectedIds((prev) => [...prev, id]);
    setFeedback(null);
    setIsSuccess(false);
  };

  const removeToken = (id: string) => {
    if (isReadOnly) return;
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    setFeedback(null);
    setIsSuccess(false);
  };

  const moveToken = (idx: number, delta: -1 | 1) => {
    if (isReadOnly) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= selectedIds.length) return;
    setSelectedIds((prev) => {
      const copy = [...prev];
      const tmp = copy[idx];
      copy[idx] = copy[nextIdx];
      copy[nextIdx] = tmp;
      return copy;
    });
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    if (activeMode === 'vocab_match') {
      const unassigned = vocabPairs.filter((p) => !vocabMatches[p.id]);
      if (unansweredOrMissing(unassigned.length)) {
        setIsSuccess(false);
        setFeedback(`🔤 З’єднайте всі слова з перекладом (залишилось: ${unassigned.length}).`);
        return;
      }
      const wrong = vocabPairs.filter((p) => vocabMatches[p.id] !== p.id);
      if (wrong.length === 0) {
        setIsSuccess(true);
        setFeedback(`✅ Усі ${vocabPairs.length} слів підібрано безпомилково!`);
        onSubmitAnswer?.({ mode: 'vocab_match', vocabMatches });
      } else {
        setIsSuccess(false);
        const hint = `Неправильних пар: ${wrong.length}. Перевірте слово «${wrong[0].word}».`;
        setFeedback(`⚠️ ${hint}`);
        onWrongAttempt?.({
          signature: `vocab_${wrong[0].id}_${vocabMatches[wrong[0].id]}`,
          expected: wrong[0].translation,
          actual: vocabMatches[wrong[0].id],
          misconceptionHint: hint,
        });
      }
      return;
    }

    if (activeMode === 'sentence_order') {
      const expectedText = hasCustomSentence
        ? normalizeSentence(config.targetSentence || (config.targetTokens || []).join(' '))
        : normalizeSentence(activeTemplate.targetTokens.join(' '));

      if (!assembledSentence) {
        setIsSuccess(false);
        setFeedback('🧩 Спочатку складіть репліку зі слів банку нижче.');
        return;
      }

      if (!expectedText) {
        if (assembledItems.length === sourceBank.length) {
          setIsSuccess(true);
          setFeedback(`✅ Репліку зібрано: «${assembledSentence}».`);
          onSubmitAnswer?.({ mode: 'sentence_order', sentence: assembledSentence });
        } else {
          setIsSuccess(false);
          const hint = 'Використайте всі слова з банку, щоб утворити повне речення.';
          setFeedback(`📏 ${hint}`);
          onWrongAttempt?.({
            signature: `dialogue_incomplete_${assembledItems.length}`,
            misconceptionHint: hint,
          });
        }
        return;
      }

      if (assembledSentence.toLowerCase() === expectedText.toLowerCase()) {
        setIsSuccess(true);
        setFeedback(`✅ Точний порядок слів! «${assembledSentence}»`);
        onSubmitAnswer?.({ mode: 'sentence_order', sentence: assembledSentence });
      } else {
        setIsSuccess(false);
        const hint = `Зараз вийшло: «${assembledSentence}». Зверніть увагу на порядок підмета, допоміжного та основного дієслова.`;
        setFeedback(`🔍 ${hint}`);
        onWrongAttempt?.({
          signature: `dialogue_order_${assembledSentence}`,
          expected: expectedText,
          actual: assembledSentence,
          misconceptionHint: hint,
        });
      }
      return;
    }

    const okSubj = !config.targetSubject || subject === config.targetSubject;
    const okTense = !config.targetTense || tense === config.targetTense;
    const okForm = !config.targetForm || form === config.targetForm;
    const okSentence =
      !config.targetAgreementSentence ||
      normalizeSentence(conjugated.sentence).toLowerCase() ===
        normalizeSentence(config.targetAgreementSentence).toLowerCase();

    if (okSubj && okTense && okForm && okSentence) {
      setIsSuccess(true);
      setFeedback(`✅ Узгодження граматики бездоганне! «${conjugated.sentence}»`);
      onSubmitAnswer?.({
        mode: 'tense_agreement',
        subject,
        tense,
        form,
        sentence: conjugated.sentence,
      });
    } else {
      setIsSuccess(false);
      const hint = `Зараз: «${conjugated.sentence}». Перевірте потрібний підмет, граматичний час або тип речення (+ / ? / −).`;
      setFeedback(`🔎 ${hint}`);
      onWrongAttempt?.({
        signature: `dialogue_tense_${subject}_${tense}_${form}`,
        expected: config.targetAgreementSentence || { subject: config.targetSubject, tense: config.targetTense, form: config.targetForm },
        actual: conjugated.sentence,
        misconceptionHint: hint,
      });
    }
  };

  function unansweredOrMissing(count: number) {
    return count > 0;
  }

  const currentPrompt = hasCustomSentence
    ? config.promptQuestion || 'Складіть відповідь у правильному порядку слів:'
    : activeTemplate.promptQuestion;
  const currentTranslation = hasCustomSentence
    ? config.translationUa
    : activeTemplate.translationUa;

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'tense_agreement'
            ? '🔤 Обирайте підмет, граматичний час і тип речення (+ / ? / −), щоб побачити, як змінюються допоміжні та основні дієслова.'
            : '💬 Зберіть діалогову репліку у правильному порядку слів (ствердження, запитання або заперечення) та прослухайте вимову.')}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'sentence_order' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('sentence_order');
              setFeedback(null);
            }}
          >
            💬 Конструктор репліки
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'tense_agreement' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('tense_agreement');
              setFeedback(null);
            }}
          >
            ⚙️ Узгодження часів
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'vocab_match' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('vocab_match');
              setFeedback(null);
            }}
          >
            🗂️ Лексика і переклад
          </Button>
        </div>
      )}

      {activeMode === 'vocab_match' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[var(--text-muted)]">1. Оберіть слово (EN):</div>
            {vocabPairs.map((pair) => {
              const matchedId = vocabMatches[pair.id];
              const matchedPair = vocabPairs.find((p) => p.id === matchedId);
              const isSelected = selectedVocabId === pair.id;
              return (
                <button
                  key={pair.id}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setSelectedVocabId(isSelected ? null : pair.id)}
                  className={`w-full p-2.5 rounded-[var(--radius-sm)] border-2 text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                      : matchedPair
                      ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                  }`}
                >
                  <span>
                    {pair.cue ? `${pair.cue} ` : ''}
                    {pair.word}
                  </span>
                  {matchedPair && <span className="font-mono text-[11px]">→ {matchedPair.translation}</span>}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[var(--text-muted)]">2. З’єднайте з перекладом (UA):</div>
            {shuffledTranslations.map((tr) => (
              <button
                key={tr.id}
                type="button"
                disabled={isReadOnly || !selectedVocabId}
                onClick={() => {
                  if (!selectedVocabId) return;
                  setVocabMatches((prev) => ({ ...prev, [selectedVocabId]: tr.id }));
                  setSelectedVocabId(null);
                  setFeedback(null);
                  setIsSuccess(false);
                }}
                className={`w-full p-2.5 rounded-[var(--radius-sm)] border text-left text-xs font-bold cursor-pointer ${
                  selectedVocabId
                    ? 'bg-[var(--surface-alt)] hover:bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {tr.translation}
              </button>
            ))}
          </div>
        </div>
      ) : activeMode === 'sentence_order' ? (
        <div className="space-y-3">
          {!hasCustomSentence && !isReadOnly && (
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              {DEFAULT_DIALOGUES.map((tpl, idx) => (
                <Button
                  key={tpl.id}
                  type="button"
                  size="sm"
                  variant={templateIdx === idx ? 'accent' : 'outline'}
                  onClick={() => {
                    setTemplateIdx(idx);
                    setSelectedIds([]);
                    setFeedback(null);
                    setIsSuccess(false);
                  }}
                >
                  {tpl.label}
                </Button>
              ))}
            </div>
          )}

          <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-[var(--primary-dark)]">{currentPrompt}</div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleSpeak(currentPrompt.replace(/^Partner:\s*/i, '').replace(/["«»]/g, ''))}
              >
                🔊 Озвучити питання
              </Button>
            </div>
            {currentTranslation && (
              <div className="text-xs text-[var(--text-muted)]">
                Зміст відповіді: <strong className="text-[var(--text)]">{currentTranslation}</strong>
              </div>
            )}
          </div>

          {/* Assembled sentence drop area */}
          <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-muted)]">
              <span>Зібрана фраза ({assembledItems.length} / {sourceBank.length}):</span>
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                {assembledSentence && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleSpeak(assembledSentence)}
                  >
                    🔊 Прослухати відповідь
                  </Button>
                )}
                {!isReadOnly && selectedIds.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedIds([]);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    ↺ Очистити
                  </Button>
                )}
              </div>
            </div>

            {assembledItems.length === 0 ? (
              <div className="py-4 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border)] rounded-[var(--radius-sm)]">
                Натискайте на слова з банку нижче, щоб побудувати речення по порядку.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                {assembledItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--surface)] text-sm font-bold text-[var(--primary-dark)]"
                  >
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">{idx + 1}.</span>
                    <span>{item.text}</span>
                    {!isReadOnly && (
                      <div className="inline-flex items-center gap-0.5 ml-1">
                        <button
                          type="button"
                          onClick={() => moveToken(idx, -1)}
                          disabled={idx === 0}
                          className="px-1 text-xs rounded hover:bg-[var(--surface-alt)] disabled:opacity-30 cursor-pointer"
                          aria-label={`Перемістити ${item.text} ліворуч`}
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          onClick={() => moveToken(idx, 1)}
                          disabled={idx === assembledItems.length - 1}
                          className="px-1 text-xs rounded hover:bg-[var(--surface-alt)] disabled:opacity-30 cursor-pointer"
                          aria-label={`Перемістити ${item.text} праворуч`}
                        >
                          ▶
                        </button>
                        <button
                          type="button"
                          onClick={() => removeToken(item.id)}
                          className="px-1 text-xs rounded hover:bg-[var(--err-bg)] text-[var(--err-text)] cursor-pointer"
                          aria-label={`Прибрати ${item.text}`}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Word bank */}
          {!isReadOnly && (
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
              <div className="text-xs font-bold text-[var(--text-muted)]">Банк слів (натисніть, щоб додати):</div>
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                {sourceBank.map((item) => {
                  const used = selectedIds.includes(item.id);
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      size="sm"
                      variant={used ? 'outline' : 'primary'}
                      disabled={used}
                      onClick={() => addToken(item.id)}
                    >
                      {item.text}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Interactive selectors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-muted)]">1. Підмет (Subject):</div>
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                {SUBJECTS.map((s) => (
                  <Button
                    key={s}
                    type="button"
                    size="sm"
                    disabled={isReadOnly}
                    variant={subject === s ? 'accent' : 'outline'}
                    onClick={() => {
                      setSubject(s);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </div>

            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-muted)]">2. Граматичний час (Tense):</div>
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                {(
                  [
                    { id: 'present_simple', label: 'Present Simple' },
                    { id: 'past_simple', label: 'Past Simple' },
                    { id: 'future_simple', label: 'Future Simple' },
                  ] as Array<{ id: GrammarTenseType; label: string }>
                ).map((t) => (
                  <Button
                    key={t.id}
                    type="button"
                    size="sm"
                    disabled={isReadOnly}
                    variant={tense === t.id ? 'accent' : 'outline'}
                    onClick={() => {
                      setTense(t.id);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-muted)]">3. Тип речення:</div>
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                {(
                  [
                    { id: 'statement', label: '+ Ствердження' },
                    { id: 'question', label: '? Запитання' },
                    { id: 'negative', label: '− Заперечення' },
                  ] as Array<{ id: SentenceFormType; label: string }>
                ).map((f) => (
                  <Button
                    key={f.id}
                    type="button"
                    size="sm"
                    disabled={isReadOnly}
                    variant={form === f.id ? 'accent' : 'outline'}
                    onClick={() => {
                      setForm(f.id);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-muted)]">4. Дієслово (базова форма):</div>
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                {(['study', 'go', 'play', 'build'] as const).map((vk) => (
                  <Button
                    key={vk}
                    type="button"
                    size="sm"
                    disabled={isReadOnly}
                    variant={verbKey === vk ? 'accent' : 'outline'}
                    onClick={() => {
                      setVerbKey(vk);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    {vk} ({VERB_MAP[vk].uaHint.split(' ')[0]})
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Grammar slots visualization with dual coding */}
          <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-base font-bold text-[var(--primary-dark)]">{conjugated.sentence}</div>
              <Button type="button" size="sm" variant="outline" onClick={() => handleSpeak(conjugated.sentence)}>
                🔊 Озвучити репліку
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
              {conjugated.slots.map((slot, idx) => {
                const roleBg =
                  slot.role === 'aux'
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                    : slot.role === 'verb'
                    ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                    : slot.role === 'neg'
                    ? 'bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]';
                return (
                  <div
                    key={`${slot.role}_${idx}`}
                    className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] border ${roleBg} flex flex-col items-start`}
                  >
                    <span className="text-[10px] font-bold opacity-85">
                      {useDualCoding ? `${slot.glyph} ` : ''}
                      {slot.label}
                    </span>
                    <span className="text-sm font-bold">{slot.text}</span>
                  </div>
                );
              })}
            </div>

            <div className="text-xs text-[var(--text-muted)]">
              Правило: <strong className="text-[var(--text)]">{conjugated.ruleNote}</strong>
            </div>
          </div>
        </div>
      )}

      {speechNotice && (
        <div className="text-xs font-medium text-[var(--text-muted)]">{speechNotice}</div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" size="md" variant="accent" onClick={handleVerify}>
            ✓ Перевірити репліку
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};
