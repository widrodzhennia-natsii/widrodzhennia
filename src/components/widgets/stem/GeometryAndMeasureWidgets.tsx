import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, numArg, strArg } from '../widget.types';
import { useSurfacePointerDrag } from '../../../hooks/useSurfacePointerDrag';

export const RectGeoSvg: React.FC<{ w: number; h: number; unit: string }> = ({ w, h, unit }) => {
  const ids = useWidgetHatchIds();
  const safeW = Math.max(1, Math.min(16, Math.round(w)));
  const safeH = Math.max(1, Math.min(12, Math.round(h)));
  const maxBoxW = 180;
  const maxBoxH = 104;
  const cell = Math.min(maxBoxW / safeW, maxBoxH / safeH);
  const drawW = safeW * cell;
  const drawH = safeH * cell;
  const x0 = 42;
  const y0 = 26;
  const area = safeW * safeH;
  const perim = 2 * (safeW + safeH);

  return (
    <svg viewBox="0 0 320 154" className="w-full max-w-[400px] h-auto" role="img" aria-label={`Прямокутник ${safeW} на ${safeH}`}>
      <SvgHatchDefs ids={ids} />
      <rect x={x0} y={y0} width={drawW} height={drawH} fill={`url(#${ids.diagA})`} stroke="var(--accent)" strokeWidth="2.2" />

      {safeW <= 12 &&
        Array.from({ length: safeW - 1 }).map((_, idx) => (
          <line
            key={`gx_${idx}`}
            x1={x0 + (idx + 1) * cell}
            y1={y0}
            x2={x0 + (idx + 1) * cell}
            y2={y0 + drawH}
            stroke="var(--border-hover)"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
        ))}
      {safeH <= 10 &&
        Array.from({ length: safeH - 1 }).map((_, idx) => (
          <line
            key={`gy_${idx}`}
            x1={x0}
            y1={y0 + (idx + 1) * cell}
            x2={x0 + drawW}
            y2={y0 + (idx + 1) * cell}
            stroke="var(--border-hover)"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
        ))}

      <text x={x0 + drawW / 2} y={y0 - 7} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        a = {safeW} {unit}
      </text>
      <text x={x0 - 8} y={y0 + drawH / 2 + 4} textAnchor="end" fontSize="11" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        b = {safeH}
      </text>

      <rect x="230" y="30" width="82" height="58" rx="8" fill="var(--surface-alt)" stroke="var(--border)" strokeWidth="1.2" />
      <text x="238" y="52" fontSize="11" fontWeight="800" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        S = {area} {unit}²
      </text>
      <text x="238" y="73" fontSize="11" fontWeight="700" fill="var(--text-muted)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        P = {perim} {unit}
      </text>
    </svg>
  );
};

export const AngleSvg: React.FC<{
  deg: number;
  interactive?: boolean;
  onChangeDeg?: (nextDeg: number) => void;
}> = ({ deg, interactive = false, onChangeDeg }) => {
  const ids = useWidgetHatchIds();
  const clamped = Math.max(5, Math.min(180, Math.round(deg)));
  const rad = (clamped * Math.PI) / 180;
  const cx = 110;
  const cy = 96;
  const rLine = 74;
  const rArc = 38;
  const x2 = cx + rLine * Math.cos(-rad);
  const y2 = cy + rLine * Math.sin(-rad);
  const ax = cx + rArc * Math.cos(-rad);
  const ay = cy + rArc * Math.sin(-rad);
  const typeLabel =
    clamped < 90
      ? 'Гострий'
      : clamped === 90
      ? 'Прямий'
      : clamped < 180
      ? 'Тупий'
      : 'Розгорнутий';

  const { surfaceRef, bindPointerDrag } = useSurfacePointerDrag<SVGSVGElement>({
    viewWidth: 280,
    viewHeight: 116,
    disabled: !interactive || !onChangeDeg,
    onPoint: ({ x, y }) => {
      const rawDeg = Math.round((Math.atan2(cy - y, x - cx) * 180) / Math.PI);
      const bounded = Math.max(5, Math.min(180, rawDeg < 0 ? (x < cx ? 180 : 5) : rawDeg));
      onChangeDeg?.(bounded);
    },
  });

  return (
    <svg
      ref={surfaceRef}
      viewBox="0 0 280 116"
      className={`w-full max-w-[360px] h-auto select-none ${
        interactive && onChangeDeg ? 'cursor-crosshair touch-none' : ''
      }`}
      role="img"
      aria-label={`Кут ${clamped} градусів`}
      {...bindPointerDrag}
    >
      <SvgHatchDefs ids={ids} />
      <path
        d={`M ${cx} ${cy} L ${cx + rArc} ${cy} A ${rArc} ${rArc} 0 0 0 ${ax} ${ay} Z`}
        fill={`url(#${ids.diagA})`}
        stroke="var(--accent)"
        strokeWidth="1.4"
      />
      <line x1={cx} y1={cy} x2={cx + rLine} y2={cy} stroke="var(--text)" strokeWidth="2.4" strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      {interactive && onChangeDeg && (
        <circle cx={x2} cy={y2} r="14" fill="transparent" />
      )}
      {interactive && onChangeDeg && (
        <circle cx={x2} cy={y2} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.5" />
      )}
      <circle cx={cx} cy={cy} r="4" fill="var(--primary-dark)" />
      <text x="200" y="54" fontSize="16" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {clamped}°
      </text>
      <text x="200" y="74" fontSize="11" fontWeight="700" fill="var(--text-muted)">
        {typeLabel}
      </text>
    </svg>
  );
};

