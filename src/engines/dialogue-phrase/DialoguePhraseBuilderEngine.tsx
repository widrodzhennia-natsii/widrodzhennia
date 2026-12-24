import React from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SentenceOrderPanel, VocabMatchPanel } from './DialoguePhrasePanels';
import { TenseAgreementPanel } from './TenseAgreementPanel';
import { useDialoguePhraseState } from './useDialoguePhraseState';
import type { DialoguePhraseConfig } from './types';

export type {
  DialogueBuilderMode,
  SentenceFormType,
  GrammarTenseType,
  VocabPairSpec,
  DialoguePhraseConfig,
} from './types';

export const DialoguePhraseBuilderEngine: React.FC<EngineProps<DialoguePhraseConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const state = useDialoguePhraseState({
    config,
    isReadOnly,
    onStateChange,
    onSubmitAnswer,
    onWrongAttempt: (attempt) => onWrongAttempt?.(attempt),
  });

  const { activeMode, setActiveMode, lockedMode } = state;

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
              state.setFeedback(null);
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
              state.setFeedback(null);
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
              state.setFeedback(null);
            }}
          >
            🗂️ Лексика і переклад
          </Button>
        </div>
      )}

      {activeMode === 'vocab_match' ? (
        <VocabMatchPanel
          isReadOnly={isReadOnly}
          vocabPairs={state.vocabPairs}
          shuffledTranslations={state.shuffledTranslations}
          selectedVocabId={state.selectedVocabId}
          vocabMatches={state.vocabMatches}
          onToggleSelectWord={(id) =>
            state.setSelectedVocabId(state.selectedVocabId === id ? null : id)
          }
          onAssignTranslation={(trId) => {
            if (!state.selectedVocabId) return;
            state.setVocabMatches((prev) => ({
              ...prev,
              [state.selectedVocabId!]: trId,
            }));
            state.setSelectedVocabId(null);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
        />
      ) : activeMode === 'sentence_order' ? (
        <SentenceOrderPanel
          isReadOnly={isReadOnly}
          hasCustomSentence={state.hasCustomSentence}
          templateIdx={state.templateIdx}
          currentPrompt={state.currentPrompt}
          currentTranslation={state.currentTranslation}
          sourceBank={state.sourceBank}
          selectedIds={state.selectedIds}
          assembledItems={state.assembledItems}
          assembledSentence={state.assembledSentence}
          onSelectTemplate={(idx) => {
            state.setTemplateIdx(idx);
            state.setSelectedIds([]);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onSpeak={state.handleSpeak}
          onClear={() => {
            state.setSelectedIds([]);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onMoveToken={state.moveToken}
          onRemoveToken={state.removeToken}
          onAddToken={state.addToken}
        />
      ) : (
        <TenseAgreementPanel
          isReadOnly={isReadOnly}
          useDualCoding={state.useDualCoding}
          subject={state.subject}
          tense={state.tense}
          form={state.form}
          verbKey={state.verbKey}
          conjugated={state.conjugated}
          onSelectSubject={(s) => {
            state.setSubject(s);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onSelectTense={(t) => {
            state.setTense(t);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onSelectForm={(f) => {
            state.setForm(f);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onSelectVerb={(vk) => {
            state.setVerbKey(vk);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onSpeak={state.handleSpeak}
        />
      )}

      {state.speechNotice && (
        <div className="text-xs font-medium text-[var(--text-muted)]">{state.speechNotice}</div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" size="md" variant="accent" onClick={state.evaluateVerify}>
            ✓ Перевірити репліку
          </Button>
        </div>
      )}

      {state.feedback && (
        <div className={`status-panel ${state.isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {state.feedback}
        </div>
      )}
    </div>
  );
};
