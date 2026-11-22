import React from 'react';
import { useComfortStore } from '../../core/state/useComfortStore';

interface ComfortToggleControlProps {
  compact?: boolean;
  onOpenSettings?: () => void;
}

export const ComfortToggleControl: React.FC<ComfortToggleControlProps> = ({
  compact = false,
  onOpenSettings,
}) => {
  const {
    comfortPresetActive,
    comfortToggleStyle,
    autoSwitchComfortTheme,
    comfortHintDismissed,
    toggleComfortMode,
    dismissComfortHint,
  } = useComfortStore();

  const showSpecialtyHint =
    comfortPresetActive && !autoSwitchComfortTheme && !comfortHintDismissed;

  return (
    <div className="space-y-1.5 min-w-0 max-w-full">
      {comfortToggleStyle === 'switch' ? (
        <button
          type="button"
          role="switch"
          aria-checked={comfortPresetActive}
          onClick={toggleComfortMode}
          className={`comfort-switch-control ${
            comfortPresetActive ? 'comfort-switch-control--active' : ''
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold leading-tight truncate">
              🌿 Особливий комфорт читання
            </div>
            <div className="text-[10px] opacity-80 leading-tight mt-0.5 truncate">
              {comfortPresetActive
                ? 'Увімкнено · теми змінюються вільно'
                : 'Вимкнено · Andika, інтервали, тиша'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wide">
              {comfortPresetActive ? 'Увімк' : 'Вимк'}
            </span>
            <span className="comfort-switch-track" aria-hidden="true">
              <span className="comfort-switch-thumb" />
            </span>
          </div>
        </button>
      ) : (
        <button
          type="button"
          aria-pressed={comfortPresetActive}
          onClick={toggleComfortMode}
          className={`btn w-full justify-between ${
            comfortPresetActive ? 'btn-accent' : 'btn-outline'
          } ${compact ? 'btn-sm' : ''}`}
        >
          <span className="font-extrabold">🌿 Особливий комфорт читання</span>
          <span className="text-[11px] font-extrabold">
            {comfortPresetActive ? '✓ Увімк (натисніть щоб вимкнути)' : 'Увімкнути'}
          </span>
        </button>
      )}

      {showSpecialtyHint && (
        <div
          className="guidance-box flex flex-wrap items-start justify-between gap-2 text-[11px] leading-snug p-2.5 min-w-0 max-w-full"
          role="status"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-bold">
              Палітри з позначкою ✦ («Комфорт Світла» та «Комфорт Темна») створені спеціально під цей режим.
            </p>
            <p className="text-[10px] opacity-85">
              У налаштуваннях можна увімкнути їх автоактивацію разом із комфортом.
            </p>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  dismissComfortHint();
                  onOpenSettings();
                }}
                className="underline font-extrabold cursor-pointer text-left"
              >
                Відкрити налаштування комфорту →
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={dismissComfortHint}
            aria-label="Приховати підказку"
            className="text-xs font-extrabold px-1.5 py-0.5 cursor-pointer shrink-0 opacity-80 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};