export const GridSvg: React.FC<{ rows: number; cols: number; pointsRaw?: string }> = ({ rows, cols, pointsRaw }) => {
  const ids = useWidgetHatchIds();
  const r = Math.max(1, Math.min(8, rows));
  const c = Math.max(1, Math.min(10, cols));
  const cell = 18;
  const ox = 24;
  const oy = 18;
  const pts = (pointsRaw || '')
    .split('|')
    .map((p) => p.split(':').map(Number))
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));

  return (
    <svg viewBox="0 0 260 176" className="w-full max-w-[330px] h-auto" role="img" aria-label={`Сітка ${r} на ${c}`}>
      <SvgHatchDefs ids={ids} />
      {Array.from({ length: r }).map((_, ri) =>
        Array.from({ length: c }).map((__, ci) => (
          <rect
            key={`${ri}_${ci}`}
            x={ox + ci * cell}
            y={oy + ri * cell}
            width={cell}
            height={cell}
            fill={(ri + ci) % 2 === 0 ? `url(#${ids.dots})` : 'var(--surface)'}
            stroke="var(--border-hover)"
            strokeWidth="1"
          />
        ))
      )}
      {pts.map(([x, y], idx) => (
        <circle
          key={idx}
          cx={ox + Math.min(c, Math.max(0, x)) * cell}
          cy={oy + (r - Math.min(r, Math.max(0, y))) * cell}
          r="4.5"
          fill="var(--accent)"
          stroke="var(--surface)"
          strokeWidth="1.5"
        />
      ))}
      <text x={ox} y={oy + r * cell + 16} fontSize="11" fontWeight="700" fill="var(--text-muted)">
        Масив {r} × {c} = {r * c}
      </text>
    </svg>
  );
};

export const ClockFaceSvg: React.FC<{ hour: number; minute: number }> = ({ hour, minute }) => {
  const h = ((Math.round(hour) % 12) + 12) % 12 || 12;
  const m = ((Math.round(minute) % 60) + 60) % 60;
  const cx = 64;
  const cy = 60;
  const r = 46;
  const minAng = ((m / 60) * 360 - 90) * (Math.PI / 180);
  const hrAng = ((((h % 12) + m / 60) / 12) * 360 - 90) * (Math.PI / 180);
  const padded = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  return (
    <svg viewBox="0 0 240 120" className="block mx-auto w-full max-w-[340px] h-auto" role="img" aria-label={`Циферблат ${padded}`}>
      <circle cx={cx} cy={cy} r={r} fill="var(--surface)" stroke="var(--accent)" strokeWidth="2.2" />
      {Array.from({ length: 12 }).map((_, idx) => {
        const ang = ((idx + 1) / 12) * Math.PI * 2 - Math.PI / 2;
        return (
          <g key={idx}>
            <line
              x1={cx + (r - 6) * Math.cos(ang)}
              y1={cy + (r - 6) * Math.sin(ang)}
              x2={cx + (r - 1) * Math.cos(ang)}
              y2={cy + (r - 1) * Math.sin(ang)}
              stroke="var(--text)"
              strokeWidth="1.6"
            />
            <text
              x={cx + (r - 14) * Math.cos(ang)}
              y={cy + (r - 14) * Math.sin(ang) + 3}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="800"
              fill="var(--text)"
            >
              {idx + 1}
            </text>
          </g>
        );
      })}
      <line x1={cx} y1={cy} x2={cx + 22 * Math.cos(hrAng)} y2={cy + 22 * Math.sin(hrAng)} stroke="var(--primary-dark)" strokeWidth="3.5" strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={cx + 34 * Math.cos(minAng)} y2={cy + 34 * Math.sin(minAng)} stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="3.5" fill="var(--accent)" />

      <rect x="132" y="34" width="90" height="50" rx="8" fill="var(--surface-alt)" stroke="var(--border-hover)" strokeWidth="1.5" />
      <text x="177" y="57" textAnchor="middle" fontSize="16" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {padded}
      </text>
      <text x="177" y="74" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
        Годинник
      </text>
    </svg>
  );
};

