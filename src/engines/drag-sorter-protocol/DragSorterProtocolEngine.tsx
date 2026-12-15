import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { useTapOrDrag } from '../../hooks/useTapOrDrag';

export interface SorterBasketConfig {
  id: string;
  label: string;
  symbol?: string;
}

export interface SorterItemConfig {
  id: string;
  text: string;
  targetBasketId?: string;
}

export interface ProtocolStepConfig {
  id: string;
  text: string;
  hint?: string;
}

export interface DragSorterProtocolConfig {
  mode?: 'baskets' | 'protocol';
  title?: string;
  instruction?: string;
  baskets?: SorterBasketConfig[];
  items?: SorterItemConfig[];
  steps?: ProtocolStepConfig[];
}

const DEFAULT_SYMBOLS = ['●', '◆', '▲', '■', '✦'];
const BORDER_STYLES: Array<'solid' | 'dashed' | 'dotted'> = ['solid', 'dashed', 'dotted'];

function deterministicShuffle<T extends { id: string }>(arr: T[], seedStr: string): T[] {
  if (arr.length <= 1) return [...arr];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextRand = () => {
    hash = (hash + 0x6d2b79f5) | 0;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Never start already solved in protocol mode
  const isAlreadySolved = copy.every((item, idx) => item.id === arr[idx].id);
  if (isAlreadySolved && copy.length >= 2) {
    [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
  }
  return copy;
}

export const DragSorterProtocolEngine: React.FC<EngineProps<DragSorterProtocolConfig>> = ({
  config,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const hasBaskets = Array.isArray(config.baskets) && config.baskets.length > 0;
  const resolvedMode: 'baskets' | 'protocol' =
    config.mode || (hasBaskets ? 'baskets' : 'protocol');

  const baskets: SorterBasketConfig[] = useMemo(() => {
    if (Array.isArray(config.baskets) && config.baskets.length > 0) {
      return config.baskets;
    }
    return [
      { id: 'safe', label: 'Безпечно', symbol: '●' },
      { id: 'risk', label: 'Загроза', symbol: '▲' },
    ];
  }, [config.baskets]);

  const basketItems: SorterItemConfig[] = useMemo(() => {
    const raw =
      Array.isArray(config.items) && config.items.length > 0
        ? config.items
        : [
            { id: 'i1', text: 'Офіційний домен школи (.edu.ua)', targetBasketId: baskets[0]?.id || 'safe' },
            { id: 'i2', text: 'Лист «Виграш 10 000 ₴ — введіть пароль картки»', targetBasketId: baskets[1]?.id || baskets[0]?.id || 'risk' },
          ];
    return deterministicShuffle(raw, `${config.title || ''}:${raw.map((x) => x.id).join(',')}`);
  }, [config.items, config.title, baskets]);

  const targetProtocolSteps: ProtocolStepConfig[] = useMemo(() => {
    if (Array.isArray(config.steps) && config.steps.length > 0) {
      return config.steps;
    }
    if (Array.isArray(config.items) && config.items.length > 0) {
      return config.items.map((it) => ({ id: it.id, text: it.text }));
    }
    return [
      { id: 's1', text: 'Не переходьте за підозрілим посиланням' },
      { id: 's2', text: 'Збережіть скріншот повідомлення' },
      { id: 's3', text: 'Повідомте дорослих або вчителя' },
    ];
  }, [config.steps, config.items]);

  // State for Baskets Mode: maps itemId -> basketId | null
  const [assignments, setAssignments] = useState<Record<string, string | null>>({});
  const [mismatchedIds, setMismatchedIds] = useState<string[]>([]);

  // State for Protocol Mode: ordered step IDs
  const [orderedSteps, setOrderedSteps] = useState<ProtocolStepConfig[]>(() =>
    deterministicShuffle(targetProtocolSteps, targetProtocolSteps.map((s) => s.id).join('|'))
  );
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [protocolDraggedId, setProtocolDraggedId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccessState, setIsSuccessState] = useState(false);

  const moveItemToBasket = useCallback(
    (itemId: string, basketId: string | null) => {
      if (isReadOnly) return;
      setAssignments((prev) => ({ ...prev, [itemId]: basketId }));
      setMismatchedIds((prev) => prev.filter((id) => id !== itemId));
      setFeedback(null);
      setIsSuccessState(false);
    },
    [isReadOnly]
  );

  const {
    selectedId: selectedItemId,
    clearSelection: clearBasketSelection,
    getDraggableProps: getBasketItemProps,
    getDropZoneProps: getBasketZoneProps,
  } = useTapOrDrag({
    disabled: isReadOnly,
    onPlaceItem: moveItemToBasket,
  });

  useEffect(() => {
    const emptyMap: Record<string, string | null> = {};
    basketItems.forEach((it) => {
      emptyMap[it.id] = null;
    });
    setAssignments(emptyMap);
    clearBasketSelection();
    setMismatchedIds([]);
    setOrderedSteps(
      deterministicShuffle(targetProtocolSteps, targetProtocolSteps.map((s) => s.id).join('|'))
    );
    setSelectedStepId(null);
    setProtocolDraggedId(null);
    setFeedback(null);
    setIsSuccessState(false);
  }, [resolvedMode, basketItems, targetProtocolSteps, clearBasketSelection]);

  const moveProtocolStep = (index: number, direction: -1 | 1) => {
    if (isReadOnly) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= orderedSteps.length) return;
    setOrderedSteps((prev) => {
      const next = [...prev];
      [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
      return next;
    });
    setMismatchedIds([]);
    setFeedback(null);
    setIsSuccessState(false);
  };

  const handleProtocolDropOrSwap = (targetIdx: number, sourceStepId?: string | null) => {
    if (isReadOnly) return;
    const srcId = sourceStepId ?? protocolDraggedId ?? selectedStepId;
    if (!srcId) return;
    const srcIdx = orderedSteps.findIndex((s) => s.id === srcId);
    if (srcIdx === -1 || srcIdx === targetIdx) {
      setSelectedStepId(null);
      setProtocolDraggedId(null);
      return;
    }
    setOrderedSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(srcIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setSelectedStepId(null);
    setProtocolDraggedId(null);
    setMismatchedIds([]);
    setFeedback(null);
    setIsSuccessState(false);
  };

  const handleReset = () => {
    if (isReadOnly) return;
    if (resolvedMode === 'baskets') {
      const emptyMap: Record<string, string | null> = {};
      basketItems.forEach((it) => {
        emptyMap[it.id] = null;
      });
      setAssignments(emptyMap);
      clearBasketSelection();
    } else {
      setOrderedSteps(
        deterministicShuffle(targetProtocolSteps, targetProtocolSteps.map((s) => s.id).join('|'))
      );
      setSelectedStepId(null);
      setProtocolDraggedId(null);
    }
    setMismatchedIds([]);
    setFeedback(null);
    setIsSuccessState(false);
  };

  const handleVerify = () => {
    if (resolvedMode === 'baskets') {
      const unassigned = basketItems.filter((it) => !assignments[it.id]);
      if (unassigned.length > 0) {
        setIsSuccessState(false);
        const hint = `Спочатку розподіліть усі картки по категоріях (залишилось: ${unassigned.length}).`;
        setFeedback(`💡 ${hint}`);
        onWrongAttempt?.({
          signature: 'sorter_baskets_incomplete',
          expected: basketItems.length,
          actual: basketItems.length - unassigned.length,
          misconceptionHint: hint,
        });
        return;
      }

      const wrong = basketItems.filter((it) => assignments[it.id] !== it.targetBasketId);
      if (wrong.length === 0) {
        setMismatchedIds([]);
        setIsSuccessState(true);
        setFeedback(`🎯 Бездоганно! Усі ${basketItems.length} карток розподілено правильно.`);
        onSubmitAnswer?.(assignments);
      } else {
        setMismatchedIds(wrong.map((w) => w.id));
        setIsSuccessState(false);
        const correctCount = basketItems.length - wrong.length;
        const hint = `Правильно визначено ${correctCount} з ${basketItems.length} карток. Перегляньте картки, позначені знаком ⚠.`;
        setFeedback(`⚠️ ${hint}`);
        onWrongAttempt?.({
          signature: 'sorter_baskets_mismatch',
          expected: wrong.map((w) => ({ id: w.id, basket: w.targetBasketId })),
          actual: wrong.map((w) => ({ id: w.id, basket: assignments[w.id] })),
          misconceptionHint: hint,
        });
      }
      return;
    }

    // Protocol ordering verification
    const wrongStepIds: string[] = [];
    orderedSteps.forEach((st, idx) => {
      if (targetProtocolSteps[idx]?.id !== st.id) {
        wrongStepIds.push(st.id);
      }
    });

    if (wrongStepIds.length === 0) {
      setMismatchedIds([]);
      setIsSuccessState(true);
      setFeedback(`🎯 Протокол зібрано у правильній послідовності (${orderedSteps.length} кроків)!`);
      onSubmitAnswer?.(orderedSteps.map((s) => s.id));
    } else {
      setMismatchedIds(wrongStepIds);
      setIsSuccessState(false);
      const rightCount = orderedSteps.length - wrongStepIds.length;
      const hint = `На правильному місці зараз ${rightCount} з ${orderedSteps.length} кроків. Використовуйте ↑ / ↓ або перетягування, щоб виправити порядок.`;
      setFeedback(`⚠️ ${hint}`);
      onWrongAttempt?.({
        signature: 'sorter_protocol_order_error',
        expected: targetProtocolSteps.map((s) => s.id),
        actual: orderedSteps.map((s) => s.id),
        misconceptionHint: hint,
      });
    }
  };

  const unassignedItems = basketItems.filter((it) => !assignments[it.id]);

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3 min-w-0 overflow-hidden">
      <div className="text-center space-y-1">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          {config.title || (resolvedMode === 'baskets' ? '🗂️ Сортувальник категорій' : '📋 Конструктор алгоритму безпеки')}
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction ||
            (resolvedMode === 'baskets'
              ? 'Перетягніть картку, натисніть «Клік ➔ Клік» або скористайтеся клавіатурою (Enter/Space).'
              : 'Вибудуйте кроки кнопками ↑ / ↓, клавішами стрілок або перетягуванням.')}
        </p>
      </div>

      {resolvedMode === 'baskets' ? (
        <div className="space-y-4">
          {/* Item Pool */}
          <div
            className="p-3 bg-[var(--bg)] border border-dashed border-[var(--border-hover)] rounded-[var(--radius-sm)] space-y-2 min-h-[76px]"
            {...getBasketZoneProps(null)}
          >
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
              <span>Нерозподілені картки ({unassignedItems.length})</span>
              {selectedItemId && (
                <span className="text-[var(--primary-dark)]">
                  ● Картку обрано — оберіть кошик нижче (Esc для скасування)
                </span>
              )}
            </div>

            {unassignedItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] italic py-1">
                Усі картки розміщено по кошиках. Натисніть «Перевірити розподіл».
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                {unassignedItems.map((item) => {
                  const isSelected = selectedItemId === item.id;
                  const dragProps = getBasketItemProps(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      {...dragProps}
                      className={`px-3 py-1.5 rounded-[var(--radius-sm)] border-2 text-xs font-bold text-left transition-all cursor-pointer min-w-0 max-w-full ${
                        isSelected
                          ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)] shadow-sm'
                          : 'bg-[var(--surface)] border-[var(--border-hover)] text-[var(--text)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {isSelected && <span className="mr-1" aria-hidden="true">●</span>}
                      {item.text}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Target Baskets */}
          <div className={`grid grid-cols-1 ${baskets.length >= 2 ? 'sm:grid-cols-2' : ''} ${baskets.length >= 3 ? 'lg:grid-cols-3' : ''} gap-3`}>
            {baskets.map((basket, bIdx) => {
              const itemsHere = basketItems.filter((it) => assignments[it.id] === basket.id);
              const sym = basket.symbol || DEFAULT_SYMBOLS[bIdx % DEFAULT_SYMBOLS.length];
              const borderStyle = BORDER_STYLES[bIdx % BORDER_STYLES.length];
              const isDropTargetActive = Boolean(selectedItemId);
              const zoneProps = getBasketZoneProps(basket.id);

              return (
                <div
                  key={basket.id}
                  {...zoneProps}
                  role={isDropTargetActive ? 'button' : 'region'}
                  aria-label={`Кошик ${basket.label} (${itemsHere.length} карток)`}
                  className={`p-3 rounded-[var(--radius-sm)] border-2 space-y-2.5 min-h-[120px] flex flex-col justify-between transition-colors ${
                    isDropTargetActive ? 'cursor-pointer hover:bg-[var(--hl-bg)]' : ''
                  }`}
                  style={{
                    borderStyle,
                    borderColor: isDropTargetActive ? 'var(--accent)' : 'var(--border-hover)',
                    backgroundColor: 'var(--surface-alt)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border)]">
                    <span className="text-xs font-extrabold text-[var(--primary-dark)] flex items-center gap-1.5 min-w-0">
                      <span aria-hidden="true">{sym}</span>
                      <span className="break-words">{basket.label}</span>
                    </span>
                    <span className="font-mono text-[11px] font-extrabold text-[var(--text-muted)] tabular-nums shrink-0">
                      {itemsHere.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5 flex-1">
                    {itemsHere.length === 0 ? (
                      <div className="text-[11px] text-[var(--text-muted)] italic m-auto text-center py-2">
                        {isDropTargetActive ? 'Торкніться або натисніть Enter, щоб покласти' : 'Порожній кошик'}
                      </div>
                    ) : (
                      itemsHere.map((item) => {
                        const hasWarn = mismatchedIds.includes(item.id);
                        const isItemSelected = selectedItemId === item.id;
                        const itemProps = getBasketItemProps(item.id);
                        return (
                          <div
                            key={item.id}
                            {...itemProps}
                            className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                              hasWarn
                                ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]'
                                : isItemSelected
                                ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                            }`}
                          >
                            <span className="min-w-0 break-words">
                              {hasWarn && <span className="mr-1 font-extrabold">⚠</span>}
                              {item.text}
                            </span>
                            {!isReadOnly && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveItemToBasket(item.id, null);
                                }}
                                aria-label={`Повернути картку «${item.text}» у список`}
                                title="Повернути у список"
                                className="text-[var(--text-muted)] hover:text-[var(--err-text)] font-extrabold px-1 cursor-pointer shrink-0"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Ordered Protocol Mode */
        <div className="space-y-2">
          {orderedSteps.map((step, idx) => {
            const isSelected = selectedStepId === step.id;
            const hasWarn = mismatchedIds.includes(step.id);

            return (
              <div
                key={step.id}
                tabIndex={isReadOnly ? -1 : 0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`Крок ${idx + 1}: ${step.text}`}
                draggable={!isReadOnly}
                onDragStart={(e) => {
                  setProtocolDraggedId(step.id);
                  e.dataTransfer.setData('text/plain', step.id);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const srcId = e.dataTransfer.getData('text/plain') || protocolDraggedId;
                  handleProtocolDropOrSwap(idx, srcId);
                }}
                onClick={() => {
                  if (isReadOnly) return;
                  if (selectedStepId && selectedStepId !== step.id) {
                    handleProtocolDropOrSwap(idx, selectedStepId);
                  } else {
                    setSelectedStepId((prev) => (prev === step.id ? null : step.id));
                  }
                }}
                onKeyDown={(e) => {
                  if (isReadOnly) return;
                  if (e.key === 'ArrowUp' && idx > 0) {
                    e.preventDefault();
                    moveProtocolStep(idx, -1);
                  } else if (e.key === 'ArrowDown' && idx < orderedSteps.length - 1) {
                    e.preventDefault();
                    moveProtocolStep(idx, 1);
                  } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (selectedStepId && selectedStepId !== step.id) {
                      handleProtocolDropOrSwap(idx, selectedStepId);
                    } else {
                      setSelectedStepId((prev) => (prev === step.id ? null : step.id));
                    }
                  } else if (e.key === 'Escape' && selectedStepId) {
                    e.preventDefault();
                    setSelectedStepId(null);
                  }
                }}
                className={`p-3 rounded-[var(--radius-sm)] border-2 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 transition-colors min-w-0 ${
                  hasWarn
                    ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]'
                    : isSelected
                    ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                } ${!isReadOnly ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-start gap-2.5 flex-prose-safe">
                  <span className="w-6 h-6 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-hover)] text-[var(--primary-dark)] font-mono text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs sm:text-sm font-bold leading-snug break-words">
                      {hasWarn && <span className="mr-1 font-extrabold">⚠</span>}
                      {step.text}
                    </div>
                    {step.hint && (
                      <div className="text-[11px] text-[var(--text-muted)]">{step.hint}</div>
                    )}
                  </div>
                </div>

                {!isReadOnly && (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => moveProtocolStep(idx, -1)}
                      aria-label={`Перемістити «${step.text}» вище`}
                    >
                      ↑
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={idx === orderedSteps.length - 1}
                      onClick={() => moveProtocolStep(idx, 1)}
                      aria-label={`Перемістити «${step.text}» нижче`}
                    >
                      ↓
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccessState ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            ↺ Скинути
          </Button>
          <Button type="button" variant="primary" onClick={handleVerify} className="flex-1 min-w-[min(200px,100%)]">
            {resolvedMode === 'baskets' ? 'Перевірити розподіл' : 'Перевірити порядок кроків'}
          </Button>
        </div>
      )}
    </div>
  );
};
