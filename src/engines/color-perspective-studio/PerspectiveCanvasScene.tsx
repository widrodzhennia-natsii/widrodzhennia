import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SvgHatchDefs, useWidgetHatchIds } from '../../components/widgets/SvgHatchDefs';
import { useSurfacePointerDrag } from '../../hooks/useSurfacePointerDrag';

interface PerspectiveSceneViewProps {
  horizonPct: number;
  vanishingPct: number;
  showGuidelines: boolean;
  isDisabled: boolean;
  onChangeHorizon: (val: number) => void;
  onChangeVanishing: (val: number) => void;
  onToggleGuidelines: () => void;
  onVerify: () => void;
}

const SVG_W = 480;
const SVG_H = 240;

export const PerspectiveSceneView: React.FC<PerspectiveSceneViewProps> = ({
  horizonPct,
  vanishingPct,
  showGuidelines,
  isDisabled,
  onChangeHorizon,
  onChangeVanishing,
  onToggleGuidelines,
  onVerify,
}) => {
  const hatchIds = useWidgetHatchIds();
  const [isPortraitStage, setIsPortraitStage] = useState(false);
  const svgH = isPortraitStage ? 320 : SVG_H;

  const { surfaceRef, bindPointerDrag } = useSurfacePointerDrag<SVGSVGElement>({
    viewWidth: SVG_W,
    viewHeight: svgH,
    disabled: isDisabled,
    onPoint: ({ pctX, pctY }) => {
      onChangeVanishing(Math.round(Math.max(15, Math.min(85, pctX * 100))));
      onChangeHorizon(Math.round(Math.max(20, Math.min(80, pctY * 100))));
    },
  });

  const horizonY = (horizonPct / 100) * svgH;
  const vpX = (vanishingPct / 100) * SVG_W;

  return (
    <div className="space-y-2.5">
      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        expandTitle="Лінійна перспектива"
        mobileHint="Перетягуйте точку сходу F або горизонт"
        liveDescription={`Лінія горизонту на ${horizonPct}%, точка сходу F на ${vanishingPct}% ширини сцени`}
      >
        <svg
          ref={surfaceRef}
          viewBox={`0 0 ${SVG_W} ${svgH}`}
          className={`w-full h-auto block select-none bg-[var(--bg)] ${
            isDisabled ? '' : 'cursor-crosshair touch-none'
          }`}
          role="img"
          aria-label="Сцена лінійної перспективи"
          {...bindPointerDrag}
        >
          <SvgHatchDefs ids={hatchIds} />
          <rect x="0" y="0" width={SVG_W} height={horizonY} fill="var(--surface)" />
          <rect x="0" y={horizonY} width={SVG_W} height={svgH - horizonY} fill={`url(#${hatchIds.diagA})`} opacity="0.35" />

          <polygon
            points={`${vpX},${horizonY} ${Math.max(40, vpX - 150)},${svgH} ${Math.min(SVG_W - 40, vpX + 150)},${svgH}`}
            fill="var(--surface-alt)"
            stroke="var(--border-hover)"
            strokeWidth="2"
          />
          <line x1={vpX} y1={horizonY} x2={vpX} y2={svgH} stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="6 5" />

          {[0.28, 0.52, 0.78].map((t, idx) => {
            const leftBaseX = vpX + (Math.max(40, vpX - 150) - vpX) * t;
            const rightBaseX = vpX + (Math.min(SVG_W - 40, vpX + 150) - vpX) * t;
            const baseY = horizonY + (svgH - horizonY) * t;
            const poleH = 62 * t;
            return (
              <g key={idx}>
                <line x1={leftBaseX} y1={baseY} x2={leftBaseX} y2={baseY - poleH} stroke="var(--primary-dark)" strokeWidth={1.5 + t * 1.5} />
                <circle cx={leftBaseX} cy={baseY - poleH} r={4 + t * 7} fill={`url(#${hatchIds.diagB})`} stroke="var(--primary-dark)" strokeWidth="1.5" />
                <line x1={rightBaseX} y1={baseY} x2={rightBaseX} y2={baseY - poleH} stroke="var(--primary-dark)" strokeWidth={1.5 + t * 1.5} />
                <circle cx={rightBaseX} cy={baseY - poleH} r={4 + t * 7} fill={`url(#${hatchIds.diagB})`} stroke="var(--primary-dark)" strokeWidth="1.5" />
              </g>
            );
          })}

          {showGuidelines && (
            <g stroke="var(--hl-border)" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.85">
              <line x1="0" y1="15" x2={vpX} y2={horizonY} />
              <line x1={SVG_W} y1="15" x2={vpX} y2={horizonY} />
              <line x1="0" y1={svgH - 12} x2={vpX} y2={horizonY} />
              <line x1={SVG_W} y1={svgH - 12} x2={vpX} y2={horizonY} />
            </g>
          )}

          <line x1="0" y1={horizonY} x2={SVG_W} y2={horizonY} stroke="var(--accent)" strokeWidth="2" strokeDasharray="7 4" />
          <rect x="8" y={Math.max(6, horizonY - 24)} width="128" height="20" rx="4" fill="var(--surface)" stroke="var(--border)" />
          <text x="14" y={Math.max(20, horizonY - 10)} fontSize="12" fontWeight="800" fill="var(--primary-dark)">Лінія горизонту</text>
          <circle cx={vpX} cy={horizonY} r="22" fill="transparent" />
          <circle cx={vpX} cy={horizonY} r="8" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2.5" />
          <text x={vpX} y={horizonY - 14} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--primary-dark)" className="svg-hatch-label">Точка сходу F</text>
        </svg>
      </SafeCanvasStage>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <PrecisionRangeControl
          label="Висота лінії горизонту"
          value={horizonPct}
          min={20}
          max={80}
          step={1}
          fineStep={1}
          allowDecimals={false}
          unit="%"
          disabled={isDisabled}
          onChange={onChangeHorizon}
          compact
        />
        <PrecisionRangeControl
          label="Положення точки сходу F"
          value={vanishingPct}
          min={15}
          max={85}
          step={1}
          fineStep={1}
          allowDecimals={false}
          unit="%"
          disabled={isDisabled}
          onChange={onChangeVanishing}
          compact
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onToggleGuidelines}>
          {showGuidelines ? '📐 Сховати промені' : '📐 Показати промені'}
        </Button>
        <Button type="button" variant="accent" disabled={isDisabled} onClick={onVerify}>
          ✓ Перевірити перспективу
        </Button>
      </div>
    </div>
  );
};