export const GEOMETRY_AND_MEASURE_WIDGETS: Record<string, WidgetDefinition> = {
  rect_geo: {
    type: 'rect_geo',
    label: 'Прямокутник (площа і периметр)',
    category: 'stem',
    render: (args, ov) => (
      <RectGeoSvg
        w={numArg(args, ov, ['w', 'a', 'width'], 6, 0)}
        h={numArg(args, ov, ['h', 'b', 'height'], 4, 1)}
        unit={strArg(args, ['unit'], 'см')}
      />
    ),
    getSliders: (args) => [
      { key: 'w', label: 'Ширина (a)', unit: strArg(args, ['unit'], 'см'), min: 1, max: 14, step: 1, defaultValue: numArg(args, {}, ['w', 'a', 'width'], 6, 0) },
      { key: 'h', label: 'Висота (b)', unit: strArg(args, ['unit'], 'см'), min: 1, max: 10, step: 1, defaultValue: numArg(args, {}, ['h', 'b', 'height'], 4, 1) },
    ],
    getLiveSummary: (args, ov) => {
      const w = numArg(args, ov, ['w', 'a', 'width'], 6, 0);
      const h = numArg(args, ov, ['h', 'b', 'height'], 4, 1);
      const unit = strArg(args, ['unit'], 'см');
      return `Площа S = ${w} × ${h} = ${w * h} ${unit}², периметр P = ${2 * (w + h)} ${unit}`;
    },
  },
  angle: {
    type: 'angle',
    label: 'Кутомірна дуга',
    category: 'stem',
    render: (args, ov, opts) => (
      <AngleSvg
        deg={numArg(args, ov, ['deg', 'angle', 'a'], 60, 0)}
        interactive={Boolean(opts?.interactive && opts?.onToggleOverride)}
        onChangeDeg={(val) => opts?.onToggleOverride?.('deg', val)}
      />
    ),
    getSliders: (args) => [
      { key: 'deg', label: 'Кут', unit: '°', min: 10, max: 180, step: 5, defaultValue: numArg(args, {}, ['deg', 'angle', 'a'], 60, 0) },
    ],
    getLiveSummary: (args, ov) => {
      const d = numArg(args, ov, ['deg', 'angle', 'a'], 60, 0);
      const kind = d < 90 ? 'гострий' : d === 90 ? 'прямий' : d < 180 ? 'тупий' : 'розгорнутий';
      return `Величина кута ${d}° — це ${kind} кут`;
    },
  },
  grid: {
    type: 'grid',
    label: 'Координатна міні-сітка',
    category: 'stem',
    render: (args, ov) => (
      <GridSvg
        rows={numArg(args, ov, ['rows', 'r'], 3, 0)}
        cols={numArg(args, ov, ['cols', 'c'], 4, 1)}
        pointsRaw={strArg(args, ['points'], '')}
      />
    ),
  },
  clock_face: {
    type: 'clock_face',
    label: 'Годинник (стрілки і кут)',
    category: 'stem',
    render: (args, ov) => (
      <ClockFaceSvg
        hour={numArg(args, ov, ['hour', 'h'], 3, 0)}
        minute={numArg(args, ov, ['minute', 'min', 'm'], 15, 1)}
      />
    ),
    getSliders: (args) => [
      { key: 'hour', label: 'Години', min: 1, max: 12, step: 1, defaultValue: numArg(args, {}, ['hour', 'h'], 3, 0) },
      { key: 'minute', label: 'Хвилини', min: 0, max: 55, step: 5, defaultValue: numArg(args, {}, ['minute', 'min', 'm'], 15, 1) },
    ],
    getLiveSummary: (args, ov) => {
      const h = ((Math.round(numArg(args, ov, ['hour', 'h'], 3, 0)) % 12) + 12) % 12 || 12;
      const m = ((Math.round(numArg(args, ov, ['minute', 'min', 'm'], 15, 1)) % 60) + 60) % 60;
      const hrAngle = (h % 12) * 30 + m * 0.5;
      const minAngle = m * 6;
      const diff = Math.abs(hrAngle - minAngle);
      const between = Math.round(Math.min(diff, 360 - diff));
      return `Час ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · Кут між стрілками: ${between}°`;
    },
  },
};
