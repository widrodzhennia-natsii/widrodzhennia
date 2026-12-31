import React, { useEffect, useRef, useState } from 'react';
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

type ComfortPanelTab = 'appearance' | 'focus' | 'accessibility';

const COMFORT_TABS: Array<{ id: ComfortPanelTab; label: string }> = [
  { id: 'appearance', label: '🎨 Вигляд і читання' },
  { id: 'focus', label: '📑 Подача і фокус' },
  { id: 'accessibility', label: '🎧 Звук, ритм і доступність' },
];

const FONT_SCALES: Array<{ value: FontScale; label: string }> = [
  { value: 0.95, label: '95%' },
  { value: 1, label: '1×' },
  { value: 1.15, label: '1.15×' },
  { value: 1.3, label: '1.3×' },
  { value: 1.5, label: '1.5×' },
];

const DENSITY_OPTIONS: Array<{ value: DensityPreference; label: string }> = [
  { value: 'auto', label: 'Авто' },
  { value: 'slides', label: 'Слайди' },
  { value: 'cascade', label: 'Каскад' },
  { value: 'document', label: 'Конспект' },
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

  const [activeTab, setActiveTab] = useState<ComfortPanelTab>('appearance');
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(soundEngine.getIsMuted());
  const tabListRef = useRef<HTMLDivElement | null>(null);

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

  const handleTabKeyDown = (idx: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % COMFORT_TABS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + COMFORT_TABS.length) % COMFORT_TABS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = COMFORT_TABS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextTab = COMFORT_TABS[nextIdx].id;
    setActiveTab(nextTab);
    tabListRef.current?.querySelector<HTMLButtonElement>(`#comfort-tab-${nextTab}`)?.focus();
  };

  return (
    <Modal
      isOpen={isPanelOpen}
      onClose={() => setPanelOpen(false)}
      title="🌿 Особливий комфорт читання та оформлення"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4 min-w-0 max-w-full">
        {/* Global Comfort Switch Header */}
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

        {/* 3 Thematic Tabs */}
        <div
          ref={tabListRef}
          role="tablist"
          aria-label="Розділи налаштувань комфорту"
          className="flex flex-wrap gap-1.5 pb-2 border-b border-[var(--border)] min-w-0 max-w-full"
        >
          {COMFORT_TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                id={`comfort-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`comfort-tabpanel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                variant={isSelected ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(idx, e)}
                className="flex-1 min-w-[140px] justify-center"
              >
                {tab.label}
              </Button>
            );
          })}
        </div>

        {/* TAB 1: Appearance & Reading */}
        {activeTab === 'appearance' && (
          <div
            id="comfort-tabpanel-appearance"
            role="tabpanel"
            aria-labelledby="comfort-tab-appearance"
            className="space-y-3 min-w-0 max-w-full"
          >
            <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
                <span className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
                  🎨 Палітра кольорів (12 WCAG-тем)
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  ✦ для комфорту · ◈ для високого контрасту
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
                    Базовий (Noto Sans)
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

            <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
                  🔍 Масштаб тексту
                </span>
                <span className="text-xs font-mono font-bold tabular-nums text-[var(--text-muted)]">
                  {Math.round(fontScale * 100)}%
                </span>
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
          </div>
        )}

        {/* TAB 2: Delivery & Focus */}
        {activeTab === 'focus' && (
          <div
            id="comfort-tabpanel-focus"
            role="tabpanel"
            aria-labelledby="comfort-tab-focus"
            className="space-y-3 min-w-0 max-w-full"
          >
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
          </div>
        )}

        {/* TAB 3: Audio, Rhythm & Accessibility */}
        {activeTab === 'accessibility' && (
          <div
            id="comfort-tabpanel-accessibility"
            role="tabpanel"
            aria-labelledby="comfort-tab-accessibility"
            className="space-y-3 min-w-0 max-w-full"
          >
            <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
                  🔈 Звуковий супровід
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-snug">
                  Під час запуску режиму комфорту звуки автоматично вимикаються. Спробуйте тихий відгук перед увімкненням.
                </p>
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

            <CareRhythmSettingsSection />
            <VisualAccessibilitySection />
            <ComfortPresetsManager />
            <ComfortQuickPresetsBar />
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border)] min-w-0 max-w-full">
          <Button type="button" variant="primary" size="md" onClick={() => setPanelOpen(false)}>
            Готово
          </Button>
        </div>
      </div>
    </Modal>
  );
};
