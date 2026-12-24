import React from 'react';
import { Button } from '../ui/Button';
import { ViewportPopover } from '../ui/ViewportPopover';
import { ComfortToggleControl } from '../comfort/ComfortToggleControl';
import { ComfortQuickPresetsBar } from '../comfort/ComfortQuickPresetsBar';
import { THEME_OPTIONS, useThemeStore } from '../../core/state/useThemeStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { BaseFontScale, useSettingsStore } from '../../core/state/useSettingsStore';
import { useLayoutPrefsStore } from '../../core/state/useLayoutPrefsStore';
import { useAuthorGateStore } from '../../core/state/useAuthorGateStore';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useMusicStudioStore } from '../../features/music-studio/useMusicStudioStore';
import { useNotebookStore } from '../../features/notebook/useNotebookStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { getQuickToolsForSurface } from './quickToolsRegistry';
import { launchQuickTool } from './QuickToolsStrip';

interface HeaderSettingsMenuProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  isMuted: boolean;
  isAmbientPlaying: boolean;
  onToggleMute: () => void;
  onToggleAmbient: () => void;
}

export const HeaderSettingsMenu: React.FC<HeaderSettingsMenuProps> = ({
  isOpen,
  onClose,
  triggerRef,
  isMuted,
  isAmbientPlaying,
  onToggleMute,
  onToggleAmbient,
}) => {
  const { themeMode } = useThemeStore();
  const {
    comfortPresetActive,
    highContrast,
    cvdMode,
    setTheme,
    setPanelOpen,
    toggleHighContrast,
    setCvdMode,
  } = useComfortStore();
  const {
    typingSpeedMs,
    volume,
    captchaDurationSec,
    captchaErrorThreshold,
    captchaMaxCycles,
    baseFontScale,
    typingAudioEnabled,
    setTypingSpeedMs,
    setVolume,
    setCaptchaDurationSec,
    setCaptchaErrorThreshold,
    setCaptchaMaxCycles,
    setBaseFontScale,
    setTypingAudioEnabled,
  } = useSettingsStore();
  const { prolongedAnimations, toggleProlongedAnimations } = useLayoutPrefsStore();
  const { requestAuthorAccess } = useAuthorGateStore();
  const {
    openAuthorStudio,
    openDiary,
    openAudiobook,
    openSimulatorLab,
    openCoop,
    openCartridges,
    openKeepsakesHall,
  } = useSessionStore(
    useShallow((s) => ({
      openAuthorStudio: s.openAuthorStudio,
      openDiary: s.openDiary,
      openAudiobook: s.openAudiobook,
      openSimulatorLab: s.openSimulatorLab,
      openCoop: s.openCoop,
      openCartridges: s.openCartridges,
      openKeepsakesHall: s.openKeepsakesHall,
    }))
  );
  const { setStudioModalOpen } = useMusicStudioStore();
  const openNotebookTab = useNotebookStore((s) => s.openWithTab);
  const setMicroFeedSettingsOpen = useMicroFeedStore((s) => s.setSettingsOpen);
  const requestOpenMicroFeed = useMicroFeedStore((s) => s.requestOpenFeed);

  const settingsQuickTools = getQuickToolsForSurface('settings').filter(
    (t) => !t.requiresAuthorGate
  );
  const toolLaunchCtx = {
    surface: 'settings' as const,
    openSimulatorLab,
    openDiary,
    openAudiobook,
    openCoop,
    openCartridges,
    openKeepsakesHall,
    openMusicStudio: () => setStudioModalOpen(true),
    openAuthorStudio: () =>
      requestAuthorAccess(() => {
        openAuthorStudio();
      }),
  };

  return (
    <ViewportPopover
      isOpen={isOpen}
      onClose={onClose}
      triggerRef={triggerRef}
      preferredWidth={360}
      preferredMaxHeight={580}
      align="end"
      className="settings-popover"
      ariaLabel="Панель налаштувань"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)] min-w-0">
        <span className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide truncate">
          ⚙️ Налаштування
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          aria-label="Закрити налаштування"
        >
          ✕
        </Button>
      </div>

      {/* 0. Mobile Quick Tools (mirrors desktop top bar actions moved off <640px header) */}
      <div className="settings-section sm:hidden space-y-2">
        <div className="settings-section-title">Швидкі інструменти</div>
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="flex-1 min-h-[44px]"
            onClick={() => {
              onClose();
              requestOpenMicroFeed();
            }}
          >
            ⚡ Мікрострічка
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 min-h-[44px]"
            onClick={() => {
              onClose();
              openNotebookTab('current');
            }}
          >
            📓 Записник
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full min-h-[44px]"
            onClick={() => {
              onClose();
              setStudioModalOpen(true);
            }}
          >
            🎼 Музична майстерня
          </Button>
          <div className="w-full flex justify-center pt-0.5">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* 1. Theme Palettes (12 global themes + Special Reading Comfort & Visual Accessibility) */}
      <div className="settings-section">
        <div className="settings-section-title">Палітра оформлення і особливий комфорт</div>
        <div className="space-y-2">
          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)] mb-1">
              Світлі, комфорт та контраст
            </div>
            <div className="theme-choice-grid">
              {THEME_OPTIONS.filter((t) => t.group === 'light').map((opt) => {
                const isSelected = themeMode === opt.id;
                const isComfortSpec = Boolean(opt.isComfortSpecialty);
                const isContrastSpec = Boolean(opt.isHighContrastSpecialty);
                const isSpec = isComfortSpec || isContrastSpec;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={`theme-choice-btn ${isSelected ? 'theme-choice-btn--active' : ''} ${
                      isSpec && !isSelected ? 'border-dashed border-[var(--hl-border)]' : ''
                    } ${
                      ((isComfortSpec && comfortPresetActive) || (isContrastSpec && highContrast)) &&
                      !isSelected
                        ? 'border-[var(--accent)]'
                        : ''
                    }`}
                  >
                    <span className="truncate">
                      {opt.label}
                      {isComfortSpec ? ' ✦' : isContrastSpec ? ' ◈' : ''}
                    </span>
                    {isSelected && <span>✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)] mb-1">
              Темні, контраст та монохром (0% кольору)
            </div>
            <div className="theme-choice-grid">
              {THEME_OPTIONS.filter((t) => t.group !== 'light').map((opt) => {
                const isSelected = themeMode === opt.id;
                const isComfortSpec = Boolean(opt.isComfortSpecialty);
                const isContrastSpec = Boolean(opt.isHighContrastSpecialty);
                const isSpec = isComfortSpec || isContrastSpec;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={`theme-choice-btn ${isSelected ? 'theme-choice-btn--active' : ''} ${
                      isSpec && !isSelected ? 'border-dashed border-[var(--hl-border)]' : ''
                    } ${
                      ((isComfortSpec && comfortPresetActive) || (isContrastSpec && highContrast)) &&
                      !isSelected
                        ? 'border-[var(--accent)]'
                        : ''
                    }`}
                  >
                    <span className="truncate">
                      {opt.label}
                      {isComfortSpec ? ' ✦' : isContrastSpec ? ' ◈' : ''}
                    </span>
                    {isSelected && <span>✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 min-w-0 max-w-full">
            <ComfortToggleControl
              compact
              onOpenSettings={() => {
                onClose();
                setPanelOpen(true);
              }}
            />

            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <Button
                type="button"
                variant={highContrast ? 'accent' : 'outline'}
                size="sm"
                className="flex-1"
                onClick={toggleHighContrast}
              >
                ◈ Контраст{highContrast ? ' ✓' : ''}
              </Button>
              <Button
                type="button"
                variant={cvdMode !== 'none' ? 'accent' : 'outline'}
                size="sm"
                className="flex-1"
                onClick={() =>
                  setCvdMode(cvdMode === 'deuteranopia-protanopia' ? 'none' : 'deuteranopia-protanopia')
                }
              >
                🔷 Okabe–Ito{cvdMode !== 'none' ? ' ✓' : ''}
              </Button>
            </div>

            <ComfortQuickPresetsBar
              onOpenManager={() => {
                onClose();
                setPanelOpen(true);
              }}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                onClose();
                setPanelOpen(true);
              }}
            >
              ⚙️ Налаштувати особливий комфорт
            </Button>
          </div>
        </div>
      </div>

      {/* 2. Audio & Volume */}
      <div className="settings-section space-y-2.5">
        <div className="settings-section-title">Звук та музика</div>
        <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
          <Button
            type="button"
            variant={isAmbientPlaying ? 'primary' : 'outline'}
            size="sm"
            onClick={onToggleAmbient}
          >
            {isAmbientPlaying ? '🎵 Музика: Увімк' : '🔇 Музика: Вимк'}
          </Button>
          <Button
            type="button"
            variant={isMuted ? 'outline' : 'primary'}
            size="sm"
            onClick={onToggleMute}
          >
            {isMuted ? '🔕 Ефекти: Вимк' : '🔔 Ефекти: Увімк'}
          </Button>
        </div>

        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span>Гучність аудіо</span>
            <span className="tabular-nums font-mono">{Math.round(volume * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="settings-range"
            aria-label="Гучність аудіо"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => {
            onClose();
            setStudioModalOpen(true);
          }}
        >
          🎼 Відкрити Вільну музичну майстерню
        </Button>

        <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer pt-1">
          <span>⌨️ Тихий звук набору з клавіатури</span>
          <input
            type="checkbox"
            checked={typingAudioEnabled}
            onChange={(e) => setTypingAudioEnabled(e.target.checked)}
            className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
          />
        </label>
      </div>

      {/* 3. Dialogue Typing Speed & Base Typography Scale */}
      <div className="settings-section space-y-2.5">
        <div className="settings-section-title">Читання, шрифт і діалоги</div>
        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span>Базовий розмір тексту</span>
            <span className="tabular-nums font-mono">{Math.round(baseFontScale * 100)}%</span>
          </div>
          <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
            {([0.95, 1, 1.1, 1.2] as BaseFontScale[]).map((sc) => (
              <Button
                key={sc}
                type="button"
                size="sm"
                variant={baseFontScale === sc ? 'accent' : 'outline'}
                className="flex-1"
                onClick={() => setBaseFontScale(sc)}
              >
                {Math.round(sc * 100)}%
              </Button>
            ))}
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span>Темп друку тексту</span>
            <span className="tabular-nums font-mono">{typingSpeedMs} мс</span>
          </div>
          <input
            type="range"
            min="20"
            max="80"
            step="5"
            value={typingSpeedMs}
            onChange={(e) => setTypingSpeedMs(Number(e.target.value))}
            className="settings-range"
            aria-label="Темп друку тексту"
          />
          <div className="flex justify-between text-xs font-semibold text-[var(--text-muted)]">
            <span>Швидше</span>
            <span>Спокійніше</span>
          </div>
        </div>
      </div>

      {/* 4. Cognitive Captcha & Hints Tuning */}
      <div className="settings-section space-y-2.5">
        <div className="settings-section-title">Когнітивна пауза та підказки</div>

        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span>Таймер роздумів</span>
            <span className="tabular-nums font-mono">{captchaDurationSec} с</span>
          </div>
          <input
            type="range"
            min="5"
            max="45"
            step="5"
            value={captchaDurationSec}
            onChange={(e) => setCaptchaDurationSec(Number(e.target.value))}
            className="settings-range"
            aria-label="Тривалість когнітивної паузи"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span>Поріг повторних помилок</span>
            <span className="tabular-nums font-mono">{captchaErrorThreshold}</span>
          </div>
          <input
            type="range"
            min="1"
            max="5"
            step="1"
            value={captchaErrorThreshold}
            onChange={(e) => setCaptchaErrorThreshold(Number(e.target.value))}
            className="settings-range"
            aria-label="Поріг повторних помилок"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span>Циклів до альтернатив</span>
            <span className="tabular-nums font-mono">{captchaMaxCycles}</span>
          </div>
          <input
            type="range"
            min="1"
            max="5"
            step="1"
            value={captchaMaxCycles}
            onChange={(e) => setCaptchaMaxCycles(Number(e.target.value))}
            className="settings-range"
            aria-label="Кількість циклів до альтернативних пропозицій"
          />
        </div>
      </div>

      {/* 4.5 Animation & Energy Saving Preferences */}
      <div className="settings-section space-y-2">
        <div className="settings-section-title">Енергія та анімації полотна</div>
        <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
          <span>Подовжені сповільнені анімації</span>
          <input
            type="checkbox"
            checked={prolongedAnimations}
            onChange={toggleProlongedAnimations}
            className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
          />
        </label>
        <p className="text-[10px] text-[var(--text-muted)] leading-snug">
          Неактивні сцени автоматично переходять у сон (0% CPU).
        </p>
      </div>

      {/* 4.7 Unified Quick Study Tools from quickToolsRegistry */}
      <div className="settings-section space-y-2">
        <div className="settings-section-title">Навчальні інструменти учня</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0 max-w-full">
          {settingsQuickTools.map((tool) => (
            <Button
              key={tool.id}
              type="button"
              variant="outline"
              size="sm"
              title={tool.description}
              className="justify-start min-h-[40px] sm:min-h-0"
              onClick={() => {
                onClose();
                launchQuickTool(tool, toolLaunchCtx);
              }}
            >
              <span aria-hidden="true">{tool.icon}</span>
              <span className="truncate">{tool.shortLabel}</span>
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-start min-h-[40px] sm:min-h-0"
            onClick={() => {
              onClose();
              openNotebookTab('current');
            }}
          >
            <span aria-hidden="true">📓</span>
            <span className="truncate">Записничок</span>
          </Button>
        </div>
      </div>

      {/* 4.8 Micro-Feed Settings & Custom Slides (accessible before opening feed) */}
      <div className="settings-section space-y-2">
        <div className="settings-section-title">⚡ Мікрострічка (5–60 сек)</div>
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              onClose();
              setMicroFeedSettingsOpen(true, 'settings');
            }}
          >
            ⚙️ Налаштувати показ
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              onClose();
              setMicroFeedSettingsOpen(true, 'custom_slides');
            }}
          >
            🎨 Власні слайди
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            onClick={() => {
              onClose();
              requestOpenMicroFeed();
            }}
          >
            ▶ Запустити мікрострічку
          </Button>
        </div>
      </div>

      {/* 5. Protected Author Studio Access */}
      <div className="settings-section pt-2 border-t border-[var(--border)]">
        <Button
          type="button"
          variant="accent"
          size="sm"
          className="w-full"
          onClick={() => {
            onClose();
            requestAuthorAccess(() => {
              openAuthorStudio();
            });
          }}
        >
          🔐 Майстерня уроків (для вчителів)
        </Button>
      </div>
    </ViewportPopover>
  );
};
