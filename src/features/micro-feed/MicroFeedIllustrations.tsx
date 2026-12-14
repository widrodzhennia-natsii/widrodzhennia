import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../../components/widgets/SvgHatchDefs';

export type MicroIllustrationKind =
  | 'bird_cafe'
  | 'fraction_pie'
  | 'olga_scroll'
  | 'leaf_sun'
  | 'ski_pressure';

interface MicroFeedIllustrationProps {
  kind: MicroIllustrationKind;
  uniqueKey?: string;
  isActive?: boolean;
  calmMotion?: boolean;
  fractionNumerator?: number;
  fractionDenominator?: number;
}

export const MicroFeedIllustration: React.FC<MicroFeedIllustrationProps> = ({
  kind,
  uniqueKey,
  isActive = true,
  calmMotion = false,
  fractionNumerator = 3,
  fractionDenominator = 4,
}) => {
  const hatch = useWidgetHatchIds(uniqueKey ? `${kind}_${uniqueKey}` : kind);
  const pulseClass = calmMotion || !isActive ? '' : 'micro-illust-settle';

  if (kind === 'bird_cafe') {
    return (
      <svg
        id={`illust_svg_${hatch.diagA}`}
        viewBox="0 0 320 132"
        className="w-full h-auto max-h-[116px] sm:max-h-[136px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]"
        role="img"
        aria-label="Ілюстрація: сизий птах у кафе з приголосними К, Ф, П, Т, Х"
      >
        <SvgHatchDefs ids={hatch} />
        <path
          d="M 18 32 L 154 32 L 146 52 L 26 52 Z"
          fill={`url(#${hatch.diagA})`}
          stroke="var(--accent)"
          strokeWidth="2"
        />
        <rect
          x="28"
          y="52"
          width="116"
          height="64"
          rx="6"
          fill="var(--surface)"
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        <text x="86" y="46" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">
          КАФЕ
        </text>
        <path
          d="M 54 84 L 84 84 L 80 104 L 58 104 Z"
          fill="var(--hl-bg)"
          stroke="var(--accent)"
          strokeWidth="2"
        />
        <path
          d="M 84 88 C 93 88, 93 99, 82 99"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
        />
        <ellipse
          cx="126"
          cy="78"
          rx="18"
          ry="13"
          fill={`url(#${hatch.diagB})`}
          stroke="var(--ok-border)"
          strokeWidth="2"
        />
        <circle
          cx="138"
          cy="64"
          r="9"
          fill="var(--surface)"
          stroke="var(--ok-border)"
          strokeWidth="2"
        />
        <polygon points="147,63 156,66 147,69" fill="var(--accent)" />
        <circle cx="141" cy="63" r="1.8" fill="var(--text)" />
        <path d="M 108 78 L 96 71 L 103 83 Z" fill="var(--ok-border)" />
        <rect
          x="166"
          y="22"
          width="138"
          height="94"
          rx="8"
          fill="var(--surface)"
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        <text
          id={`badge_title_${hatch.diagA}`}
          x="235"
          y="46"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="var(--accent)"
          className={pulseClass}
        >
          Префікс «С-»
        </text>
        <text x="235" y="68" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text)">
          Сизий ПТаХ
        </text>
        <text x="235" y="90" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--ok-text)">
          К · П · Т · Ф · Х
        </text>
        <text x="235" y="107" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
          усі інші — префікс З-
        </text>
      </svg>
    );
  }

  if (kind === 'fraction_pie') {
    const cx = 82;
    const cy = 66;
    const r = 46;
    const denom = Math.max(2, fractionDenominator);
    const num = Math.max(0, Math.min(denom, fractionNumerator));
    const slices = Array.from({ length: denom }, (_, i) => {
      const a0 = ((i / denom) * 2 - 0.5) * Math.PI;
      const a1 = (((i + 1) / denom) * 2 - 0.5) * Math.PI;
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1);
      const y1 = cy + r * Math.sin(a1);
      const largeArc = 1 / denom > 0.5 ? 1 : 0;
      const d = `M ${cx} ${cy} L ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`;
      return { d, filled: i < num };
    });

    return (
      <svg
        id={`illust_svg_${hatch.diagA}`}
        viewBox="0 0 320 132"
        className="w-full h-auto max-h-[116px] sm:max-h-[136px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]"
        role="img"
        aria-label={`Кругова діаграма дробу ${num} з ${denom}`}
      >
        <SvgHatchDefs ids={hatch} />
        {slices.map((s, idx) => (
          <path
            key={idx}
            d={s.d}
            fill={s.filled ? `url(#${hatch.diagA})` : 'var(--surface)'}
            stroke="var(--text)"
            strokeWidth="2"
          />
        ))}
        <text x="190" y="52" textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--accent)">
          {num}
        </text>
        <line x1="168" y1="62" x2="212" y2="62" stroke="var(--text)" strokeWidth="2.5" />
        <text x="190" y="88" textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--text)">
          {denom}
        </text>
        <text x="224" y="48" fontSize="11" fontWeight="700" fill="var(--accent)">
          ← взяли (чисельник)
        </text>
        <text x="224" y="84" fontSize="11" fontWeight="700" fill="var(--text-muted)">
          ← порізали (знаменник)
        </text>
      </svg>
    );
  }

  if (kind === 'olga_scroll') {
    return (
      <svg
        id={`illust_svg_${hatch.diagA}`}
        viewBox="0 0 320 120"
        className="w-full h-auto max-h-[126px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]"
        role="img"
        aria-label="Схема реформи княгині Ольги: уроки і погости"
      >
        <SvgHatchDefs ids={hatch} />
        <rect
          x="20"
          y="20"
          width="128"
          height="80"
          rx="10"
          fill={`url(#${hatch.diagA})`}
          stroke="var(--accent)"
          strokeWidth="2"
        />
        <text x="84" y="52" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--text)">
          УРОКИ
        </text>
        <text x="84" y="74" textAnchor="middle" fontSize="11" fill="var(--text-muted)">
          точна міра данини
        </text>
        <rect
          x="172"
          y="20"
          width="128"
          height="80"
          rx="10"
          fill={`url(#${hatch.diagB})`}
          stroke="var(--ok-border)"
          strokeWidth="2"
        />
        <text x="236" y="52" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--text)">
          ПОГОСТИ
        </text>
        <text x="236" y="74" textAnchor="middle" fontSize="11" fill="var(--text-muted)">
          пункти збору і торгу
        </text>
      </svg>
    );
  }

  if (kind === 'leaf_sun') {
    return (
      <svg
        id={`illust_svg_${hatch.diagA}`}
        viewBox="0 0 320 120"
        className="w-full h-auto max-h-[126px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]"
        role="img"
        aria-label="Схема фотосинтезу: світло, вода та утворення кисню"
      >
        <SvgHatchDefs ids={hatch} />
        <circle
          id={`sun_core_${hatch.dots}`}
          cx="54"
          cy="44"
          r="20"
          fill={`url(#${hatch.dots})`}
          stroke="var(--accent)"
          strokeWidth="2"
          className={pulseClass}
        />
        <text x="54" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--text)">
          Сонце
        </text>
        <path d="M 80 48 L 112 56" stroke="var(--accent)" strokeWidth="2" strokeDasharray="4 3" />
        <path
          d="M 116 62 C 132 24, 198 24, 210 62 C 198 100, 132 100, 116 62 Z"
          fill={`url(#${hatch.diagB})`}
          stroke="var(--ok-border)"
          strokeWidth="2"
        />
        <line x1="120" y1="62" x2="205" y2="62" stroke="var(--ok-border)" strokeWidth="1.5" />
        <text x="163" y="55" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--text)">
          Листок
        </text>
        <text x="163" y="77" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
          кухня
        </text>
        <path d="M 216 56 L 246 46" stroke="var(--ok-border)" strokeWidth="2" />
        <rect x="246" y="26" width="58" height="28" rx="6" fill="var(--surface)" stroke="var(--ok-border)" strokeWidth="1.5" />
        <text x="275" y="44" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--ok-text)">
          O₂ + цукор
        </text>
        <text x="54" y="96" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-muted)">
          H₂O + CO₂
        </text>
        <path d="M 88 90 L 122 76" stroke="var(--text-muted)" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg
      id={`illust_svg_${hatch.diagA}`}
      viewBox="0 0 320 120"
      className="w-full h-auto max-h-[126px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]"
      role="img"
      aria-label="Порівняння площі тиску: вузька опора та широка лижа"
    >
      <SvgHatchDefs ids={hatch} />
      <rect x="66" y="22" width="16" height="44" fill="var(--accent)" rx="3" />
      <rect x="30" y="72" width="94" height="28" fill={`url(#${hatch.cross})`} stroke="var(--border)" strokeWidth="1.5" />
      <rect x="64" y="66" width="20" height="22" fill="var(--surface)" stroke="var(--err-border)" strokeWidth="2" />
      <text x="77" y="112" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--err-text)">
        Мала S → високий тиск
      </text>
      <rect x="234" y="22" width="16" height="44" fill="var(--ok-border)" rx="3" />
      <rect x="176" y="66" width="128" height="7" rx="3" fill="var(--accent)" />
      <rect x="176" y="73" width="128" height="27" fill={`url(#${hatch.diagB})`} stroke="var(--border)" strokeWidth="1.5" />
      <text x="240" y="112" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--ok-text)">
        Широка S → тиск малий
      </text>
    </svg>
  );
};