interface ShadingSceneViewProps {
  lightAngle: number;
  hatchDensity: number;
  isDisabled: boolean;
  onChangeLightAngle: (val: number) => void;
  onChangeHatchDensity: (val: number) => void;
  onVerify: () => void;
}

export const ShadingSceneView: React.FC<ShadingSceneViewProps> = ({
  lightAngle,
  hatchDensity,
  isDisabled,
  onChangeLightAngle,
  onChangeHatchDensity,
  onVerify,
}) => {
  const hatchIds = useWidgetHatchIds();
  const [isPortraitStage, setIsPortraitStage] = useState(false);
  const svgW = 440;
  const svgH = isPortraitStage ? 290 : 220;
  const yShift = isPortraitStage ? 40 : 0;

  const { surfaceRef, bindPointerDrag } = useSurfacePointerDrag<SVGSVGElement>({
    viewWidth: svgW,
    viewHeight: svgH,
    disabled: isDisabled,
    onPoint: ({ x, y }) => {
      const normY = (148 + yShift - y) / 110;
      const normX = (220 - x) / 145;
      const deg = Math.round((Math.atan2(normY, normX) * 180) / Math.PI);
      onChangeLightAngle(Math.max(20, Math.min(160, deg)));
    },
  });

  const radLight = (lightAngle * Math.PI) / 180;
  const sunX = 220 - Math.cos(radLight) * 145;
  const sunY = 148 + yShift - Math.sin(radLight) * 110;
  const shadowOffsetX = Math.cos(radLight) * 78;
  const sphereHighlightX = 220 - Math.cos(radLight) * 20;
  const sphereHighlightY = 128 + yShift - Math.sin(radLight) * 18;

  return (
    <div className="space-y-2.5">
      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        expandTitle="Світлотінь на кулі"
        mobileHint="Перетягуйте джерело світла ☀ по дузі"
        liveDescription={`Кут джерела світла ${lightAngle}°, насиченість штрихування ${hatchDensity} з 5`}
      >
        <svg
          ref={surfaceRef}
          viewBox={`0 0 ${svgW} ${svgH}`}
          className={`w-full h-auto block select-none bg-[var(--bg)] ${
            isDisabled ? '' : 'cursor-crosshair touch-none'
          }`}
          role="img"
          aria-label="Схема світлотіні на кулі"
          {...bindPointerDrag}
        >
          <SvgHatchDefs ids={hatchIds} />
          <rect x="0" y="0" width="440" height={175 + yShift} fill="var(--surface)" />
          <rect x="0" y={175 + yShift} width="440" height={svgH - (175 + yShift)} fill="var(--surface-alt)" />
          <line x1="0" y1={175 + yShift} x2="440" y2={175 + yShift} stroke="var(--border-hover)" strokeWidth="2" />
          <path d={`M 75 ${148 + yShift} A 145 110 0 0 1 365 ${148 + yShift}`} fill="none" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1={sunX} y1={sunY} x2="220" y2={130 + yShift} stroke="var(--hl-border)" strokeWidth="1.8" strokeDasharray="5 4" />

          <circle cx={sunX} cy={sunY} r="24" fill="transparent" />
          <circle cx={sunX} cy={sunY} r="13" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="2" />
          <text x={sunX} y={sunY + 4} textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--hl-text)">☀</text>

          <ellipse cx={220 + shadowOffsetX} cy={183 + yShift} rx={42 + hatchDensity * 4} ry="11" fill={`url(#${hatchIds.cross})`} stroke="var(--border-hover)" strokeWidth="1.2" />
          <text x={220 + shadowOffsetX} y={206 + yShift} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-muted)">Падаюча тінь</text>

          <circle cx="220" cy={132 + yShift} r="46" fill="var(--surface-alt)" stroke="var(--primary-dark)" strokeWidth="2.2" />
          <circle cx={220 + Math.cos(radLight) * 10} cy={132 + yShift + Math.sin(radLight) * 6} r="34" fill={`url(#${hatchIds.diagA})`} opacity={0.28 + hatchDensity * 0.12} />
          <circle cx={sphereHighlightX} cy={sphereHighlightY} r="21" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" />
          <circle cx={sphereHighlightX - 5} cy={sphereHighlightY - 5} r="4.5" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="1.2" />
          <text x={sphereHighlightX} y={sphereHighlightY + 5} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--primary-dark)">Світло</text>
        </svg>
      </SafeCanvasStage>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <PrecisionRangeControl
          label="Кут джерела світла"
          value={lightAngle}
          min={20}
          max={160}
          step={1}
          fineStep={1}
          allowDecimals={false}
          unit="°"
          disabled={isDisabled}
          onChange={onChangeLightAngle}
          compact
        />
        <PrecisionRangeControl
          label="Насиченість штрихування"
          value={hatchDensity}
          min={1}
          max={5}
          step={1}
          fineStep={1}
          allowDecimals={false}
          unit="/5"
          disabled={isDisabled}
          onChange={onChangeHatchDensity}
          compact
        />
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="accent" disabled={isDisabled} onClick={onVerify}>
          ✓ Перевірити світлотінь
        </Button>
      </div>
    </div>
  );
};
