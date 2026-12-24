import React, { useEffect, useState } from 'react';
import {
  COMPACT_KEYPAD_PROFILES,
  type KeypadProfile,
  sanitizeBridgeInputValue,
} from '../../components/learning/keypadProfiles';
import {
  advanceMixedFractionStep,
  applyBackspace,
  applyTokenInsert,
  type MixedFractionStep,
} from '../../components/learning/mathKeypadLogic';

export interface ActiveBridgeInputRequest {
  fieldId: string;
  kind: KeypadProfile;
  value: string;
  label?: string;
  placeholder?: string;
  unit?: string;
  maxLength: number;
}

interface CompactBridgeKeypadDockProps {
  request: ActiveBridgeInputRequest;
  isSideLayout?: boolean;
  onChangeValue: (fieldId: string, nextValue: string, submit?: boolean) => void;
  onClose: () => void;
}

export const CompactBridgeKeypadDock: React.FC<CompactBridgeKeypadDockProps> = ({
  request,
  isSideLayout = false,
  onChangeValue,
  onClose,
}) => {
  const [mixedStep, setMixedStep] = useState<MixedFractionStep | null>(null);
  const profile = COMPACT_KEYPAD_PROFILES[request.kind] || COMPACT_KEYPAD_PROFILES.decimal;

  useEffect(() => {
    setMixedStep(null);
  }, [request.fieldId, request.kind]);

  const commitValue = (rawNext: string, submit = false) => {
    const clean = sanitizeBridgeInputValue(rawNext, request.kind, request.maxLength);
    onChangeValue(request.fieldId, clean, submit);
  };

  const handleInsert = (insertStr: string) => {
    const { nextValue } = applyTokenInsert(
      request.value,
      request.value.length,
      request.value.length,
      { insert: insertStr }
    );
    commitValue(nextValue, false);
    if (mixedStep === 'whole' && insertStr === ' ') {
      setMixedStep('num');
    } else if (mixedStep === 'num' && insertStr === '/') {
      setMixedStep('den');
    }
  };

  const handleBackspace = () => {
    const { nextValue } = applyBackspace(
      request.value,
      request.value.length,
      request.value.length
    );
    commitValue(nextValue, false);
  };

  const handleClear = () => {
    setMixedStep(null);
    commitValue('', false);
  };

  const handleMixedFraction = () => {
    const { nextValue, nextStep } = advanceMixedFractionStep(
      request.value,
      request.value.length,
      request.value.length,
      mixedStep
    );
    setMixedStep(nextStep);
    if (nextValue !== request.value) {
      commitValue(nextValue, false);
    }
  };

  const keyBaseCls =
    'flex items-center justify-center rounded-[var(--radius-sm)] border font-bold transition-colors motion-reduce:transition-none cursor-pointer select-none touch-manipulation active:scale-[0.97] min-h-[44px] sm:min-h-[48px]';
  const digitCls = `${keyBaseCls} bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] text-base font-mono`;
  const opCls = `${keyBaseCls} bg-[var(--surface-alt)] text-[var(--primary-dark)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] text-base font-mono`;
  const actionCls = `${keyBaseCls} bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] text-sm px-2`;

  return (
    <section
      role="group"
      aria-label={`Компактна клавіатура: ${profile.title}`}
      data-keypad-bridge-dock={request.kind}
      className={`bg-[var(--surface-alt)] border-[var(--border)] p-2.5 space-y-2 min-w-0 max-w-full ${
        isSideLayout
          ? 'w-full lg:w-[290px] lg:shrink-0 border-t lg:border-t-0 lg:border-l flex flex-col justify-center'
          : 'w-full border-t'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <div className="flex-prose-safe flex items-center gap-2 text-xs">
          <span className="font-extrabold text-[var(--primary-dark)] truncate">
            {request.label || profile.title}
          </span>
          <span className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] font-mono font-extrabold text-[var(--text)] min-w-[44px] text-center">
            {request.value || request.placeholder || '—'}
          </span>
          {request.unit && (
            <span className="text-[11px] font-bold text-[var(--text-muted)]">
              {request.unit}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Сховати компактну клавіатуру"
          title="Сховати клавіатуру"
          className="px-2.5 min-h-[36px] min-w-[36px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)] text-xs font-extrabold cursor-pointer touch-manipulation"
        >
          ✕
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5 min-w-0 max-w-full">
        {profile.keys.map((item, idx) => {
          if (item.kind === 'backspace') {
            return (
              <button
                key={`dock_bs_${idx}`}
                type="button"
                title={item.title}
                aria-label={item.title}
                onClick={handleBackspace}
                className={actionCls}
              >
                {item.label}
              </button>
            );
          }
          if (item.kind === 'clear') {
            return (
              <button
                key={`dock_clr_${idx}`}
                type="button"
                title={item.title}
                aria-label={item.title}
                onClick={handleClear}
                className={actionCls}
              >
                {item.label}
              </button>
            );
          }
          if (item.kind === 'submit') {
            return (
              <button
                key={`dock_sub_${idx}`}
                type="button"
                title={item.title}
                aria-label={item.title}
                onClick={() => commitValue(request.value, true)}
                className={`${keyBaseCls} bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)] text-base font-extrabold hover:opacity-90`}
              >
                {item.label}
              </button>
            );
          }
          if (item.kind === 'mixed_fraction') {
            return (
              <button
                key={`dock_mf_${idx}`}
                type="button"
                title={item.title}
                aria-pressed={mixedStep !== null}
                onClick={handleMixedFraction}
                className={`${keyBaseCls} col-span-2 px-2 text-xs whitespace-nowrap ${
                  mixedStep !== null
                    ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--primary-dark)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--primary-dark)] hover:border-[var(--accent)]'
                }`}
              >
                {mixedStep === 'whole'
                  ? 'ціле →'
                  : mixedStep === 'num'
                  ? 'чис/зн →'
                  : mixedStep === 'den'
                  ? '✓ готово'
                  : item.label}
              </button>
            );
          }
          const isDigit = /^[0-9]$/.test(item.label);
          return (
            <button
              key={`dock_ins_${item.label}_${idx}`}
              type="button"
              title={item.title}
              onClick={() => handleInsert(item.insert)}
              className={isDigit ? digitCls : opCls}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </section>
  );
};
