import React, { useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { SvgHatchDefs, useWidgetHatchIds } from '../../components/widgets/SvgHatchDefs';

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
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  const horizonY = (horizonPct / 100) * SVG_H;
  const vpX = (vanishingPct / 100) * SVG_W;

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (isDisabled || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = ((clientX - rect.left) / rect.width) * 100;
    const relY = ((clientY - rect.top) / rect.height) * 100;
    onChangeVanishing(Math.round(Math.max(15, Math.min(85, relX))));
    onChangeHorizon(Math.round(Math.max(20, Math.min(80, relY))));
  };

  return (
    <div className="space-y-3">
      <div className="rounded-[var(--radius-sm)] border-2 border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto block cursor-crosshair select-none touch-none"
          role="img"
          aria-label="Сцена лінійної перспективи"
          onPointerDown={(e) => {
            draggingRef.current = true;
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => { draggingRef.current = false; }}
          onPointerLeave={() => { draggingRef.current = false; }}
        >
          <SvgHatchDefs ids={hatchIds} />
          <rect x="0" y="0" width={SVG_W} height={horizonY} fill="var(--surface)" />
          <rect x="0" y={horizonY} width={SVG_W} height={SVG_H - horizonY} fill={`url(#${hatchIds.diagA})`} opacity="0.35" />

          <polygon
            points={`${vpX},${horizonY} ${Math.max(40, vpX - 150)},${SVG_H} ${Math.min(SVG_W - 40, vpX + 150)},${SVG_H}`}
            fill="var(--surface-alt)"
            stroke="var(--border-hover)"
            strokeWidth="2"
          />
          <line x1={vpX} y1={horizonY} x2={vpX} y2={SVG_H} stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="6 5" />

          {[0.28, 0.52, 0.78].map((t, idx) => {
            const leftBaseX = vpX + (Math.max(40, vpX - 150) - vpX) * t;
            const rightBaseX = vpX + (Math.min(SVG_W - 40, vpX + 150) - vpX) * t;
            const baseY = horizonY + (SVG_H - horizonY) * t;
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
              <line x1="0" y1={SVG_H - 12} x2={vpX} y2={horizonY} />
              <line x1={SVG_W} y1={SVG_H - 12} x2={vpX} y2={horizonY} />
            </g>
          )}

          <line x1="0" y1={horizonY} x2={SVG_W} y2={horizonY} stroke="var(--accent)" strokeWidth="2" strokeDasharray="7 4" />
          <rect x="8" y={Math.max(6, horizonY - 22)} width="106" height="18" rx="4" fill="var(--surface)" stroke="var(--border)" />
          <text x="14" y={Math.max(18, horizonY - 9)} fontSize="10" fontWeight="800" fill="var(--primary-dark)">Лінія горизонту</text>
          <circle cx={vpX} cy={horizonY} r="8" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2.5" />
          <text x={vpX} y={horizonY - 13} textAnchor="middle" fontSize="11" fontWeight="900" fill="var(--primary-dark)" className="svg-hatch-label">Точка сходу F</text>
        </svg>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)]">
        <label className="block space-y-1 text-xs font-bold">
          <div className="flex justify-between tabular-nums">
            <span>Висота лінії горизонту:</span>
            <span className="font-mono text-[var(--primary-dark)]">{horizonPct}%</span>
          </div>
          <input type="range" min={20} max={80} disabled={isDisabled} value={horizonPct} onChange={(e) => onChangeHorizon(Number(e.target.value))} className="settings-range" />
        </label>
        <label className="block space-y-1 text-xs font-bold">
          <div className="flex justify-between tabular-nums">
            <span>Положення точки сходу F:</span>
            <span className="font-mono text-[var(--primary-dark)]">{vanishingPct}%</span>
          </div>
          <input type="range" min={15} max={85} disabled={isDisabled} value={vanishingPct} onChange={(e) => onChangeVanishing(Number(e.target.value))} className="settings-range" />
        </label>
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
  const radLight = (lightAngle * Math.PI) / 180;
  const sunX = 220 - Math.cos(radLight) * 145;
  const sunY = 148 - Math.sin(radLight) * 110;
  const shadowOffsetX = Math.cos(radLight) * 78;
  const sphereHighlightX = 220 - Math.cos(radLight) * 20;
  const sphereHighlightY = 128 - Math.sin(radLight) * 18;

  return (
    <div className="space-y-3">
      <div className="rounded-[var(--radius-sm)] border-2 border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        <svg viewBox="0 0 440 220" className="w-full h-auto block" role="img" aria-label="Схема світлотіні на кулі">
          <SvgHatchDefs ids={hatchIds} />
          <rect x="0" y="0" width="440" height="175" fill="var(--surface)" />
          <rect x="0" y="175" width="440" height="45" fill="var(--surface-alt)" />
          <line x1="0" y1="175" x2="440" y2="175" stroke="var(--border-hover)" strokeWidth="2" />
          <path d="M 75 148 A 145 110 0 0 1 365 148" fill="none" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1={sunX} y1={sunY} x2="220" y2="130" stroke="var(--hl-border)" strokeWidth="1.8" strokeDasharray="5 4" />

          <circle cx={sunX} cy={sunY} r="13" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="2" />
          <text x={sunX} y={sunY + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--hl-text)">☀</text>

          <ellipse cx={220 + shadowOffsetX} cy="183" rx={42 + hatchDensity * 4} ry="11" fill={`url(#${hatchIds.cross})`} stroke="var(--border-hover)" strokeWidth="1.2" />
          <text x={220 + shadowOffsetX} y="204" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text-muted)">Падаюча тінь</text>

          <circle cx="220" cy="132" r="46" fill="var(--surface-alt)" stroke="var(--primary-dark)" strokeWidth="2.2" />
          <circle cx={220 + Math.cos(radLight) * 10} cy={132 + Math.sin(radLight) * 6} r="34" fill={`url(#${hatchIds.diagA})`} opacity={0.28 + hatchDensity * 0.12} />
          <circle cx={sphereHighlightX} cy={sphereHighlightY} r="16" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" />
          <circle cx={sphereHighlightX - 3} cy={sphereHighlightY - 3} r="5" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="1.2" />
          <text x={sphereHighlightX} y={sphereHighlightY + 3} textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--primary-dark)">Світло</text>
        </svg>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)]">
        <label className="block space-y-1 text-xs font-bold">
          <div className="flex justify-between tabular-nums">
            <span>Кут джерела світла:</span>
            <span className="font-mono text-[var(--primary-dark)]">{lightAngle}°</span>
          </div>
          <input type="range" min={20} max={160} disabled={isDisabled} value={lightAngle} onChange={(e) => onChangeLightAngle(Number(e.target.value))} className="settings-range" />
        </label>
        <label className="block space-y-1 text-xs font-bold">
          <div className="flex justify-between tabular-nums">
            <span>Насиченість штрихування:</span>
            <span className="font-mono text-[var(--primary-dark)]">{hatchDensity}/5</span>
          </div>
          <input type="range" min={1} max={5} step={1} disabled={isDisabled} value={hatchDensity} onChange={(e) => onChangeHatchDensity(Number(e.target.value))} className="settings-range" />
        </label>
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="accent" disabled={isDisabled} onClick={onVerify}>
          ✓ Перевірити світлотінь
        </Button>
      </div>
    </div>
  );
};
