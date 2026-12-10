import React, { useEffect, useMemo, useRef } from 'react';
import { Button } from '../ui/Button';
import { PrecisionRangeControl } from '../ui/PrecisionRangeControl';
import { STEM_WIDGETS } from './StemWidgets';
import { HUMANITIES_AND_SUBJECT_WIDGETS } from './HumanitiesAndSubjectWidgets';
import { REACTIVE_STAGE2_WIDGETS } from './ReactiveStage2Widgets';
import { STAGE4_WIDGETS } from './Stage4Widgets';
import { STAGE5_WIDGETS } from './Stage5Widgets';
import { WidgetDefinition, parseWidgetArgString } from './widget.types';
import { useWidgetStore } from '../../core/state/useWidgetStore';
import { useLessonScopeStore } from '../../core/vars/useLessonScopeStore';

export const WIDGET_REGISTRY: Record<string, WidgetDefinition> = {
  ...STEM_WIDGETS,
  ...HUMANITIES_AND_SUBJECT_WIDGETS,
  ...REACTIVE_STAGE2_WIDGETS,
  ...STAGE4_WIDGETS,
  ...STAGE5_WIDGETS,
};

export const REGISTERED_WIDGET_TYPES = Object.keys(WIDGET_REGISTRY);

export interface WidgetParamChangeEvent {
  widgetType: string;
  widgetLabel: string;
  paramKey: string;
  paramLabel: string;
  value: number;
  snapshot: Record<string, number>;
}

interface InlineWidgetRendererProps {
  widgetType: string;
  rawArgs: string;
  interactive?: boolean;
  hideSliders?: boolean;
  resetSignal?: string;
  instanceKey?: string;
  renderRichText?: (text: string) => React.ReactNode;
  onWidgetParamChange?: (event: WidgetParamChangeEvent) => void;
}

const INACTIVITY_RESET_MS = 25000;
const EMPTY_OVERRIDES: Record<string, number> = {};

