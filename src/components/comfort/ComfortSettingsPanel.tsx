import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { THEME_OPTIONS } from '../../core/state/useThemeStore';
import { DensityPreference, useLayoutPrefsStore } from '../../core/state/useLayoutPrefsStore';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import {
  FontScale,
  KeypadMode,
  applyGlobalAudioMute,
  useComfortStore,
} from '../../core/state/useComfortStore';
import { DEPTH_MODE_OPTIONS } from '../../core/pedagogy/depthModeHelper';
import { soundEngine } from '../../services/soundEngineService';
import { ComfortToggleControl } from './ComfortToggleControl';
import { ComfortQuickPresetsBar } from './ComfortQuickPresetsBar';
import { ComfortPresetsManager } from './ComfortPresetsManager';
import { VisualAccessibilitySection } from './VisualAccessibilitySection';
import { CareRhythmSettingsSection } from './CareRhythmSettingsSection';

const FONT_SCALES: Array<{ value: FontScale; label: string }> = [
  { value: 1, label: '1×' },
  { value: 1.15, label: '1.15×' },
  { value: 1.3, label: '1.3×' },
  { value: 1.5, label: '1.5×' },
];

const DENSITY_OPTIONS: Array<{ value: DensityPreference; label: string }> = [
  { value: 'auto', label: 'Авто' },
  { value: 'slides', label: 'По кроках' },
  { value: 'cascade', label: 'Каскад' },
  { value: 'document', label: 'Документ' },
];

const KEYPAD_MODE_OPTIONS: Array<{ value: KeypadMode; label: string }> = [
  { value: 'auto', label: 'Авто' },
  { value: 'always_internal', label: 'Завжди вбудована' },
  { value: 'system_only', label: 'Тільки системна' },
];

