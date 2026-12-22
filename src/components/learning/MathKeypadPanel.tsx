import React from 'react';
import {
  FORMULA_VAR_BUTTONS,
  KeypadButtonSpec,
  MixedFractionStep,
  NUM_KEYPAD_ROWS,
  SYMBOL_KEYPAD_BUTTONS,
} from './mathKeypadLogic';

export type KeypadTab = 'num' | 'sym' | 'vars';

interface MathKeypadPanelProps {
  activeTab: KeypadTab;
  onChangeTab: (tab: KeypadTab) => void;
  onInsert: (spec: KeypadButtonSpec) => void;
  onBackspace: () => void;
  onClear: () => void;
  onMoveCursor: (delta: -1 | 1) => void;
  onSubmitOrDone: () => void;
  onSwitchToSystemKeyboard: () => void;
  onClose: () => void;
  onMixedFractionAction?: () => void;
  mixedStep?: MixedFractionStep | null;
  hasEnterAction?: boolean;
}

const keepFocus = (e: React.MouseEvent | React.PointerEvent) => {
  e.preventDefault();
};

export const MathKeypadPanel: React.FC<MathKeypadPanelProps> = ({
  activeTab,
  onChangeTab,
  onInsert,
  onBackspace,
  onClear,
  onMoveCursor,
  onSubmitOrDone,
  onSwitchToSystemKeyboard,
  onClose,
  onMixedFractionAction,
  mixedStep = null,
  hasEnterAction = false,
}) => {
  const keyBaseCls =
    'flex items-center justify-center rounded-[var(--radius-sm)] border font-bold transition-colors cursor-pointer select-none touch-manipulation active:scale-[0.97] min-h-[48px] sm:min-h-[52px]';

  const digitCls = `${keyBaseCls} bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] text-base sm:text-lg font-mono`;
  const opCls = `${keyBaseCls} bg-[var(--surface-alt)] text-[var(--primary-dark)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] text-base sm:text-lg font-mono`;
  const actionCls = `${keyBaseCls} bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] text-sm sm:text-base px-2`;

  const topCtrlCls =
    'flex items-center justify-center px-2.5 min-h-[40px] min-w-[44px] text-xs font-extrabold rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer touch-manipulation select-none';

  const tabButtonCls = (isActive: boolean) =>
    `flex items-center justify-center px-3 min-h-[40px] min-w-[48px] text-xs font-extrabold rounded-[var(--radius-sm)] cursor-pointer transition-colors touch-manipulation select-none ${
      isActive
        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
    }`;

  const mixedBtnLabel =
    mixedStep === 'whole'
      ? 'ціле →'
      : mixedStep === 'num'
      ? 'чис/зн →'
      : mixedStep === 'den'
      ? '✓ готово'
      : '□ □/□';

  return (
    <div
      role="group"
      aria-label="Вбудована клавіатура цифр і математичних символів"
      onMouseDown={keepFocus}
      onPointerDown={keepFocus}
      className="w-full p-2 sm:p-2.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-xs space-y-2 max-w-full"
    >
      {/* Top control bar: Tabs | Cursor / Clear | System KB | Close (>=40×44px touch targets) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => onChangeTab('num')}
            aria-pressed={activeTab === 'num'}
            className={tabButtonCls(activeTab === 'num')}
          >
            123
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('sym')}
            aria-pressed={activeTab === 'sym'}
            className={tabButtonCls(activeTab === 'sym')}
          >
            √x π
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('vars')}
            aria-pressed={activeTab === 'vars'}
            title="Змінні та літери для складання формул"
            className={tabButtonCls(activeTab === 'vars')}
          >
            a b x
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            title="Курсор ліворуч"
            aria-label="Перемістити курсор ліворуч"
            onClick={() => onMoveCursor(-1)}
            className={topCtrlCls}
          >
            ←
          </button>
          <button
            type="button"
            title="Курсор праворуч"
            aria-label="Перемістити курсор праворуч"
            onClick={() => onMoveCursor(1)}
            className={topCtrlCls}
          >
            →
          </button>
          <button
            type="button"
            title="Очистити поле"
            aria-label="Очистити поле відповіді"
            onClick={onClear}
            className={`${topCtrlCls} text-[var(--text-muted)] hover:text-[var(--text)]`}
          >
            C
          </button>
          <button
            type="button"
            title="Перемкнути на клавіатуру пристрою (для літер і слів)"
            aria-label="Увімкнути клавіатуру пристрою"
            onClick={onSwitchToSystemKeyboard}
            className={topCtrlCls}
          >
            Aa
          </button>
          <button
            type="button"
            title="Сховати клавіатуру"
            aria-label="Сховати вбудовану клавіатуру"
            onClick={onClose}
            className={`${topCtrlCls} text-[var(--text-muted)] hover:text-[var(--text)]`}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Main enlarged touch keys */}
      {activeTab === 'num' ? (
        <div className="space-y-1.5">
          <div className="grid grid-cols-6 gap-1.5">
            {NUM_KEYPAD_ROWS.map((row, rIdx) => (
              <React.Fragment key={rIdx}>
                {row.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    title={btn.title}
                    onClick={() => onInsert(btn)}
                    className={btn.kind === 'digit' ? digitCls : opCls}
                  >
                    {btn.label}
                  </button>
                ))}
                {rIdx === 0 && (
                  <button
                    type="button"
                    title="Стерти символ"
                    aria-label="Стерти символ"
                    onClick={onBackspace}
                    className={actionCls}
                  >
                    ⌫
                  </button>
                )}
                {rIdx === 1 && (
                  <button
                    type="button"
                    title="Відкрити дужку"
                    onClick={() => onInsert({ label: '(', insert: '(', title: 'Дужка (' })}
                    className={opCls}
                  >
                    (
                  </button>
                )}
                {rIdx === 2 && (
                  <button
                    type="button"
                    title="Закрити дужку"
                    onClick={() => onInsert({ label: ')', insert: ')', title: 'Дужка )' })}
                    className={opCls}
                  >
                    )
                  </button>
                )}
                {rIdx === 3 && (
                  <button
                    type="button"
                    title={hasEnterAction ? 'Перевірити відповідь' : 'Готово'}
                    aria-label={hasEnterAction ? 'Перевірити відповідь' : 'Готово'}
                    onClick={onSubmitOrDone}
                    className={`${keyBaseCls} bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)] text-base sm:text-lg font-bold hover:opacity-90`}
                  >
                    ✓
                  </button>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Dedicated ergonomic fraction & spacebar strip on main 123 tab */}
          <div className="grid grid-cols-6 gap-1.5">
            <button
              type="button"
              title="Послідовний конструктор мішаного числа: ціле → чисельник → знаменник (без пошуку пробілу)"
              aria-pressed={mixedStep !== null}
              onClick={() => {
                if (onMixedFractionAction) {
                  onMixedFractionAction();
                } else {
                  onInsert({ label: '□ □/□', insert: ' ', title: 'Мішане число' });
                }
              }}
              className={`${keyBaseCls} col-span-3 px-2 text-sm sm:text-base whitespace-nowrap ${
                mixedStep !== null
                  ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--primary-dark)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--primary-dark)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)]'
              }`}
            >
              {mixedBtnLabel}
            </button>
            <button
              type="button"
              title="Пробіл (для мішаного дробу 2 3/4 чи остачі)"
              aria-label="Пробіл"
              onClick={() => onInsert({ label: '␣', insert: ' ', title: 'Пробіл' })}
              className={`${keyBaseCls} col-span-3 px-2 text-sm sm:text-base bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)]`}
            >
              ␣ Пробіл
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="grid grid-cols-6 gap-1.5">
            {(activeTab === 'sym' ? SYMBOL_KEYPAD_BUTTONS : FORMULA_VAR_BUTTONS).map((btn) => (
              <button
                key={`${activeTab}_${btn.label}`}
                type="button"
                title={btn.title}
                onClick={() => onInsert(btn)}
                className={btn.kind === 'digit' ? digitCls : opCls}
              >
                {btn.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeTab('num')}
              className={actionCls}
            >
              ← 123
            </button>
            <button
              type="button"
              title="Стерти символ"
              aria-label="Стерти символ"
              onClick={onBackspace}
              className={actionCls}
            >
              ⌫ Стерти
            </button>
            <button
              type="button"
              title={hasEnterAction ? 'Перевірити відповідь' : 'Готово'}
              onClick={onSubmitOrDone}
              className={`${keyBaseCls} bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)] text-sm sm:text-base font-bold hover:opacity-90`}
            >
              ✓ {hasEnterAction ? 'Готово' : 'Сховати'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

