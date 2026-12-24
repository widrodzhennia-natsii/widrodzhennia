import React from 'react';
import { Button } from '../../components/ui/Button';
import { DEFAULT_DIALOGUES } from './presets';
import type { VocabPairSpec } from './types';

interface VocabMatchPanelProps {
  isReadOnly: boolean;
  vocabPairs: VocabPairSpec[];
  shuffledTranslations: VocabPairSpec[];
  selectedVocabId: string | null;
  vocabMatches: Record<string, string>;
  onToggleSelectWord: (id: string) => void;
  onAssignTranslation: (translationId: string) => void;
}

export const VocabMatchPanel: React.FC<VocabMatchPanelProps> = ({
  isReadOnly,
  vocabPairs,
  shuffledTranslations,
  selectedVocabId,
  vocabMatches,
  onToggleSelectWord,
  onAssignTranslation,
}) => (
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
            onClick={() => onToggleSelectWord(pair.id)}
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
          onClick={() => onAssignTranslation(tr.id)}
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
);

interface SentenceOrderPanelProps {
  isReadOnly: boolean;
  hasCustomSentence: boolean;
  templateIdx: number;
  currentPrompt: string;
  currentTranslation?: string;
  sourceBank: Array<{ id: string; text: string }>;
  selectedIds: string[];
  assembledItems: Array<{ id: string; text: string }>;
  assembledSentence: string;
  onSelectTemplate: (idx: number) => void;
  onSpeak: (text: string) => void;
  onClear: () => void;
  onMoveToken: (idx: number, delta: -1 | 1) => void;
  onRemoveToken: (id: string) => void;
  onAddToken: (id: string) => void;
}

export const SentenceOrderPanel: React.FC<SentenceOrderPanelProps> = ({
  isReadOnly,
  hasCustomSentence,
  templateIdx,
  currentPrompt,
  currentTranslation,
  sourceBank,
  selectedIds,
  assembledItems,
  assembledSentence,
  onSelectTemplate,
  onSpeak,
  onClear,
  onMoveToken,
  onRemoveToken,
  onAddToken,
}) => (
  <div className="space-y-3">
    {!hasCustomSentence && !isReadOnly && (
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {DEFAULT_DIALOGUES.map((tpl, idx) => (
          <Button
            key={tpl.id}
            type="button"
            size="sm"
            variant={templateIdx === idx ? 'accent' : 'outline'}
            onClick={() => onSelectTemplate(idx)}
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
          onClick={() => onSpeak(currentPrompt.replace(/^Partner:\s*/i, '').replace(/["«»]/g, ''))}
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

    <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-muted)]">
        <span>Зібрана фраза ({assembledItems.length} / {sourceBank.length}):</span>
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          {assembledSentence && (
            <Button type="button" size="sm" variant="outline" onClick={() => onSpeak(assembledSentence)}>
              🔊 Прослухати відповідь
            </Button>
          )}
          {!isReadOnly && selectedIds.length > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={onClear}>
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
                    onClick={() => onMoveToken(idx, -1)}
                    disabled={idx === 0}
                    className="px-1 text-xs rounded hover:bg-[var(--surface-alt)] disabled:opacity-30 cursor-pointer"
                    aria-label={`Перемістити ${item.text} ліворуч`}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveToken(idx, 1)}
                    disabled={idx === assembledItems.length - 1}
                    className="px-1 text-xs rounded hover:bg-[var(--surface-alt)] disabled:opacity-30 cursor-pointer"
                    aria-label={`Перемістити ${item.text} праворуч`}
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveToken(item.id)}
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
                onClick={() => onAddToken(item.id)}
              >
                {item.text}
              </Button>
            );
          })}
        </div>
      </div>
    )}
  </div>
);

