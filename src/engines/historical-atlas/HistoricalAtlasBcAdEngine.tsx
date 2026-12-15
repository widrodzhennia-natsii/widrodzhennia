import React, { useEffect, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { SvgHatchDefs, useWidgetHatchIds } from '../../components/widgets/SvgHatchDefs';
import { clampAndRoundPrecision, parsePrecisionDraft } from '../../components/ui/precisionRangeUtils';

export interface HistoricalMilestone {
  id: string;
  label: string;
  year: number;
  era: 'BC' | 'AD';
}

export interface HistoricalAtlasConfig {
  mode?: 'atlas' | 'bc_ad' | 'both';
  kmPerUnit?: number;
  targetDistanceKm?: number;
  milestones?: HistoricalMilestone[];
  instruction?: string;
}

interface AtlasCity {
  id: string;
  name: string;
  x: number;
  y: number;
}

const ATLAS_CITIES: AtlasCity[] = [
  { id: 'kyiv', name: 'Київ', x: 185, y: 74 },
  { id: 'lviv', name: 'Львів', x: 66, y: 88 },
  { id: 'khortytsia', name: 'Хортиця', x: 242, y: 138 },
  { id: 'olvia', name: 'Ольвія', x: 186, y: 174 },
];

const DEFAULT_MILESTONES: HistoricalMilestone[] = [
  { id: 'e1', label: 'Заснування Ольвії', year: 550, era: 'BC' },
  { id: 'e2', label: 'Перша писемна згадка про слов’ян (Тацит)', year: 98, era: 'AD' },
  { id: 'e3', label: 'Хрещення Русі-України', year: 988, era: 'AD' },
];

const toSignedYear = (year: number, era: 'BC' | 'AD'): number => (era === 'BC' ? -Math.abs(year) : Math.abs(year));

const computeElapsedYearsNoZero = (
  y1: number,
  e1: 'BC' | 'AD',
  y2: number,
  e2: 'BC' | 'AD'
): number => {
  const a = Math.abs(Math.round(y1));
  const b = Math.abs(Math.round(y2));
  if (e1 === e2) return Math.abs(a - b);
  return Math.max(0, a + b - 1); // Між 1 до н. е. та 1 н. е. — рівно 1 рік!
};

export const HistoricalAtlasBcAdEngine: React.FC<EngineProps<HistoricalAtlasConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const hatchIds = useWidgetHatchIds();
  const mode = config.mode ?? 'both';
  const showAtlas = mode === 'atlas' || mode === 'both';
  const showBcAd = mode === 'bc_ad' || mode === 'both';
  const kmPerGridUnit = config.kmPerUnit ?? 15;

  const sourceMilestones =
    config.milestones && config.milestones.length > 0 ? config.milestones : DEFAULT_MILESTONES;

  const [activeTab, setActiveTab] = useState<'atlas' | 'bc_ad'>(showAtlas ? 'atlas' : 'bc_ad');
  const [layers, setLayers] = useState({ rivers: true, zones: true, borders: true });
  const [pointA, setPointA] = useState<string>('kyiv');
  const [pointB, setPointB] = useState<string>('khortytsia');

  const [yearLeft, setYearLeft] = useState(1);
  const [eraLeft, setEraLeft] = useState<'BC' | 'AD'>('BC');
  const [yearRight, setYearRight] = useState(1);
  const [eraRight, setEraRight] = useState<'BC' | 'AD'>('AD');
  const [ordered, setOrdered] = useState<HistoricalMilestone[]>(() =>
    [...sourceMilestones].sort((a, b) => toSignedYear(b.year, b.era) - toSignedYear(a.year, a.era))
  );

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  useEffect(() => {
    setActiveTab(showAtlas ? 'atlas' : 'bc_ad');
    setOrdered(
      [...sourceMilestones].sort((a, b) => toSignedYear(b.year, b.era) - toSignedYear(a.year, a.era))
    );
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  const cityA = ATLAS_CITIES.find((c) => c.id === pointA) ?? ATLAS_CITIES[0];
  const cityB = ATLAS_CITIES.find((c) => c.id === pointB) ?? ATLAS_CITIES[2];
  const pixelDist = Math.hypot(cityB.x - cityA.x, cityB.y - cityA.y);
  const mapCm = Number((pixelDist / 30).toFixed(1));
  const realKm = Math.round((pixelDist / 10) * kmPerGridUnit);
  const elapsedYears = computeElapsedYearsNoZero(yearLeft, eraLeft, yearRight, eraRight);

  useEffect(() => {
    onStateChange?.({
      pointA,
      pointB,
      realKm,
      elapsedYears,
      orderedIds: ordered.map((o) => o.id),
    });
  }, [pointA, pointB, realKm, elapsedYears, ordered, onStateChange]);

  const moveItem = (idx: number, dir: -1 | 1) => {
    if (isReadOnly) return;
    const next = idx + dir;
    if (next < 0 || next >= ordered.length) return;
    const copy = [...ordered];
    const tmp = copy[idx];
    copy[idx] = copy[next];
    copy[next] = tmp;
    setOrdered(copy);
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    const timelineOk = ordered.every((item, i) => {
      if (i === 0) return true;
      return toSignedYear(item.year, item.era) >= toSignedYear(ordered[i - 1].year, ordered[i - 1].era);
    });
    const atlasOk =
      config.targetDistanceKm === undefined || Math.abs(realKm - config.targetDistanceKm) <= 60;

    if ((!showBcAd || timelineOk) && (!showAtlas || atlasOk)) {
      setIsSuccess(true);
      setFeedback(
        `✅ Правильно! Маршрут ${cityA.name} — ${cityB.name}: ≈ ${realKm} км; хронологія «до н. е. ↔ н. е.» впорядкована вірно.`
      );
      onSubmitAnswer?.({ pointA, pointB, realKm, elapsedYears, orderedIds: ordered.map((o) => o.id) });
    } else {
      setIsSuccess(false);
      const hint = !timelineOk
        ? 'Перевірте порядок подій: роки «до н. е.» йдуть у зворотному рахунку до 1 н. е. (напр., 550 до н. е. раніше за 98 н. е.).'
        : `Оберіть іншу пару точок, щоб відстань була ближчою до ${config.targetDistanceKm} км (зараз ${realKm} км).`;
      setFeedback(!timelineOk ? `⏳ ${hint}` : `🗺️ ${hint}`);
      onWrongAttempt?.({
        signature: !timelineOk ? 'historical_atlas_bc_ad_order' : 'historical_atlas_distance_mismatch',
        expected: !timelineOk ? 'chronological' : config.targetDistanceKm,
        actual: !timelineOk ? ordered.map((o) => `${o.year}${o.era}`) : realKm,
        misconceptionHint: hint,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          '🗺️ Дослідіть шари контурної карти й масштаб, або обчисліть відстань у роках на лінії часу «до н. е. ↔ н. е.» (без нульового року).'}
      </div>

      {mode === 'both' && (
        <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'atlas' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('atlas')}
          >
            🗺️ Контурна карта і масштаб
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'bc_ad' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('bc_ad')}
          >
            ⏳ Лінія часу «до н. е. ↔ н. е.»
          </Button>
        </div>
      )}

      {activeTab === 'atlas' && showAtlas && (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            <Button
              type="button"
              size="sm"
              variant={layers.zones ? 'primary' : 'outline'}
              onClick={() => setLayers((l) => ({ ...l, zones: !l.zones }))}
            >
              🌾 Природні зони
            </Button>
            <Button
              type="button"
              size="sm"
              variant={layers.rivers ? 'primary' : 'outline'}
              onClick={() => setLayers((l) => ({ ...l, rivers: !l.rivers }))}
            >
              〰️ Річки та море
            </Button>
            <Button
              type="button"
              size="sm"
              variant={layers.borders ? 'primary' : 'outline'}
              onClick={() => setLayers((l) => ({ ...l, borders: !l.borders }))}
            >
              ⌖ Межі та шляхи
            </Button>
          </div>

          <SafeCanvasStage
            onNarrowChange={setIsPortraitStage}
            expandTitle="Контурна карта і масштаб"
            mobileHint="Торкніться міста на карті або розгорніть на весь екран"
            liveDescription={`Маршрут ${cityA.name} — ${cityB.name}: ${mapCm} см, приблизно ${realKm} км`}
          >
            <svg
              viewBox={isPortraitStage ? '0 0 340 245' : '0 0 340 205'}
              className="w-full max-w-[480px] mx-auto h-auto bg-[var(--bg)] block"
              role="img"
              aria-label="Контурна карта"
            >
              <SvgHatchDefs ids={hatchIds} />
              <g transform={isPortraitStage ? 'translate(0, 20)' : undefined}>
                {/* Natural Zones */}
                {layers.zones && (
                  <>
                    <path d="M22,42 Q160,26 308,48 L302,112 Q160,104 34,116 Z" fill={`url(#${hatchIds.diagB})`} stroke="var(--border)" />
                    <path d="M34,116 Q160,104 302,112 L286,168 Q180,174 88,164 Z" fill={`url(#${hatchIds.dots})`} stroke="var(--border)" />
                  </>
                )}
                {/* Contour border */}
                {layers.borders && (
                  <path
                    d="M28,58 Q110,32 195,36 T310,62 L292,152 Q210,180 120,170 L40,124 Z"
                    fill="none"
                    stroke="var(--text)"
                    strokeWidth="2"
                    strokeDasharray="6 3"
                  />
                )}
                {/* Black Sea & Dnipro/Dnister */}
                {layers.rivers && (
                  <>
                    <path d="M90,176 Q190,162 292,182 L338,204 L65,204 Z" fill={`url(#${hatchIds.diagA})`} stroke="var(--accent)" strokeWidth="1.5" />
                    <path d="M180,26 Q196,74 226,110 T198,176" fill="none" stroke="var(--accent)" strokeWidth="3" />
                    <path d="M58,86 Q116,120 162,172" fill="none" stroke="var(--accent)" strokeWidth="2" strokeDasharray="3 2" />
                  </>
                )}
                {/* Scale ruler line between selected points */}
                <line x1={cityA.x} y1={cityA.y} x2={cityB.x} y2={cityB.y} stroke="var(--primary-dark)" strokeWidth="2.5" strokeDasharray="5 3" />
                {ATLAS_CITIES.map((city) => {
                  const isSelected = city.id === pointA || city.id === pointB;
                  return (
                    <g
                      key={city.id}
                      onClick={() => {
                        if (isReadOnly) return;
                        if (city.id !== pointA) setPointB(city.id);
                      }}
                      className="cursor-pointer"
                    >
                      <circle cx={city.x} cy={city.y} r="18" fill="transparent" />
                      <circle
                        cx={city.x}
                        cy={city.y}
                        r={isSelected ? 7 : 5}
                        fill={isSelected ? 'var(--ok-border)' : 'var(--surface)'}
                        stroke="var(--text)"
                        strokeWidth="2"
                      />
                      <text x={city.x + 10} y={city.y + 4} fontSize="12" fontWeight="800" fill="var(--text)">
                        {city.name}
                      </text>
                    </g>
                  );
                })}
                {/* Scale Legend */}
                <rect x="10" y="8" width="174" height="24" rx="4" fill="var(--surface)" stroke="var(--border)" />
                <text x="16" y="24" fontSize="12" fontWeight="800" fill="var(--text)">
                  Масштаб: 1 см = {kmPerGridUnit * 3} км
                </text>
              </g>
            </svg>
          </SafeCanvasStage>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span>Старт:</span>
              {ATLAS_CITIES.map((c) => (
                <Button
                  key={c.id}
                  type="button"
                  size="sm"
                  variant={pointA === c.id ? 'primary' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => setPointA(c.id)}
                >
                  {c.name}
                </Button>
              ))}
            </div>
            <div className="font-mono text-[var(--primary-dark)]">
              📏 {cityA.name} ↔ {cityB.name}: {mapCm} см ≈ {realKm} км
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bc_ad' && showBcAd && (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              🧮 Калькулятор проміжку часу (нульового року не існує!)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                <span>Подія 1:</span>
                <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setYearLeft((y) => Math.max(1, y - 50))}>−50</Button>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={isReadOnly}
                  value={yearLeft}
                  onChange={(e) => {
                    const parsed = parsePrecisionDraft(e.target.value, false);
                    if (parsed !== null) setYearLeft(clampAndRoundPrecision(parsed, 1, 5000, 0));
                  }}
                  aria-label="Рік події 1"
                  className="w-16 px-1.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] font-mono font-extrabold text-center text-[var(--primary-dark)] tabular-nums"
                />
                <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setYearLeft((y) => Math.min(5000, y + 50))}>+50</Button>
                <Button
                  type="button"
                  size="sm"
                  variant={eraLeft === 'BC' ? 'primary' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => setEraLeft((e) => (e === 'BC' ? 'AD' : 'BC'))}
                >
                  {eraLeft === 'BC' ? 'до н. е.' : 'н. е.'}
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                <span>Подія 2:</span>
                <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setYearRight((y) => Math.max(1, y - 50))}>−50</Button>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={isReadOnly}
                  value={yearRight}
                  onChange={(e) => {
                    const parsed = parsePrecisionDraft(e.target.value, false);
                    if (parsed !== null) setYearRight(clampAndRoundPrecision(parsed, 1, 5000, 0));
                  }}
                  aria-label="Рік події 2"
                  className="w-16 px-1.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] font-mono font-extrabold text-center text-[var(--primary-dark)] tabular-nums"
                />
                <Button type="button" size="sm" variant="outline" disabled={isReadOnly} onClick={() => setYearRight((y) => Math.min(5000, y + 50))}>+50</Button>
                <Button
                  type="button"
                  size="sm"
                  variant={eraRight === 'AD' ? 'primary' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => setEraRight((e) => (e === 'BC' ? 'AD' : 'BC'))}
                >
                  {eraRight === 'BC' ? 'до н. е.' : 'н. е.'}
                </Button>
              </div>
            </div>
            <div className="text-xs font-mono text-[var(--text)]">
              Минуло між датами: <strong>{elapsedYears}</strong> р.{' '}
              {eraLeft !== eraRight ? `(|${yearLeft}| + ${yearRight} − 1, бо між 1 до н. е. і 1 н. е. — 1 рік)` : `(|${yearLeft} − ${yearRight}|)`}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[var(--text-muted)]">
              Впорядкуйте події від найдавнішої (зверху) до найновішої (знизу):
            </div>
            {ordered.map((ev, idx) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold"
              >
                <span className="min-w-0">
                  <span className="font-mono text-[var(--primary-dark)]">
                    {ev.year} {ev.era === 'BC' ? 'до н. е.' : 'н. е.'}
                  </span>{' '}
                  — {ev.label}
                </span>
                {!isReadOnly && (
                  <div className="flex items-center gap-1">
                    <Button type="button" size="sm" variant="outline" disabled={idx === 0} onClick={() => moveItem(idx, -1)}>↑</Button>
                    <Button type="button" size="sm" variant="outline" disabled={idx === ordered.length - 1} onClick={() => moveItem(idx, 1)}>↓</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" variant="accent" size="md" onClick={handleVerify}>
            ✓ Перевірити карту й хронологію
          </Button>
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
