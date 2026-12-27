import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { CanvasStageShell } from '../../components/canvas/CanvasStageShell';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { LiveThemePalette } from '../../utils/themeColors';
import { stableConfigSignature } from '../shared/errorProgressPolicy';

export type NaturePhenomenaMode = 'aggregate_states' | 'water_cycle' | 'mixture_separation';
export type AggregateStateId = 'solid' | 'liquid' | 'gas';
export type SeparationMethodId = 'filter' | 'magnet' | 'evaporation' | 'decant';

export interface MixtureChallengeItem {
  id: string;
  mixture: string;
  expectedMethod: SeparationMethodId;
  explanation: string;
}

export interface NaturePhenomenaConfig {
  mode?: NaturePhenomenaMode | 'all';
  initialTempC?: number;
  targetState?: AggregateStateId;
  targetTempMinC?: number;
  targetTempMaxC?: number;
  mixtures?: MixtureChallengeItem[];
  instruction?: string;
}

const STATE_LABELS: Record<AggregateStateId, { title: string; glyph: string; behavior: string }> = {
  solid: {
    title: 'Твердий стан (лід)',
    glyph: '■',
    behavior: 'Частинки коливаються у вузлах кристалічної ґратки, форма й об’єм зберігаються.',
  },
  liquid: {
    title: 'Рідкий стан (вода)',
    glyph: '●',
    behavior: 'Частинки щільні, але вільно перекочуються — рідина плинна і набуває форми посудини.',
  },
  gas: {
    title: 'Газоподібний стан (пара)',
    glyph: '▲',
    behavior: 'Молекули розлітаються з великою швидкістю та заповнюють весь доступний простір.',
  },
};

const WATER_CYCLE_STAGES = [
  { id: 'evaporation', label: '1. Випаровування', desc: 'Сонце нагріває водойми — вода перетворюється на легку водяну пару.' },
  { id: 'condensation', label: '2. Конденсація', desc: 'У холодному повітрі вгорі пара охолоджується та утворює хмари.' },
  { id: 'precipitation', label: '3. Опади', desc: 'Важкі краплі або кристалики падають на землю дощем чи снігом.' },
  { id: 'runoff', label: '4. Стік і збирання', desc: 'Вода річками та ґрунтовими потоками повертається у моря й океани.' },
];

const SEPARATION_METHODS: Array<{ id: SeparationMethodId; label: string; glyph: string }> = [
  { id: 'filter', label: 'Фільтрування', glyph: '🧪' },
  { id: 'magnet', label: 'Дія магнітом', glyph: '🧲' },
  { id: 'evaporation', label: 'Випарювання', glyph: '🔥' },
  { id: 'decant', label: 'Відстоювання', glyph: '🥛' },
];

const DEFAULT_MIXTURES: MixtureChallengeItem[] = [
  {
    id: 'mix_sand',
    mixture: 'Річковий пісок + вода (неоднорідна суміш)',
    expectedMethod: 'filter',
    explanation: 'Нерозчинні піщинки затримує фільтр, а чиста вода проходить крізь пори.',
  },
  {
    id: 'mix_iron',
    mixture: 'Залізні ошурки + дерев’яна тирса',
    expectedMethod: 'magnet',
    explanation: 'Залізо притягується до магніту, а тирса залишається на місці.',
  },
  {
    id: 'mix_salt',
    mixture: 'Кухонна сіль + вода (однорідний розчин)',
    expectedMethod: 'evaporation',
    explanation: 'Вода випаровується при нагріванні, а кристали солі залишаються на дні.',
  },
  {
    id: 'mix_oil',
    mixture: 'Соняшникова олія + вода',
    expectedMethod: 'decant',
    explanation: 'Олія легша за воду і не змішується з нею — спливає верхнім шаром.',
  },
];

