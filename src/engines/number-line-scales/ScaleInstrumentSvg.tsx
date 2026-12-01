import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../../components/widgets/SvgHatchDefs';
import { ScaleTick } from './scaleMath';

interface ScaleInstrumentSvgProps {
  scaleType: 'thermometer' | 'beaker' | 'clock' | 'ruler';
  value: number;
  unit: string;
  fillRatio: number;
  ticks: ScaleTick[];
  hour: number;
  minute: number;
}

export const ScaleInstrumentSvg: React.FC<ScaleInstrumentSvgProps> = ({
  scaleType,
  value,
  unit,
  fillRatio,
  ticks,
  hour,
  minute,
}) => {
  const hatchIds = useWidgetHatchIds();

  if (scaleType === 'clock') {
    const cx = 130;
    const cy = 115;
    const r = 92;
    const minuteAngle = (minute / 60) * 360 - 90;
    const hourAngle = (((hour % 12) + minute / 60) / 12) * 360 - 90;
    const hrRad = (hourAngle * Math.PI) / 180;
    const minRad = (minuteAngle * Math.PI) / 180;

    return (
      <svg viewBox="0 0 260 230" className="block mx-auto w-full max-w-[270px] h-auto" role="img" aria-label="Аналоговий годинник">
        <SvgHatchDefs ids={hatchIds} />
        <circle cx={cx} cy={cy} r={r + 8} fill="var(--surface-alt)" stroke="var(--border-hover)" strokeWidth="2.2" />
        <circle cx={cx} cy={cy} r={r} fill="var(--surface)" stroke="var(--accent)" strokeWidth="2.4" />

        {Array.from({ length: 60 }).map((_, idx) => {
          const isHourMark = idx % 5 === 0;
          const ang = (idx / 60) * Math.PI * 2 - Math.PI / 2;
          const rOuter = r - 4;
          const rInner = isHourMark ? r - 14 : r - 9;
          return (
            <line
              key={idx}
              x1={cx + rInner * Math.cos(ang)}
              y1={cy + rInner * Math.sin(ang)}
              x2={cx + rOuter * Math.cos(ang)}
              y2={cy + rOuter * Math.sin(ang)}
              stroke={isHourMark ? 'var(--text)' : 'var(--border-hover)'}
              strokeWidth={isHourMark ? 2.2 : 1.1}
              strokeLinecap="round"
            />
          );
        })}

        {Array.from({ length: 12 }).map((_, idx) => {
          const num = idx + 1;
          const ang = (num / 12) * Math.PI * 2 - Math.PI / 2;
          return (
            <text
              key={num}
              x={cx + (r - 26) * Math.cos(ang)}
              y={cy + (r - 26) * Math.sin(ang) + 4}
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fill="var(--text)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {num}
            </text>
          );
        })}

        <line x1={cx} y1={cy} x2={cx + 46 * Math.cos(hrRad)} y2={cy + 46 * Math.sin(hrRad)} stroke="var(--primary-dark)" strokeWidth="5" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={cx + 68 * Math.cos(minRad)} y2={cy + 68 * Math.sin(minRad)} stroke="var(--accent)" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="5.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
      </svg>
    );
  }

  if (scaleType === 'beaker') {
    const topY = 30;
    const bottomY = 200;
    const scaleH = bottomY - topY;
    const liquidY = bottomY - fillRatio * scaleH;
    const liquidH = Math.max(0, bottomY - liquidY);

    return (
      <svg viewBox="0 0 300 232" className="block mx-auto w-full max-w-[310px] h-auto" role="img" aria-label="Вимірювальна мензурка">
        <SvgHatchDefs ids={hatchIds} />
        <path
          d="M 78 24 L 88 34 L 88 206 Q 88 214 96 214 L 184 214 Q 192 214 192 206 L 192 28 L 204 24"
          fill="var(--surface-alt)"
          stroke="var(--text)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {liquidH > 1 && (
          <>
            <rect x="90" y={liquidY} width="100" height={Math.min(liquidH + 10, 212 - liquidY)} rx="4" fill={`url(#${hatchIds.diagA})`} />
            <line x1="90" y1={liquidY} x2="190" y2={liquidY} stroke="var(--accent)" strokeWidth="2.6" />
          </>
        )}

        {ticks.map((t, idx) => {
          const y = bottomY - t.ratio * scaleH;
          return (
            <g key={idx}>
              <line x1={t.isMajor ? 156 : 170} y1={y} x2="191" y2={y} stroke="var(--text)" strokeWidth={t.isMajor ? 1.8 : 1} />
              {t.isMajor && (
                <>
                  <rect x="197" y={y - 8} width="54" height="15" rx="3" fill="var(--surface)" fillOpacity="0.92" />
                  <text x="200" y={y + 3.5} fontSize="10.5" fontWeight="800" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {t.val} {unit}
                  </text>
                </>
              )}
            </g>
          );
        })}

        <rect x="16" y="88" width="62" height="44" rx="8" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.8" />
        <text x="47" y="106" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">РІВЕНЬ</text>
        <text x="47" y="123" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {value} {unit}
        </text>
      </svg>
    );
  }

  if (scaleType === 'ruler') {
    const startX = 28;
    const endX = 292;
    const spanW = endX - startX;
    const pointerX = startX + fillRatio * spanW;

    return (
      <svg viewBox="0 0 320 120" className="block mx-auto w-full max-w-[360px] h-auto" role="img" aria-label="Вимірювальна лінійка">
        <SvgHatchDefs ids={hatchIds} />
        <rect x={startX} y="22" width={Math.max(4, pointerX - startX)} height="18" rx="4" fill={`url(#${hatchIds.diagA})`} stroke="var(--accent)" strokeWidth="1.6" />
        <rect x="16" y="48" width="288" height="54" rx="6" fill="var(--surface-alt)" stroke="var(--border-hover)" strokeWidth="2" />

        {ticks.map((t, idx) => {
          const x = startX + t.ratio * spanW;
          return (
            <g key={idx}>
              <line x1={x} y1="48" x2={x} y2={t.isMajor ? 72 : 62} stroke="var(--text)" strokeWidth={t.isMajor ? 1.8 : 1} />
              {t.isMajor && (
                <text x={x} y="87" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {t.val}
                </text>
              )}
            </g>
          );
        })}

        <polygon points={`${pointerX},48 ${pointerX - 7},37 ${pointerX + 7},37`} fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.2" />
        <rect x="236" y="10" width="76" height="22" rx="6" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.5" />
        <text x="274" y="25" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {value} {unit}
        </text>
      </svg>
    );
  }

  const topY = 24;
  const bottomY = 186;
  const scaleH = bottomY - topY;
  const colTopY = bottomY - fillRatio * scaleH;

  return (
    <svg viewBox="0 0 280 238" className="block mx-auto w-full max-w-[300px] h-auto" role="img" aria-label="Шкала термометра">
      <SvgHatchDefs ids={hatchIds} />
      <rect x="92" y="12" width="114" height="216" rx="16" fill="var(--surface-alt)" stroke="var(--border-hover)" strokeWidth="1.8" />
      <rect x="114" y="20" width="18" height="174" rx="9" fill="var(--surface)" stroke="var(--text)" strokeWidth="2" />
      <rect x="117" y={colTopY} width="12" height={Math.max(8, 194 - colTopY)} rx="5" fill={`url(#${hatchIds.diagA})`} stroke="var(--accent)" strokeWidth="1.4" />
      <circle cx="123" cy="204" r="15" fill={`url(#${hatchIds.diagA})`} stroke="var(--accent)" strokeWidth="2.2" />
      <circle cx="123" cy="204" r="6" fill="var(--accent)" />

      {ticks.map((t, idx) => {
        const y = bottomY - t.ratio * scaleH;
        return (
          <g key={idx}>
            <line x1="134" y1={y} x2={t.isMajor ? 150 : 143} y2={y} stroke="var(--text)" strokeWidth={t.isMajor ? 1.8 : 1} />
            {t.isMajor && (
              <text x="155" y={y + 3.5} fontSize="10.5" fontWeight="800" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {t.val}{unit}
              </text>
            )}
          </g>
        );
      })}

      <rect x="12" y={Math.max(16, Math.min(176, colTopY - 14))} width="72" height="28" rx="6" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.8" />
      <text x="48" y={Math.max(16, Math.min(176, colTopY - 14)) + 18} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value} {unit}
      </text>
      <line x1="84" y1={colTopY} x2="114" y2={colTopY} stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="3 2" />
    </svg>
  );
};
