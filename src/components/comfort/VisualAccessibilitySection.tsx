import React from 'react';
import { Button } from '../ui/Button';
import {
  CvdMode,
  DualCodingMode,
  TintPreset,
  resolveEffectiveDualCoding,
  useComfortStore,
} from '../../core/state/useComfortStore';
import { SandboxFocusPolicyControl } from './SandboxFocusPolicyControl';

const CVD_OPTIONS: Array<{ value: CvdMode; label: string }> = [
  { value: 'none', label: 'Стандартна' },
  { value: 'deuteranopia-protanopia', label: 'Okabe–Ito (Черв./Зел.)' },
  { value: 'tritanopia', label: 'Тританопія (Син./Жовт.)' },
];

const DUAL_OPTIONS: Array<{ value: DualCodingMode; label: string }> = [
  { value: 'auto', label: 'Авто (при моно/CVD/контрасті)' },
  { value: 'on', label: 'Завжди увімкнено' },
  { value: 'off', label: 'Вимкнено' },
];

const TINT_OPTIONS: Array<{ value: TintPreset; label: string }> = [
  { value: 'none', label: 'Без фільтра' },
  { value: 'warm-amber', label: 'Бурштин' },
  { value: 'cool-blue', label: 'Блакить' },
  { value: 'soft-mint', label: 'М’ята' },
  { value: 'rose-peach', label: 'Персик' },
];

export const VisualAccessibilitySection: React.FC = () => {
  const {
    theme,
    cvdMode,
    highContrast,
    followSystemContrast,
    autoSwitchContrastTheme,
    linkedContrastTheme,
    contrastHintDismissed,
    dualCodingMode,
    tintPreset,
    tintOpacity,
    setCvdMode,
    setHighContrast,
    setFollowSystemContrast,
    setAutoSwitchContrastTheme,
    setLinkedContrastTheme,
    dismissContrastHint,
    setDualCodingMode,
    setTintPreset,
    setTintOpacity,
  } = useComfortStore();

  const isDualActive = resolveEffectiveDualCoding({
    theme,
    cvdMode,
    highContrast,
    dualCodingMode,
  });
  const showContrastSpecialtyHint =
    highContrast && !autoSwitchContrastTheme && !contrastHintDismissed;

  return (
    <div className="space-y-3 min-w-0 max-w-full">
      {/* 1. Корекція кольоросприйняття (CVD: Okabe-Ito / Тританопія) */}
      <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5 min-w-0 max-w-full">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
            🔷 Корекція кольоросприйняття (CVD)
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            Перебудовує статуси, графіки та синтаксис на безпечні осі поверх будь-якої кольорової теми (без потреби в Ч/Б).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          {CVD_OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              type="button"
              variant={cvdMode === opt.value ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setCvdMode(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>

        {/* Живий індикатор статусних кольорів + подвійних символів */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[0.6875rem] font-extrabold min-w-0 max-w-full">
          <span
            className="px-2 py-1 rounded-[var(--radius-sm)] border"
            style={{
              backgroundColor: 'var(--ok-bg)',
              borderColor: 'var(--ok-border)',
              color: 'var(--ok-text)',
            }}
          >
            {isDualActive ? '● ✓ Правильно' : '✓ Правильно'}
          </span>
          <span
            className="px-2 py-1 rounded-[var(--radius-sm)] border"
            style={{
              backgroundColor: 'var(--warn-bg)',
              borderColor: 'var(--warn-border)',
              color: 'var(--warn-text)',
            }}
          >
            {isDualActive ? '◆ ! Увага' : '! Увага'}
          </span>
          <span
            className="px-2 py-1 rounded-[var(--radius-sm)] border"
            style={{
              backgroundColor: 'var(--err-bg)',
              borderColor: 'var(--err-border)',
              color: 'var(--err-text)',
            }}
          >
            {isDualActive ? '▲ ✕ Помилка' : '✕ Помилка'}
          </span>
        </div>
      </div>

      {/* 2. Високий контраст та системне налаштування prefers-contrast */}
      <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5 min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="space-y-0.5 flex-prose-safe">
            <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              ◈ Високий контраст інтерфейсу
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              Посилює чіткість рамок, тексту та подвійні фокус-кільця поверх обраної теми.
            </p>
          </div>
          <Button
            type="button"
            variant={highContrast ? 'accent' : 'outline'}
            size="sm"
            aria-pressed={highContrast}
            onClick={() => setHighContrast(!highContrast)}
          >
            {highContrast ? '✓ Посилено' : 'Увімкнути'}
          </Button>
        </div>

        <label className="flex items-start gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={followSystemContrast}
            onChange={(e) => setFollowSystemContrast(e.target.checked)}
            className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
          />
          <span className="leading-snug">
            Автоматично реагувати на системний режим високого контрасту ОС (prefers-contrast: more)
          </span>
        </label>

        <label className="flex items-start gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={autoSwitchContrastTheme}
            onChange={(e) => setAutoSwitchContrastTheme(e.target.checked)}
            className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
          />
          <span className="leading-snug">
            Автоматично вмикати спеціальну висококонтрастну тему при активації режиму
          </span>
        </label>

        {autoSwitchContrastTheme && (
          <div className="flex flex-wrap items-center gap-1.5 pl-6 min-w-0 max-w-full">
            <Button
              type="button"
              variant={linkedContrastTheme === 'contrast-light' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setLinkedContrastTheme('contrast-light')}
            >
              🔆 Контраст Світла
            </Button>
            <Button
              type="button"
              variant={linkedContrastTheme === 'contrast-dark' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setLinkedContrastTheme('contrast-dark')}
            >
              ⚡ Контраст Темна
            </Button>
          </div>
        )}

        {showContrastSpecialtyHint && (
          <div
            className="guidance-box flex flex-wrap items-start justify-between gap-2 text-[11px] leading-snug p-2.5 min-w-0 max-w-full"
            role="status"
          >
            <p className="min-w-0 flex-1 font-bold">
              Палітри з міткою ◈ («Контраст Світла» та «Контраст Темна») дають максимальний контраст, але ви можете вільно поєднувати високий контраст із будь-якою іншою темою.
            </p>
            <button
              type="button"
              onClick={dismissContrastHint}
              aria-label="Приховати підказку контрасту"
              className="text-xs font-extrabold px-1.5 py-0.5 cursor-pointer shrink-0 opacity-80 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* 3. Подвійне кодування та фільтр світлочутливості (Ірлен) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full">
        <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
            📐 Подвійне кодування (форма + штрих)
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            Дублює кольори в діаграмах, Canvas і синтаксисі формами маркерів, лініями та мітками.
          </p>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {DUAL_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                type="button"
                variant={dualCodingMode === opt.value ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setDualCodingMode(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
            🌤️ Тонування при світлочутливості
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            М’який кольоровий фільтр фону (при синдромі Ірлена) поверх інтерфейсу.
          </p>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {TINT_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                type="button"
                variant={tintPreset === opt.value ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setTintPreset(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
          {tintPreset !== 'none' && (
            <div className="pt-1 space-y-1">
              <div className="flex justify-between text-[11px] font-bold">
                <span>Насиченість фільтра</span>
                <span className="tabular-nums font-mono">{Math.round(tintOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.25"
                step="0.01"
                value={tintOpacity}
                onChange={(e) => setTintOpacity(Number(e.target.value))}
                className="settings-range"
                aria-label="Інтенсивність тонувального фільтра"
              />
            </div>
          )}
        </div>
      </div>

      {/* 4. Політика фокус-палітри міні-блоків */}
      <SandboxFocusPolicyControl />
    </div>
  );
};
