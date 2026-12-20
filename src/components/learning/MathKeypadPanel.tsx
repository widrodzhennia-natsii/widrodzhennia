import React from 'react';
import {
  FORMULA_VAR_BUTTONS,
  KeypadButtonSpec,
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
  hasEnterAction = false,
}) => {
  const keyBaseCls =
    'flex items-center justify-center rounded-[var(--radius-sm)] border font-extrabold transition-colors cursor-pointer select-none active:scale-[0.97] min-h-[40px] sm:min-h-[36px]';

  const digitCls = `${keyBaseCls} bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] text-base font-mono`;
  const opCls = `${keyBaseCls} bg-[var(--surface-alt)] text-[var(--primary-dark)] border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] text-sm font-mono`;
  const actionCls = `${keyBaseCls} bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)] text-xs px-2`;

  const tabButtonCls = (isActive: boolean) =>
    `px-2 py-1 text-[11px] font-extrabold rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
      isActive
        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
    }`;

  return (
    <div
      role="group"
      aria-label="Вбудована клавіатура цифр і математичних символів"
      onMouseDown={keepFocus}
      onPointerDown={keepFocus}
      className="p-2 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-xs space-y-1.5 max-w-full"
    >
      {/* Compact top control bar: Tabs | Cursor / Clear | System KB | Close */}
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-0.5">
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

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Курсор ліворуч"
            aria-label="Перемістити курсор ліворуч"
            onClick={() => onMoveCursor(-1)}
            className="px-2 py-1 min-w-[30px] text-xs font-extrabold rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
          >
            ←
          </button>
          <button
            type="button"
            title="Курсор праворуч"
            aria-label="Перемістити курсор праворуч"
            onClick={() => onMoveCursor(1)}
            className="px-2 py-1 min-w-[30px] text-xs font-extrabold rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
          >
            →
          </button>
          <button
            type="button"
            title="Очистити поле"
            aria-label="Очистити поле відповіді"
            onClick={onClear}
            className="px-2 py-1 text-[11px] font-extrabold rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)] cursor-pointer"
          >
            C
          </button>
          <button
            type="button"
            title="Перемкнути на клавіатуру пристрою (для літер і слів)"
            aria-label="Увімкнути клавіатуру пристрою"
            onClick={onSwitchToSystemKeyboard}
            className="px-2 py-1 text-[11px] font-extrabold rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
          >
            Aa
          </button>
          <button
            type="button"
            title="Сховати клавіатуру"
            aria-label="Сховати вбудовану клавіатуру"
            onClick={onClose}
            className="px-2 py-1 text-xs font-extrabold rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)] cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Main compact keys */}
      {activeTab === 'num' ? (
        <div className="grid grid-cols-6 gap-1">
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
                  className={`${keyBaseCls} bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)] text-sm font-extrabold hover:opacity-90`}
                >
                  ✓
                </button>
              )}
            </React.Fragment>
          ))}
        </div>
      ) : (
        <div className="space-y-1">
          <div className="grid grid-cols-6 gap-1">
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
          <div className="grid grid-cols-3 gap-1">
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
              className={`${keyBaseCls} bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)] text-xs font-extrabold hover:opacity-90`}
            >
              ✓ {hasEnterAction ? 'Готово' : 'Сховати'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