export const NaturePhenomenaLabEngine: React.FC<EngineProps<NaturePhenomenaConfig>> = ({
  config,
  topicPayload,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  onHintRequest,
  isReadOnly = false,
}) => {
  const configSignature = useMemo(
    () =>
      stableConfigSignature({
        mode: config.mode,
        initialTempC: config.initialTempC,
        targetState: config.targetState,
        targetTempMinC: config.targetTempMinC,
        targetTempMaxC: config.targetTempMaxC,
        mixtures: config.mixtures,
        instruction: config.instruction,
        chapterId: topicPayload?.chapterId,
      }),
    [
      config.mode,
      config.initialTempC,
      config.targetState,
      config.targetTempMinC,
      config.targetTempMaxC,
      config.mixtures,
      config.instruction,
      topicPayload?.chapterId,
    ]
  );

  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<NaturePhenomenaMode>(lockedMode || 'aggregate_states');

  const [tempC, setTempC] = useState<number>(config.initialTempC ?? 20);
  const [animTick, setAnimTick] = useState<number>(0);
  const isVisibleRef = useRef<boolean>(true);

  const [cycleOrder, setCycleOrder] = useState<string[]>([]);
  const [mixtureChoices, setMixtureChoices] = useState<Record<string, SeparationMethodId>>({});

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  const mixtures = useMemo(
    () => (Array.isArray(config.mixtures) && config.mixtures.length > 0 ? config.mixtures : DEFAULT_MIXTURES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );

  const currentState: AggregateStateId = tempC < 0 ? 'solid' : tempC >= 100 ? 'gas' : 'liquid';

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setTempC(config.initialTempC ?? 20);
    setCycleOrder([]);
    setMixtureChoices({});
    setFeedback(null);
    setIsSuccess(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configSignature]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      tempC,
      currentState,
      cycleOrder,
      mixtureChoices,
    });
  }, [activeMode, tempC, currentState, cycleOrder, mixtureChoices, onStateChange]);

  // Lightweight particle tick only while aggregate_states tab is visible
  useEffect(() => {
    if (activeMode !== 'aggregate_states') return;
    if (typeof window === 'undefined') return;
    const id = window.setInterval(() => {
      if (isVisibleRef.current) {
        setAnimTick((t) => (t + 1) % 360);
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [activeMode]);

  const drawParticles = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, palette: LiveThemePalette) => {
      ctx.fillStyle = palette.surface;
      ctx.fillRect(0, 0, w, h);

      // Left beaker chamber
      const boxX = 24;
      const boxY = 24;
      const boxW = w - 160;
      const boxH = h - 48;

      ctx.fillStyle = palette.surfaceAlt;
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 2;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      // Particles (24 molecules)
      const cols = 6;
      const rows = 4;
      const phase = animTick * 0.28;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          let px = boxX + 42 + c * ((boxW - 84) / (cols - 1));
          let py = boxY + 34 + r * ((boxH - 68) / (rows - 1));

          if (currentState === 'solid') {
            px += Math.sin(phase + idx) * 1.8;
            py += Math.cos(phase + idx * 1.3) * 1.8;
          } else if (currentState === 'liquid') {
            px += Math.sin(phase * 1.4 + idx * 0.9) * 12;
            py = boxY + boxH * 0.42 + r * 26 + Math.cos(phase * 1.2 + idx) * 7;
          } else {
            px = boxX + 26 + ((c * 61 + Math.sin(phase * 0.9 + idx) * 90 + idx * 19 + 400) % (boxW - 52));
            py = boxY + 24 + ((r * 47 + Math.cos(phase * 1.1 + idx * 1.7) * 80 + idx * 23 + 300) % (boxH - 48));
          }

          ctx.fillStyle =
            currentState === 'solid'
              ? palette.primaryDark
              : currentState === 'liquid'
              ? palette.accent
              : palette.hlText;
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();

          if (currentState === 'gas') {
            ctx.strokeStyle = palette.accent;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - Math.cos(phase + idx) * 12, py - Math.sin(phase + idx) * 12);
            ctx.stroke();
          }
        }
      }

      // Thermometer bar on right
      const thermX = w - 98;
      const thermY = 28;
      const thermH = h - 56;
      const norm = Math.max(0, Math.min(1, (tempC - -40) / 180));

      ctx.fillStyle = palette.surfaceAlt;
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.fillRect(thermX, thermY, 26, thermH);
      ctx.strokeRect(thermX, thermY, 26, thermH);

      const fillH = Math.max(8, norm * thermH);
      ctx.fillStyle = tempC >= 100 ? palette.errBorder : tempC < 0 ? palette.primaryDark : palette.accent;
      ctx.fillRect(thermX + 3, thermY + thermH - fillH, 20, fillH);

      // 0°C and 100°C markers
      const y0 = thermY + thermH - ((0 - -40) / 180) * thermH;
      const y100 = thermY + thermH - ((100 - -40) / 180) * thermH;
      ctx.strokeStyle = palette.textMuted;
      ctx.lineWidth = 1;
      [
        { y: y0, label: '0°C' },
        { y: y100, label: '100°C' },
      ].forEach(({ y, label }) => {
        ctx.beginPath();
        ctx.moveTo(thermX - 5, y);
        ctx.lineTo(thermX + 31, y);
        ctx.stroke();
        ctx.fillStyle = palette.text;
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, thermX + 34, y + 3);
      });

      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${tempC} °C`, thermX + 13, h - 8);
    },
    [animTick, currentState, tempC]
  );

  const handleReset = () => {
    if (isReadOnly) return;
    setTempC(config.initialTempC ?? 20);
    setCycleOrder([]);
    setMixtureChoices({});
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    if (activeMode === 'aggregate_states') {
      const targetState = config.targetState || 'gas';
      const minT = config.targetTempMinC;
      const maxT = config.targetTempMaxC;
      const okState = currentState === targetState;
      const okRange =
        (minT === undefined || tempC >= minT) && (maxT === undefined || tempC <= maxT);

      if (okState && okRange) {
        setIsSuccess(true);
        setFeedback(`✅ Правильно! При ${tempC} °C вода перебуває у стані «${STATE_LABELS[currentState].title}».`);
        onSubmitAnswer?.({ mode: activeMode, tempC, state: currentState });
      } else {
        setIsSuccess(false);
        const targetTitle = STATE_LABELS[targetState].title;
        const hint = 'Вода замерзає нижче 0 °C (лід) і кипить при 100 °C та вище (пара).';
        setFeedback(`🌡️ Зараз ${tempC} °C (${STATE_LABELS[currentState].title}), а потрібно досягти: ${targetTitle}. ${hint}`);
        onWrongAttempt?.({
          signature: `aggregate_state_target_${targetState}`,
          expected: { targetState, minT, maxT },
          actual: { currentState, tempC },
          misconceptionHint: hint,
        });
      }
      return;
    }

    if (activeMode === 'water_cycle') {
      if (cycleOrder.length < WATER_CYCLE_STAGES.length) {
        setIsSuccess(false);
        setFeedback(`💧 Оберіть усі 4 етапи кругообігу води в правильному порядку (${cycleOrder.length}/4).`);
        onWrongAttempt?.({
          signature: 'water_cycle_incomplete',
          expected: WATER_CYCLE_STAGES.map((s) => s.id),
          actual: cycleOrder,
          misconceptionHint: 'Почніть із нагрівання й випаровування води Сонцем.',
        });
        return;
      }

      const expected = WATER_CYCLE_STAGES.map((s) => s.id);
      const isExact = expected.every((id, i) => cycleOrder[i] === id);
      if (isExact) {
        setIsSuccess(true);
        setFeedback('✅ Ланцюг кругообігу води у природі зібрано безпомилково!');
        onSubmitAnswer?.({ mode: activeMode, cycleOrder });
      } else {
        setIsSuccess(false);
        const hint = 'Правильна послідовність: Випаровування → Конденсація (хмари) → Опади → Стік.';
        setFeedback(`🌧️ Порядок етапів порушено. ${hint}`);
        onWrongAttempt?.({
          signature: 'water_cycle_order_error',
          expected,
          actual: cycleOrder,
          misconceptionHint: hint,
        });
      }
      return;
    }

    // mixture_separation
    const missing = mixtures.filter((m) => !mixtureChoices[m.id]);
    if (missing.length > 0) {
      setIsSuccess(false);
      setFeedback(`🧪 Підберіть спосіб розділення для кожної суміші (залишилося: ${missing.length}).`);
      onWrongAttempt?.({
        signature: 'mixture_incomplete',
        expected: mixtures.length,
        actual: mixtures.length - missing.length,
        misconceptionHint: 'Подумайте, чи розчиняється речовина у воді та чи має вона магнітні властивості.',
      });
      return;
    }

    const wrong = mixtures.filter((m) => mixtureChoices[m.id] !== m.expectedMethod);
    if (wrong.length === 0) {
      setIsSuccess(true);
      setFeedback('✅ Усі способи розділення сумішей обрано точно!');
      onSubmitAnswer?.({ mode: activeMode, mixtureChoices });
    } else {
      setIsSuccess(false);
      const first = wrong[0];
      setFeedback(`🔎 Перевірте суміш «${first.mixture}»: ${first.explanation}`);
      onWrongAttempt?.({
        signature: `mixture_method_${first.id}`,
        expected: first.expectedMethod,
        actual: mixtureChoices[first.id],
        misconceptionHint: first.explanation,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        <span>
          {config.instruction ||
            (activeMode === 'aggregate_states'
              ? `🌡️ Дослідіть рух молекул і доведіть воду до стану: ${STATE_LABELS[config.targetState || 'gas'].title}.`
              : activeMode === 'water_cycle'
              ? '💧 Впорядкуйте 4 етапи великого кругообігу води в природі.'
              : '🧪 Оберіть науковий спосіб розділення для кожної суміші.')}
        </span>
        {onHintRequest && (
          <Button type="button" size="sm" variant="outline" onClick={onHintRequest}>
            💡 Підказка
          </Button>
        )}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'aggregate_states' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('aggregate_states');
              setFeedback(null);
            }}
          >
            ❄️ Агрегатні стани
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'water_cycle' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('water_cycle');
              setFeedback(null);
            }}
          >
            💧 Кругообіг води
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'mixture_separation' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('mixture_separation');
              setFeedback(null);
            }}
          >
            🧪 Розділення сумішей
          </Button>
        </div>
      )}

      {activeMode === 'aggregate_states' && (
        <div className="space-y-3">
          <CanvasStageShell
            logicalWidth={540}
            logicalHeight={215}
            portraitLogicalHeight={280}
            onDraw={drawParticles}
            isIdleSleeping={false}
            onVisibilityChange={(vis) => {
              isVisibleRef.current = vis;
            }}
            mobileHint={`${STATE_LABELS[currentState].glyph} ${STATE_LABELS[currentState].title}`}
            liveDescription={`${STATE_LABELS[currentState].title} при температурі ${tempC} °C.`}
            onReset={handleReset}
            onVerify={handleVerify}
            verifyLabel="✓ Перевірити дослід"
            isReadOnly={isReadOnly}
            footerLeft={<span>{STATE_LABELS[currentState].behavior}</span>}
          />

          {!isReadOnly && (
            <PrecisionRangeControl
              label="Температура середовища"
              value={tempC}
              min={-40}
              max={140}
              step={5}
              unit=" °C"
              disabled={isReadOnly}
              onChange={(val) => {
                setTempC(val);
                setFeedback(null);
                setIsSuccess(false);
              }}
            />
          )}
        </div>
      )}

      {activeMode === 'water_cycle' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((slotIdx) => {
              const stageId = cycleOrder[slotIdx];
              const stage = WATER_CYCLE_STAGES.find((s) => s.id === stageId);
              return (
                <div
                  key={slotIdx}
                  className={`p-2.5 rounded-[var(--radius-sm)] border text-xs ${
                    stage
                      ? 'border-[var(--accent)] bg-[var(--hl-bg)] font-bold text-[var(--primary-dark)]'
                      : 'border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]'
                  }`}
                >
                  <div>Крок {slotIdx + 1}</div>
                  <div className="mt-1">{stage ? stage.label : 'Очікує вибору…'}</div>
                </div>
              );
            })}
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap gap-2">
              {[WATER_CYCLE_STAGES[2], WATER_CYCLE_STAGES[0], WATER_CYCLE_STAGES[3], WATER_CYCLE_STAGES[1]].map((st) => {
                const used = cycleOrder.includes(st.id);
                return (
                  <Button
                    key={st.id}
                    type="button"
                    size="sm"
                    disabled={used}
                    variant={used ? 'outline' : 'primary'}
                    onClick={() => {
                      setCycleOrder((prev) => [...prev, st.id]);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    {st.label}
                  </Button>
                );
              })}
            </div>
          )}

          {!isReadOnly && (
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleReset}>
                ↺ Скинути
              </Button>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити кругообіг
              </Button>
            </div>
          )}
        </div>
      )}

      {activeMode === 'mixture_separation' && (
        <div className="space-y-2.5">
          {mixtures.map((m) => {
            const picked = mixtureChoices[m.id];
            return (
              <div
                key={m.id}
                className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2"
              >
                <div className="text-sm font-bold text-[var(--primary-dark)]">{m.mixture}</div>
                <div className="flex flex-wrap gap-1.5">
                  {SEPARATION_METHODS.map((meth) => (
                    <Button
                      key={meth.id}
                      type="button"
                      size="sm"
                      disabled={isReadOnly}
                      variant={picked === meth.id ? 'accent' : 'outline'}
                      onClick={() => {
                        setMixtureChoices((prev) => ({ ...prev, [m.id]: meth.id }));
                        setFeedback(null);
                        setIsSuccess(false);
                      }}
                    >
                      {meth.glyph} {meth.label}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
          {!isReadOnly && (
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleReset}>
                ↺ Скинути
              </Button>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити розділення
              </Button>
            </div>
          )}
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};
