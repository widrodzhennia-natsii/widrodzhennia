import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../ui/Button';
import { useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import {
  CARE_SLOT_META,
  type CareRhythmMode,
  type CareSlotKind,
  DEFAULT_CARE_QUEUE,
} from '../../features/care-rhythm/careRhythm.types';

const CARE_MODE_OPTIONS: Array<{
  mode: CareRhythmMode;
  label: string;
  description: string;
}> = [
  {
    mode: 'auto_queue',
    label: 'За часом і сюжетом (рекомендовано)',
    description: 'М’яка пропозиція на межі кроку після інтервалу фокусу та реакція на поспіх.',
  },
  {
    mode: 'soft_cue',
    label: 'Тільки сюжетні нагадування',
    description: 'Без авто-відкриття модалки — лише індикатор і кнопка запуску паузи.',
  },
  {
    mode: 'off',
    label: 'Вимкнути фоновий таймер',
    description: 'Залишаються лише вбудовані в уроки паузи та перерви за розкладом.',
  },
];

const CARE_INTERVAL_OPTIONS = [10, 15, 20, 25] as const;

const SLOT_DESCRIPTIONS: Record<CareSlotKind, string> = {
  eye_rest: 'Очі та розфокусування (правило 20–20–20, вісімка)',
  somatic_body: 'Тіло й рухливість (плечі, спина, потягування)',
  voice_speech: 'Мовленнєвий апарат і дикція (можна вимкнути в тихому класі)',
  breath_or_brain: 'Дихання і когнітивне перемикання',
};

interface CareRhythmSettingsSectionProps {
  compact?: boolean;
}

export const CareRhythmSettingsSection: React.FC<CareRhythmSettingsSectionProps> = ({
  compact = false,
}) => {
  const { mode, intervalMinutes, enabledSlots, setCarePreferences } = useCareRhythmStore(
    useShallow((s) => ({
      mode: s.mode,
      intervalMinutes: s.intervalMinutes,
      enabledSlots: s.enabledSlots,
      setCarePreferences: s.setCarePreferences,
    }))
  );

  const handleToggleSlot = (slot: CareSlotKind) => {
    const isEnabled = enabledSlots.includes(slot);
    if (isEnabled && enabledSlots.length <= 1) {
      return; // Must keep at least 1 active channel
    }
    const nextSlots = isEnabled
      ? enabledSlots.filter((s) => s !== slot)
      : DEFAULT_CARE_QUEUE.filter((s) => s === slot || enabledSlots.includes(s));
    setCarePreferences({ enabledSlots: nextSlots });
  };

  const activeModeMeta =
    CARE_MODE_OPTIONS.find((opt) => opt.mode === mode) || CARE_MODE_OPTIONS[0];
  const isVoiceMuted = !enabledSlots.includes('voice_speech');

  return (
    <section
      aria-label="Ритм турботи й перемикань"
      className={`${
        compact
          ? 'p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5'
          : 'surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-3'
      } min-w-0 max-w-full`}
    >
      <div className="space-y-0.5 flex-prose-safe">
        <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          🌿 Ритм турботи й перемикань
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
          {activeModeMeta.description}
        </p>
      </div>

      {/* 1. Queue mode */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[var(--text)]">Режим роботи черги</div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Режим черги турботи">
          {CARE_MODE_OPTIONS.map((opt) => (
            <Button
              key={opt.mode}
              type="button"
              size="sm"
              variant={mode === opt.mode ? 'accent' : 'outline'}
              aria-pressed={mode === opt.mode}
              onClick={() => setCarePreferences({ mode: opt.mode })}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {/* 2. Focus interval */}
      {mode !== 'off' && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold text-[var(--text)]">Інтервал активного фокусу</div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Інтервал фокусу">
            {CARE_INTERVAL_OPTIONS.map((min) => (
              <Button
                key={min}
                type="button"
                size="sm"
                variant={intervalMinutes === min ? 'accent' : 'outline'}
                aria-pressed={intervalMinutes === min}
                onClick={() => setCarePreferences({ intervalMinutes: min })}
              >
                {min} хв{min === 15 ? ' · базово' : ''}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Enabled care channels */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-[var(--text)]">
            Канали в черзі (мінімум 1 активний)
          </span>
          {isVoiceMuted && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)]">
              🔇 Тихий режим: без вправ голосу
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {DEFAULT_CARE_QUEUE.map((slot) => {
            const meta = CARE_SLOT_META[slot];
            const checked = enabledSlots.includes(slot);
            const isLastRemaining = checked && enabledSlots.length <= 1;
            return (
              <label
                key={slot}
                className={`p-2 rounded-[var(--radius-sm)] border text-xs flex items-start gap-2 cursor-pointer transition-colors ${
                  checked
                    ? 'bg-[var(--surface)] border-[var(--accent)] text-[var(--text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                } ${isLastRemaining ? 'opacity-85 cursor-not-allowed' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={isLastRemaining}
                  onChange={() => handleToggleSlot(slot)}
                  className="mt-0.5 shrink-0"
                />
                <span className="min-w-0 leading-snug">
                  <strong className="block text-[11px]">
                    {meta.icon} {meta.shortLabel}
                  </strong>
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    {SLOT_DESCRIPTIONS[slot]}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
};
