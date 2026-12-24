import { useEffect, useMemo, useState } from 'react';
import { EngineWrongAttemptDetails } from '../../core/contracts/engine.contract';
import { resolveEffectiveDualCoding, useComfortStore } from '../../core/state/useComfortStore';
import { useThemeStore } from '../../core/state/useThemeStore';
import {
  buildConjugatedSlots,
  normalizeSentence,
  verifyDialoguePhraseState,
} from './grammarBuilder';
import { DEFAULT_DIALOGUES, DEFAULT_VOCAB_PAIRS } from './presets';
import type {
  DialogueBuilderMode,
  DialoguePhraseConfig,
  GrammarTenseType,
  SentenceFormType,
} from './types';

interface UseDialoguePhraseStateParams {
  config: DialoguePhraseConfig;
  isReadOnly: boolean;
  onStateChange?: (state: unknown) => void;
  onSubmitAnswer?: (answer: unknown) => void;
  onWrongAttempt?: (attempt: EngineWrongAttemptDetails) => void;
}

export function useDialoguePhraseState({
  config,
  isReadOnly,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
}: UseDialoguePhraseStateParams) {
  const theme = useThemeStore((s) => s.themeMode);
  const { cvdMode, highContrast, dualCodingMode } = useComfortStore();
  const useDualCoding = resolveEffectiveDualCoding({
    theme,
    cvdMode,
    highContrast,
    dualCodingMode,
  });

  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<DialogueBuilderMode>(
    lockedMode || 'sentence_order'
  );

  const vocabPairs = useMemo(
    () =>
      Array.isArray(config.vocabPairs) && config.vocabPairs.length > 0
        ? config.vocabPairs
        : DEFAULT_VOCAB_PAIRS,
    [config.vocabPairs]
  );
  const shuffledTranslations = useMemo(
    () => [...vocabPairs].sort((a, b) => a.translation.localeCompare(b.translation, 'uk')),
    [vocabPairs]
  );
  const [selectedVocabId, setSelectedVocabId] = useState<string | null>(null);
  const [vocabMatches, setVocabMatches] = useState<Record<string, string>>({});

  const [templateIdx, setTemplateIdx] = useState(0);
  const hasCustomSentence = Array.isArray(config.tokens) && config.tokens.length > 0;
  const activeTemplate = DEFAULT_DIALOGUES[templateIdx] || DEFAULT_DIALOGUES[0];

  const sourceBank = useMemo(() => {
    const raw = hasCustomSentence ? config.tokens! : activeTemplate.shuffledTokens;
    return raw.map((text, idx) => ({ id: `${templateIdx}_${idx}`, text }));
  }, [hasCustomSentence, config.tokens, activeTemplate, templateIdx]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [subject, setSubject] = useState<string>(config.initialSubject || 'She');
  const [tense, setTense] = useState<GrammarTenseType>(config.initialTense || 'present_simple');
  const [form, setForm] = useState<SentenceFormType>(config.initialForm || 'question');
  const [verbKey, setVerbKey] = useState<'study' | 'go' | 'play' | 'build'>(
    config.verbKey || 'study'
  );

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

  const evaluateVerify = () => {
    const outcome = verifyDialoguePhraseState({
      activeMode,
      config,
      vocabPairs,
      vocabMatches,
      hasCustomSentence,
      activeTemplate,
      assembledSentence,
      assembledCount: assembledItems.length,
      sourceBankCount: sourceBank.length,
      subject,
      tense,
      form,
      conjugatedSentence: conjugated.sentence,
    });
    setIsSuccess(outcome.ok);
    setFeedback(outcome.feedback);
    if (outcome.ok && outcome.submitPayload) {
      onSubmitAnswer?.(outcome.submitPayload);
    } else if (!outcome.ok && outcome.wrongAttempt) {
      onWrongAttempt?.(outcome.wrongAttempt);
    }
  };

  const currentPrompt = hasCustomSentence
    ? config.promptQuestion || 'Складіть відповідь у правильному порядку слів:'
    : activeTemplate.promptQuestion;
  const currentTranslation = hasCustomSentence
    ? config.translationUa
    : activeTemplate.translationUa;

  return {
    useDualCoding,
    lockedMode,
    activeMode,
    setActiveMode,
    vocabPairs,
    shuffledTranslations,
    selectedVocabId,
    setSelectedVocabId,
    vocabMatches,
    setVocabMatches,
    templateIdx,
    setTemplateIdx,
    hasCustomSentence,
    sourceBank,
    selectedIds,
    setSelectedIds,
    assembledItems,
    assembledSentence,
    currentPrompt,
    currentTranslation,
    subject,
    setSubject,
    tense,
    setTense,
    form,
    setForm,
    verbKey,
    setVerbKey,
    conjugated,
    speechNotice,
    feedback,
    setFeedback,
    isSuccess,
    setIsSuccess,
    handleSpeak,
    addToken,
    removeToken,
    moveToken,
    evaluateVerify,
  };
}