export const InlineWidgetRenderer: React.FC<InlineWidgetRendererProps> = ({
  widgetType,
  rawArgs,
  interactive = false,
  hideSliders = false,
  resetSignal = '',
  instanceKey = 'w',
  renderRichText,
  onWidgetParamChange,
}) => {
  const def = WIDGET_REGISTRY[widgetType];
  const parsedArgs = useMemo(() => parseWidgetArgString(rawArgs), [rawArgs]);
  const sliders = useMemo(
    () => (interactive && def?.getSliders ? def.getSliders(parsedArgs) : []),
    [interactive, def, parsedArgs]
  );

  const storeKey = `${resetSignal || 'static'}::${instanceKey}::${widgetType}::${rawArgs}`;
  const instanceState = useWidgetStore((s) => s.instances[storeKey]);
  const toggleExplore = useWidgetStore((s) => s.toggleExplore);
  const setOverride = useWidgetStore((s) => s.setOverride);
  const resetOverrides = useWidgetStore((s) => s.resetOverrides);

  const scopeVars = useLessonScopeStore((s) => s.variables);
  const setScopeVar = useLessonScopeStore((s) => s.setVar);
  const resetScope = useLessonScopeStore((s) => s.resetScope);

  const isExploreOpen = instanceState?.exploreOpen ?? false;
  const localOverrides = instanceState?.overrides ?? EMPTY_OVERRIDES;

  // Bind optional LessonScope variables (e.g. varW=rectW;varH=rectH;varA=...;varB=...)
  const scopeOverrides = useMemo(() => {
    const mapped: Record<string, number> = {};
    const pairs: Array<[string, string | undefined]> = [
      ['w', parsedArgs.params.varW],
      ['h', parsedArgs.params.varH],
      ['a', parsedArgs.params.varA],
      ['b', parsedArgs.params.varB],
      ['deg', parsedArgs.params.varDeg],
      ['num', parsedArgs.params.varNum],
      ['den', parsedArgs.params.varDen],
    ];
    for (const [targetKey, scopeKey] of pairs) {
      if (scopeKey && scopeVars[scopeKey] !== undefined) {
        const numVal = Number(scopeVars[scopeKey]);
        if (Number.isFinite(numVal)) {
          mapped[targetKey] = numVal;
        }
      }
    }
    return mapped;
  }, [parsedArgs.params, scopeVars]);

  const overrides = useMemo(
    () => ({ ...scopeOverrides, ...localOverrides }),
    [scopeOverrides, localOverrides]
  );

  const inactivityRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetToAuthorDefaults = () => {
    resetOverrides(storeKey);
    if (Object.keys(scopeOverrides).length > 0) {
      resetScope();
    }
    if (inactivityRef.current) {
      clearTimeout(inactivityRef.current);
      inactivityRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (inactivityRef.current) {
        clearTimeout(inactivityRef.current);
        inactivityRef.current = null;
      }
    };
  }, [storeKey]);

  if (!def) {
    const fallbackLabel =
      parsedArgs.params.title ||
      parsedArgs.params.text ||
      parsedArgs.params.body ||
      parsedArgs.params.label ||
      parsedArgs.positional[0];
    if (fallbackLabel) {
      return <span className="font-semibold text-[var(--text)]">{fallbackLabel}</span>;
    }
    return <span className="text-[var(--text-muted)]">…</span>;
  }

  const updateOverride = (key: string, nextVal: number) => {
    // Sync bound LessonScope var if widget declares varW/varH/etc.
    const scopeKeyMap: Record<string, string | undefined> = {
      w: parsedArgs.params.varW,
      h: parsedArgs.params.varH,
      a: parsedArgs.params.varA,
      b: parsedArgs.params.varB,
      deg: parsedArgs.params.varDeg,
      num: parsedArgs.params.varNum,
      den: parsedArgs.params.varDen,
    };
    const boundScopeKey = scopeKeyMap[key];
    if (boundScopeKey) {
      setScopeVar(boundScopeKey, nextVal);
    } else {
      setOverride(storeKey, key, nextVal, (updated) => {
        if (widgetType === 'fraction') {
          const den = updated.den ?? sliders.find((s) => s.key === 'den')?.defaultValue ?? 4;
          const num = updated.num ?? sliders.find((s) => s.key === 'num')?.defaultValue ?? 1;
          if (num > den) return { ...updated, num: den };
        }
        if (widgetType === 'split') {
          const total = updated.total ?? sliders.find((s) => s.key === 'total')?.defaultValue ?? 15;
          const left = updated.left ?? sliders.find((s) => s.key === 'left')?.defaultValue ?? 10;
          if (left >= total) return { ...updated, left: Math.max(1, total - 1) };
        }
        return updated;
      });

      if (inactivityRef.current) clearTimeout(inactivityRef.current);
      inactivityRef.current = setTimeout(() => {
        resetOverrides(storeKey);
      }, INACTIVITY_RESET_MS);
    }

    if (onWidgetParamChange) {
      const latestLocal = useWidgetStore.getState().instances[storeKey]?.overrides ?? localOverrides;
      const baseDefaults: Record<string, number> = {};
      if (def.getSliders) {
        for (const sl of def.getSliders(parsedArgs)) {
          baseDefaults[sl.key] = sl.defaultValue;
        }
      }
      const snapshot: Record<string, number> = {
        ...baseDefaults,
        ...scopeOverrides,
        ...latestLocal,
        [key]: nextVal,
      };
      const sliderMatch = def.getSliders?.(parsedArgs).find((s) => s.key === key);
      const paramLabel =
        sliderMatch?.label ||
        WIDGET_ARIA_PARAM_LABELS[key] ||
        (key === 'horizon' ? 'Горизонт' : key === 'vanishing' ? 'Точка сходу F' : key);
      onWidgetParamChange({
        widgetType,
        widgetLabel: def.label,
        paramKey: key,
        paramLabel,
        value: nextVal,
        snapshot,
      });
    }
  };

  const hasOverrides = Object.keys(localOverrides).length > 0 || Object.keys(scopeOverrides).length > 0;
  const liveSummaryText = def.getLiveSummary ? def.getLiveSummary(parsedArgs, overrides) : null;
  const explicitAriaSummary = def.getAriaSummary
    ? def.getAriaSummary(parsedArgs, overrides)
    : null;
  const WIDGET_ARIA_PARAM_LABELS: Record<string, string> = {
    title: 'Назва',
    label: 'Позначка',
    beforeLabel: 'До',
    beforeTitle: 'До',
    afterLabel: 'Після',
    afterTitle: 'Після',
    beforeText: 'Стан до',
    afterText: 'Стан після',
    thesis: 'Теза',
    root: 'Основа',
    branches: 'Гілки',
    evidence: 'Аргументи',
    counter: 'Контраргумент',
    conclusion: 'Висновок',
    steps: 'Кроки',
    parts: 'Складники',
    bpm: 'Темп',
    a: 'Значення A',
    b: 'Значення B',
    w: 'Ширина',
    h: 'Висота',
    r: 'Радіус',
    deg: 'Кут',
    num: 'Чисельник',
    den: 'Знаменник',
  };
  const IGNORED_ARIA_PARAMS = new Set([
    'kind',
    'theme',
    'varW',
    'varH',
    'varA',
    'varB',
    'varDeg',
    'varNum',
    'varDen',
  ]);
  const fallbackArgDesc =
    parsedArgs.positional.length > 0
      ? parsedArgs.positional.join(', ')
      : Object.entries(parsedArgs.params)
          .filter(([k]) => !IGNORED_ARIA_PARAMS.has(k))
          .slice(0, 4)
          .map(([k, v]) => {
            const lbl = WIDGET_ARIA_PARAM_LABELS[k];
            return lbl ? `${lbl}: ${v}` : String(v);
          })
          .join(', ');
  const ariaSummaryText =
    explicitAriaSummary ||
    liveSummaryText ||
    (fallbackArgDesc ? `${def.label}: ${fallbackArgDesc}` : def.label);

  const isDirectTouchActive =
    interactive &&
    (hideSliders ||
      isExploreOpen ||
      def.type === 'binary_bits' ||
      def.type === 'perspective_guide' ||
      def.type === 'angle' ||
      def.type === 'scale_gauge');

  const inlineTouchCue =
    isDirectTouchActive && def.type === 'perspective_guide'
      ? '· ✋ тягніть точку F'
      : isDirectTouchActive && def.type === 'angle'
      ? '· ✋ тягніть промінь'
      : isDirectTouchActive && def.type === 'scale_gauge'
      ? '· ✋ тягніть рівень'
      : isDirectTouchActive && (def.type === 'fraction' || def.type === 'binary_bits')
      ? '· 👆 торкайтесь'
      : '';

  return (
    <div className="widget-frame my-1.5">
      <span className="sr-only-summary">{ariaSummaryText}</span>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--border)] min-w-0">
        <span className="text-[11px] font-extrabold text-[var(--text-muted)] uppercase tracking-wide min-w-0 break-words">
          {def.label}
          {inlineTouchCue && (
            <span className="normal-case font-semibold text-[var(--primary-dark)] ml-1">
              {inlineTouchCue}
            </span>
          )}
        </span>

        {interactive && !hideSliders && sliders.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-full min-w-0">
            {isExploreOpen && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!hasOverrides}
                onClick={resetToAuthorDefaults}
                title="Повернути початкові значення прикладу"
              >
                ↺ Скинути до прикладу
              </Button>
            )}
            <Button
              type="button"
              variant={isExploreOpen ? 'accent' : 'outline'}
              size="sm"
              onClick={() => toggleExplore(storeKey)}
            >
              {isExploreOpen ? '▲ Згорнути' : '🎛️ Змінити'}
            </Button>
          </div>
        )}
      </div>

      <div className="pt-1.5 flex flex-col items-center w-full min-w-0 overflow-hidden">
        {def.render(parsedArgs, overrides, {
          interactive: isDirectTouchActive,
          onToggleOverride: updateOverride,
          renderRichText,
        })}
      </div>

      {interactive && !hideSliders && isExploreOpen && sliders.length > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-[var(--border)] space-y-2 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sliders.map((sl) => {
              const currentVal = overrides[sl.key] !== undefined ? overrides[sl.key] : sl.defaultValue;
              const maxBound =
                widgetType === 'fraction' && sl.key === 'num'
                  ? overrides.den ?? sliders.find((s) => s.key === 'den')?.defaultValue ?? sl.max
                  : widgetType === 'split' && sl.key === 'left'
                  ? Math.max(1, (overrides.total ?? sliders.find((s) => s.key === 'total')?.defaultValue ?? sl.max) - 1)
                  : sl.max;

              return (
                <PrecisionRangeControl
                  key={sl.key}
                  label={sl.label}
                  value={Math.min(maxBound, currentVal)}
                  min={sl.min}
                  max={maxBound}
                  step={sl.step}
                  fineStep={sl.step >= 1 ? 1 : sl.step}
                  allowDecimals={sl.step < 1 || !Number.isInteger(currentVal)}
                  unit={sl.unit}
                  onChange={(nextVal) => updateOverride(sl.key, nextVal)}
                  compact
                />
              );
            })}
          </div>

          {liveSummaryText && (
            <div className="status-panel status-panel--neutral text-xs font-bold min-h-[2.75rem] flex items-center tabular-nums">
              <span>💡 {liveSummaryText}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
