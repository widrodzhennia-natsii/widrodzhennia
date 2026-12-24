import React from 'react';
import { Button } from '../../components/ui/Button';
import { SUBJECTS, VERB_MAP } from './presets';
import type { GrammarSlotItem, GrammarTenseType, SentenceFormType } from './types';

interface TenseAgreementPanelProps {
  isReadOnly: boolean;
  useDualCoding: boolean;
  subject: string;
  tense: GrammarTenseType;
  form: SentenceFormType;
  verbKey: 'study' | 'go' | 'play' | 'build';
  conjugated: { slots: GrammarSlotItem[]; sentence: string; ruleNote: string };
  onSelectSubject: (s: string) => void;
  onSelectTense: (t: GrammarTenseType) => void;
  onSelectForm: (f: SentenceFormType) => void;
  onSelectVerb: (v: 'study' | 'go' | 'play' | 'build') => void;
  onSpeak: (text: string) => void;
}

export const TenseAgreementPanel: React.FC<TenseAgreementPanelProps> = ({
  isReadOnly,
  useDualCoding,
  subject,
  tense,
  form,
  verbKey,
  conjugated,
  onSelectSubject,
  onSelectTense,
  onSelectForm,
  onSelectVerb,
  onSpeak,
}) => (
  <div className="space-y-3">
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
              onClick={() => onSelectSubject(s)}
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
              onClick={() => onSelectTense(t.id)}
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
              onClick={() => onSelectForm(f.id)}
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
              onClick={() => onSelectVerb(vk)}
            >
              {vk} ({VERB_MAP[vk].uaHint.split(' ')[0]})
            </Button>
          ))}
        </div>
      </div>
    </div>

    <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-base font-bold text-[var(--primary-dark)]">{conjugated.sentence}</div>
        <Button type="button" size="sm" variant="outline" onClick={() => onSpeak(conjugated.sentence)}>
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
);
