import React from 'react';
import { Button } from '../ui/Button';
import { SandboxFocusTintPolicy, useComfortStore } from '../../core/state/useComfortStore';

const FOCUS_POLICY_OPTIONS: Array<{
  value: SandboxFocusTintPolicy;
  label: string;
  hint: string;
}> = [
  {
    value: 'user_toggle',
    label: 'Перемикач у блоці',
    hint: 'За замовчуванням системна тема, перемикання доступне у самому міні-блоці.',
  },
  {
    value: 'system_only',
    label: 'Лише системна тема',
    hint: 'Усі вбудовані міні-блоки завжди наслідують обрану тему застосунку.',
  },
  {
    value: 'focus_tint_default',
    label: 'М’який фокус одразу',
    hint: 'Сумісні міні-блоки відкриваються з м’яким тематичним фокус-відтінком.',
  },
];

export const SandboxFocusPolicyControl: React.FC = () => {
  const sandboxFocusTintPolicy = useComfortStore((s) => s.sandboxFocusTintPolicy);
  const setSandboxFocusTintPolicy = useComfortStore((s) => s.setSandboxFocusTintPolicy);
  const activeOption =
    FOCUS_POLICY_OPTIONS.find((opt) => opt.value === sandboxFocusTintPolicy) ||
    FOCUS_POLICY_OPTIONS[0];

  return (
    <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2 min-w-0 max-w-full">
      <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
        🎯 Фокус-палітра міні-ігор і вправ
      </div>
      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
        Керує м’яким тематичним підсвічуванням інтерактивних міні-блоків і перемикачем на слайді.
      </p>
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {FOCUS_POLICY_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            variant={sandboxFocusTintPolicy === opt.value ? 'accent' : 'outline'}
            size="sm"
            aria-pressed={sandboxFocusTintPolicy === opt.value}
            onClick={() => setSandboxFocusTintPolicy(opt.value)}
          >
            {opt.label}
          </Button>
        ))}
      </div>
      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
        {activeOption.hint}
      </p>
    </div>
  );
};
