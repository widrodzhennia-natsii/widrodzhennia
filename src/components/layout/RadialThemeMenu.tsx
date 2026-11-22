import React, { useRef, useState } from 'react';
import { THEME_OPTIONS, ThemeMode, useThemeStore } from '../../core/state/useThemeStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { ViewportPopover } from '../ui/ViewportPopover';
import { ComfortToggleControl } from '../comfort/ComfortToggleControl';
import { ComfortQuickPresetsBar } from '../comfort/ComfortQuickPresetsBar';

const THEME_GLYPHS: Record<ThemeMode, { icon: string; short: string }> = {
  cream: { icon: '☀', short: 'Крем' },
  sage: { icon: '🌿', short: 'Шавлія' },
  nordic: { icon: '❄', short: 'Сканди' },
  lavender: { icon: '🪻', short: 'Лаванда' },
  'comfort-light': { icon: '🪶', short: 'Комф. Світла' },
  'contrast-light': { icon: '🔆', short: 'Контр. Світла' },
  focus: { icon: '🌙', short: 'Фокус' },
  cozy: { icon: '🏡', short: 'Затишок' },
  'comfort-dark': { icon: '🦉', short: 'Комф. Темна' },
  'contrast-dark': { icon: '⚡', short: 'Контр. Темна' },
  'mono-light': { icon: '◐', short: 'Ч/Б Світла' },
  'mono-dark': { icon: '◑', short: 'Ч/Б Темна' },
};

export const RadialThemeMenu: React.FC = () => {
  const { themeMode } = useThemeStore();
  const {
    comfortPresetActive,
    cvdMode,
    highContrast,
    autoSwitchContrastTheme,
    contrastHintDismissed,
    setTheme,
    setPanelOpen,
    setCvdMode,
    toggleHighContrast,
    dismissContrastHint,
  } = useComfortStore();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const activeGlyph = THEME_GLYPHS[themeMode] || THEME_GLYPHS.cream;
  const showContrastHint = highContrast && !autoSwitchContrastTheme && !contrastHintDismissed;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Швидкий вибір теми та особливого комфорту читання"
        title="Палітра оформлення та особливий комфорт читання"
        className="btn btn-outline btn-sm radial-theme-trigger shrink-0"
      >
        <span aria-hidden="true">
          {comfortPresetActive ? '📖' : highContrast ? '◈' : activeGlyph.icon}
        </span>
        <span className="hidden lg:inline">
          {comfortPresetActive
            ? 'Комфорт ✦'
            : highContrast
            ? 'Контраст ◈'
            : activeGlyph.short}
        </span>
      </button>

      <ViewportPopover
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        triggerRef={triggerRef}
        preferredWidth={440}
        preferredMaxHeight={640}
        align="end"
        className="radial-theme-popover"
        ariaLabel="Радіальне меню вибору палітри та особливого комфорту читання"
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[var(--border)] min-w-0">
          <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--primary-dark)] truncate">
            🎨 Тема (12 палітр)
          </span>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] px-1.5 py-0.5 cursor-pointer shrink-0"
            aria-label="Закрити меню тем"
          >
            ✕
          </button>
        </div>

        <div className="radial-theme-ring" role="radiogroup" aria-label="Доступні палітри оформлення">
          {THEME_OPTIONS.map((opt, idx) => {
            const glyph = THEME_GLYPHS[opt.id];
            const isSelected = themeMode === opt.id;
            const isComfortSpecialty = Boolean(opt.isComfortSpecialty);
            const isContrastSpecialty = Boolean(opt.isHighContrastSpecialty);
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  setTheme(opt.id);
                }}
                className={`radial-theme-petal ${
                  isComfortSpecialty ? 'radial-theme-petal--comfort' : ''
                } ${isComfortSpecialty && comfortPresetActive ? 'radial-theme-petal--comfort-glow' : ''} ${
                  isContrastSpecialty ? 'radial-theme-petal--contrast' : ''
                } ${isContrastSpecialty && highContrast ? 'radial-theme-petal--contrast-glow' : ''} ${
                  isSelected ? 'radial-theme-petal--active' : ''
                }`}
                data-ring-idx={idx}
              >
                <span className="text-sm leading-none" aria-hidden="true">
                  {glyph.icon}
                </span>
                <span className="text-[10.5px] font-extrabold leading-tight truncate max-w-full">
                  {glyph.short}
                </span>
                {isComfortSpecialty ? (
                  <span className="comfort-specialty-tag">✦ Комфорт</span>
                ) : isContrastSpecialty ? (
                  <span className="contrast-specialty-tag">◈ Контраст</span>
                ) : (
                  <span className="text-[9px] opacity-75 leading-none">
                    {opt.group === 'mono' ? '0% кольору' : opt.group === 'dark' ? 'Темна' : 'Світла'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {showContrastHint && (
          <div className="mt-2 p-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-[11px] flex items-start justify-between gap-2 min-w-0 max-w-full">
            <span className="leading-snug">
              ◈ Під «Високий контраст» спеціально розроблені палітри <strong>Контр. Світла</strong> та{' '}
              <strong>Контр. Темна</strong>. Автоперемикання доступне у налаштуваннях комфорту.
            </span>
            <button
              type="button"
              onClick={dismissContrastHint}
              className="font-bold px-1 cursor-pointer shrink-0"
              aria-label="Сховати підказку високого контрасту"
            >
              ✕
            </button>
          </div>
        )}

        <div className="mt-2.5 pt-2.5 border-t border-[var(--border)] flex flex-col gap-2 min-w-0 max-w-full">
          <ComfortToggleControl
            compact
            onOpenSettings={() => {
              setIsOpen(false);
              setPanelOpen(true);
            }}
          />

          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <button
              type="button"
              onClick={toggleHighContrast}
              aria-pressed={highContrast}
              className={`btn btn-sm flex-1 ${highContrast ? 'btn-accent' : 'btn-outline'}`}
            >
              ◈ Високий контраст{highContrast ? ' ✓' : ''}
            </button>
            <button
              type="button"
              onClick={() =>
                setCvdMode(cvdMode === 'deuteranopia-protanopia' ? 'none' : 'deuteranopia-protanopia')
              }
              aria-pressed={cvdMode === 'deuteranopia-protanopia'}
              className={`btn btn-sm flex-1 ${
                cvdMode !== 'none' ? 'btn-accent' : 'btn-outline'
              }`}
            >
              🔷 Okabe–Ito{cvdMode !== 'none' ? ' ✓' : ''}
            </button>
          </div>

          <ComfortQuickPresetsBar
            onOpenManager={() => {
              setIsOpen(false);
              setPanelOpen(true);
            }}
          />

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setPanelOpen(true);
            }}
            className="btn btn-outline btn-sm w-full"
          >
            ⚙️ Налаштувати особливий комфорт
          </button>
        </div>
      </ViewportPopover>
    </>
  );
};