export const ComfortSettingsPanel: React.FC = () => {
  const {
    isPanelOpen,
    setPanelOpen,
    theme,
    setTheme,
    easyReadingFont,
    setEasyReadingFont,
    textAiriness,
    setTextAiriness,
    fontScale,
    setFontScale,
    calmMode,
    setCalmMode,
    readingRuler,
    setReadingRuler,
    flowDensity,
    setFlowDensity,
    dialogueRevealWithSound,
    setDialogueRevealWithSound,
    keypadMode,
    setKeypadMode,
    depthMode,
    setDepthMode,
    playStaticAudioPreview,
    resetComfortDefaults,
  } = useComfortStore();
  const { bookPageMode, setBookPageMode } = useLayoutPrefsStore();
  const { typingAudioEnabled, setTypingAudioEnabled } = useSettingsStore();

  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(soundEngine.getIsMuted());

  useEffect(() => {
    setIsAudioMuted(soundEngine.getIsMuted());
    const onMuteSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ muted: boolean }>).detail;
      if (detail && typeof detail.muted === 'boolean') {
        setIsAudioMuted(detail.muted);
      } else {
        setIsAudioMuted(soundEngine.getIsMuted());
      }
    };
    window.addEventListener('nush_audio_mute_sync', onMuteSync);
    return () => window.removeEventListener('nush_audio_mute_sync', onMuteSync);
  }, [isPanelOpen]);

  const handleToggleGlobalAudio = () => {
    const nextMuted = !isAudioMuted;
    applyGlobalAudioMute(nextMuted);
    setIsAudioMuted(nextMuted);
  };

  return (
    <Modal
      isOpen={isPanelOpen}
      onClose={() => setPanelOpen(false)}
      title="🌿 Особливий комфорт читання та оформлення"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4 min-w-0 max-w-full">
        {/* 1. Перемикач Особливого комфорту читання */}
        <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
            <div className="space-y-0.5 flex-prose-safe">
              <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
                Спокійне сприйняття тексту
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-snug">
                Шрифт легкого читання, збільшені міжрядкові інтервали, спокійний рух і тиша на старті.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetComfortDefaults}
            >
              ↺ Базові налаштування
            </Button>
          </div>
          <ComfortToggleControl />
        </div>

        {/* 2. Кольорова палітра (ортогональна до режиму комфорту та високого контрасту) */}
        <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
            <span className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              🎨 Палітра кольорів (12 WCAG-тем)
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              Змінюйте кольори вільно · ✦ для комфорту · ◈ для високого контрасту
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {THEME_OPTIONS.map((opt) => {
              const isSpecial = Boolean(opt.isComfortSpecialty || opt.isHighContrastSpecialty);
              return (
                <Button
                  key={opt.id}
                  type="button"
                  variant={theme === opt.id ? 'accent' : 'outline'}
                  size="sm"
                  className={isSpecial && theme !== opt.id ? 'border-dashed border-[var(--hl-border)]' : ''}
                  onClick={() => setTheme(opt.id)}
                >
                  {opt.label}
                  {opt.isComfortSpecialty ? ' ✦' : opt.isHighContrastSpecialty ? ' ◈' : ''}
                </Button>
              );
            })}
          </div>
        </div>

        {/* 3. Шрифт і повітряність тексту */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full">
          <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              🔤 Шрифт інтерфейсу
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              <Button
                type="button"
                variant={!easyReadingFont ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setEasyReadingFont(false)}
              >
                Базовий (e-Ukraine / Noto)
              </Button>
              <Button
                type="button"
                variant={easyReadingFont ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setEasyReadingFont(true)}
              >
                Легке читання (Andika)
              </Button>
            </div>
          </div>

          <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              ↔️ Інтервали та простір
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              <Button
                type="button"
                variant={textAiriness === 'normal' ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setTextAiriness('normal')}
              >
                Стандартний
              </Button>
              <Button
                type="button"
                variant={textAiriness === 'relaxed' ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setTextAiriness('relaxed')}
              >
                Повітряний (WCAG)
              </Button>
            </div>
          </div>
        </div>

        {/* 4. Масштаб тексту та щільність уроку */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full">
          <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              🔍 Масштаб тексту
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              {FONT_SCALES.map((sc) => (
                <Button
                  key={sc.value}
                  type="button"
                  variant={fontScale === sc.value ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setFontScale(sc.value)}
                >
                  {sc.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              📑 Подача уроку
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              {DENSITY_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  variant={flowDensity === opt.value ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setFlowDensity(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            <div className="pt-1">
              <Button
                type="button"
                variant={bookPageMode ? 'accent' : 'outline'}
                size="sm"
                onClick={() => setBookPageMode(!bookPageMode)}
              >
                {bookPageMode ? '✓ Режим «Сторінка книги»' : '📖 Режим «Сторінка книги»'}
              </Button>
            </div>
          </div>
        </div>

        {/* 5. Рух, лінійка фокусу та діалоги */}
        <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5">
          <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
            🧭 Фокус і спокій екрану
          </div>
          <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
            <Button
              type="button"
              variant={readingRuler ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setReadingRuler(!readingRuler)}
            >
              {readingRuler ? '✓ Лінійка фокусу: Увімк' : '📏 Лінійка фокусу: Вимк'}
            </Button>
            <Button
              type="button"
              variant={calmMode ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setCalmMode(!calmMode)}
            >
              {calmMode ? '✓ Спокійний рух: Увімк' : '✨ Спокійний рух: Вимк'}
            </Button>
            <Button
              type="button"
              variant={dialogueRevealWithSound ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setDialogueRevealWithSound(!dialogueRevealWithSound)}
            >
              {dialogueRevealWithSound
                ? '✓ Поступова поява діалогів зі звуком'
                : '💬 Показувати репліки одразу'}
            </Button>
          </div>
          <div className="pt-2 border-t border-[var(--border)] space-y-1.5 min-w-0 max-w-full">
            <div className="text-[11px] font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              ⌨️ Екранна клавіатура для чисел і міні-ігор
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              {KEYPAD_MODE_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  variant={keypadMode === opt.value ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setKeypadMode(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="pt-2 border-t border-[var(--border)] space-y-1.5 min-w-0 max-w-full">
            <div className="text-[11px] font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              🎚️ Темп і глибина завдань (для будь-якого класу)
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              {DEPTH_MODE_OPTIONS.map((opt) => (
                <Button
                  key={opt.mode}
                  type="button"
                  variant={depthMode === opt.mode ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setDepthMode(opt.mode)}
                  title={opt.description}
                >
                  {opt.icon} {opt.label}
                </Button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              {DEPTH_MODE_OPTIONS.find((o) => o.mode === depthMode)?.description}
            </p>
          </div>
        </div>

        {/* 6. Тихе налаштування звуку й пробний звук */}
        <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
                🔈 Звуковий супровід
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-snug">
                Під час запуску режиму комфорту звуки автоматично вимикаються. Спробуйте тихий відгук перед увімкненням.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={playStaticAudioPreview}
            >
              🔊 Пробний тихий звук
            </Button>
            <Button
              type="button"
              variant={isAudioMuted ? 'outline' : 'primary'}
              size="sm"
              onClick={handleToggleGlobalAudio}
            >
              {isAudioMuted ? '🔇 Загальний звук: Вимкнено' : '🔔 Загальний звук: Увімкнено'}
            </Button>
            <Button
              type="button"
              variant={typingAudioEnabled ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setTypingAudioEnabled(!typingAudioEnabled)}
            >
              {typingAudioEnabled ? '✓ Озвучення набору: Увімк' : '⌨️ Озвучення набору: Вимк'}
            </Button>
          </div>
        </div>

        {/* 7. Ритм турботи й перемикань */}
        <CareRhythmSettingsSection />

        {/* 8. Кольорова доступність (CVD, Високий контраст, Подвійне кодування, Ірлен) */}
        <VisualAccessibilitySection />

        {/* 8. Поведінка перемикача та швидкі набори (до 10 слотів) */}
        <ComfortPresetsManager />
        <ComfortQuickPresetsBar />

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border)] min-w-0 max-w-full">
          <Button type="button" variant="primary" size="md" onClick={() => setPanelOpen(false)}>
            Готово
          </Button>
        </div>
      </div>
    </Modal>
  );
};
