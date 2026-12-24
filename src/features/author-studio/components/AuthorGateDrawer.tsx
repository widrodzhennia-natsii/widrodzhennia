import React from 'react';
import { Button } from '../../../components/ui/Button';
import {
  AUTHOR_SESSION_TTL_OPTIONS,
  DEFAULT_AUTHOR_SESSION_TTL_HOURS,
} from '../../../core/state/authorSessionPersistence';

interface AuthorGateDrawerProps {
  gateMode: 'math' | 'pin';
  sessionTtlHours?: number;
  draftPin: string;
  onDraftPinChange: (val: string) => void;
  onSetGateConfig: (mode: 'math' | 'pin', pin?: string, sessionTtlHours?: number) => void;
  onResetStudentProgress: () => void;
  onClose: () => void;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const AuthorGateDrawer: React.FC<AuthorGateDrawerProps> = ({
  gateMode,
  sessionTtlHours = DEFAULT_AUTHOR_SESSION_TTL_HOURS,
  draftPin,
  onDraftPinChange,
  onSetGateConfig,
  onResetStudentProgress,
  onClose,
  onNotify,
}) => {
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[var(--primary-dark)]">
          🔐 Налаштування захисного бар&apos;єра та профілю
        </h3>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Згорнути
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2">
          <span className="font-bold block">Спосіб перевірки входу до Майстерні уроків:</span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={gateMode === 'math' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                onSetGateConfig('math', draftPin);
                onNotify('Активовано математичний бар’єр.', 'success');
              }}
            >
              🧮 Задача дорослого рівня
            </Button>
            <Button
              type="button"
              variant={gateMode === 'pin' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                if (/^\d{4}$/.test(draftPin)) {
                  onSetGateConfig('pin', draftPin);
                  onNotify('Активовано захист за 4-значним PIN.', 'success');
                } else {
                  onNotify('PIN має складатися рівно з 4 цифр.', 'warning');
                }
              }}
            >
              🔑 4-значний PIN
            </Button>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <label className="font-semibold">PIN-код (4 цифри):</label>
            <input
              type="text"
              maxLength={4}
              value={draftPin}
              onChange={(e) => onDraftPinChange(e.target.value.replace(/\D+/g, '').slice(0, 4))}
              className="input-field w-24 text-center font-mono tabular-nums py-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (/^\d{4}$/.test(draftPin)) {
                  onSetGateConfig(gateMode, draftPin);
                  onNotify('PIN-код оновлено.', 'success');
                } else {
                  onNotify('Введіть 4 цифри для PIN.', 'warning');
                }
              }}
            >
              Зберегти PIN
            </Button>
          </div>
          <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
            <span className="font-semibold block">
              Не питати капчу після оновлення сторінки протягом:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {AUTHOR_SESSION_TTL_OPTIONS.map((hours) => (
                <Button
                  key={hours}
                  type="button"
                  variant={sessionTtlHours === hours ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => {
                    onSetGateConfig(gateMode, draftPin, hours);
                    onNotify(`Сесію Майстерні подовжено на ${hours} год.`, 'success');
                  }}
                >
                  {hours} год
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3 bg-[var(--err-bg)] border border-[var(--err-border)] rounded-[var(--radius-sm)] space-y-2 text-[var(--err-text)]">
          <span className="font-bold block">Захищені операції скидання:</span>
          <p className="text-[11px] leading-relaxed">
            Очищення прогресу учня доступне лише тут (із подвійним підтвердженням), щоб дитина випадково не видалила свої досягнення.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onResetStudentProgress}>
            🗑️ Скинути прогрес учня
          </Button>
        </div>
      </div>
    </div>
  );
};
