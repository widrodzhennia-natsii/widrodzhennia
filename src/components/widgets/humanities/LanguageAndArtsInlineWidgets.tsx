import React, { useState, useEffect, useRef } from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, numArg, strArg } from '../widget.types';
import { soundEngine } from '../../../services/soundEngineService';
import { musicalSynth } from '../../../core/audio/musical-synth';
import { useSurfacePointerDrag } from '../../../hooks/useSurfacePointerDrag';

const MORPHEME_KIND_LABELS: Record<string, string> = {
  prefix: 'Префікс',
  root: 'Корінь',
  suffix: 'Суфікс',
  ending: 'Закінчення',
  stem: 'Основа слова',
  postfix: 'Постфікс',
};

export const MorphemeBuilder: React.FC<{ partsRaw: string }> = ({ partsRaw }) => {
  const chunks = partsRaw
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const idx = p.indexOf(':');
      if (idx > 0) {
        return { kind: p.slice(0, idx).trim(), text: p.slice(idx + 1).trim() };
      }
      return { kind: 'root', text: p };
    });

  return (
    <div className="inline-flex flex-wrap items-end gap-1 surface-subtle px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] my-1">
      {chunks.map((c, idx) => {
        const kindKey = c.kind.toLowerCase();
        const kindLabel = MORPHEME_KIND_LABELS[kindKey] || 'Морфема';
        return (
          <span key={idx} className={`morpheme-chip morpheme-${kindKey}`} title={kindLabel}>
            {c.text}
          </span>
        );
      })}
    </div>
  );
};

export const MusicRhythmInlineWidget: React.FC<{ patternRaw: string; bpm: number }> = ({
  patternRaw,
  bpm,
}) => {
  const hatchIds = useWidgetHatchIds();
  const pattern = patternRaw
    .split('|')
    .map((n) => Math.max(0, Math.min(3, Number(n) || 0)))
    .slice(0, 8);
  const safeBpm = Math.max(40, Math.min(180, Number(bpm) || 96));
  const [activeBeat, setActiveBeat] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const stopPlayback = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    musicalSynth.stopGroup('percussion');
    setIsPlaying(false);
    setActiveBeat(null);
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
      musicalSynth.stopGroup('percussion');
    };
  }, [patternRaw, safeBpm]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    stopPlayback();
    musicalSynth.setVolume(soundEngine.getVolume());
    musicalSynth.setMuted(soundEngine.getIsMuted());
    const beatSec = 60 / safeBpm;
    let cursorMs = 0;
    setIsPlaying(true);

    pattern.forEach((level, idx) => {
      const kind = level === 2 ? 'strong' : level === 3 ? 'sub' : level === 1 ? 'weak' : 'rest';
      const durMult = level === 3 ? 0.5 : 1;
      musicalSynth.schedulePercussion(kind, cursorMs / 1000);
      const beatStart = cursorMs;
      const t = setTimeout(() => setActiveBeat(idx), beatStart + 20);
      timersRef.current.push(t);
      cursorMs += Math.round(beatSec * durMult * 1000);
    });

    const endT = setTimeout(() => {
      setIsPlaying(false);
      setActiveBeat(null);
    }, cursorMs + 120);
    timersRef.current.push(endT);
  };

  const barW = 280;
  const cellW = barW / Math.max(1, pattern.length);

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <svg viewBox="0 0 320 96" className="w-full max-w-[360px] h-auto" role="img" aria-label="Схема музичного такту">
        <SvgHatchDefs ids={hatchIds} />
        <rect x="18" y="14" width={barW} height="56" rx="8" fill="var(--surface-alt)" stroke="var(--border)" strokeWidth="1.5" />
        {pattern.map((level, idx) => {
          const x = 18 + idx * cellW;
          const cx = x + cellW / 2;
          const h = level === 2 ? 34 : level === 1 ? 22 : level === 3 ? 14 : 5;
          const isBeatActive = activeBeat === idx;
          const labelText =
            level === 2 ? '> ♩ ТУК' : level === 3 ? '♪ 1/8' : level === 1 ? '♩ ТА' : '𝄽';
          return (
            <g key={idx}>
              {idx > 0 && <line x1={x} y1="14" x2={x} y2="70" stroke="var(--border)" strokeDasharray="3 3" />}
              {isBeatActive && (
                <rect
                  x={x + 2}
                  y="16"
                  width={Math.max(8, cellW - 4)}
                  height="52"
                  rx="6"
                  fill="var(--hl-bg)"
                  stroke="var(--accent)"
                  strokeWidth="1.5"
                />
              )}
              <rect
                x={cx - 10}
                y={62 - h}
                width="20"
                height={h}
                rx="4"
                fill={
                  level === 2
                    ? `url(#${hatchIds.diagA})`
                    : level === 1 || level === 3
                    ? `url(#${hatchIds.dots})`
                    : 'var(--border)'
                }
                stroke={level > 0 ? 'var(--accent)' : 'none'}
                strokeWidth={level > 0 ? '1.2' : '0'}
              />
              <text x={cx} y="84" textAnchor="middle" fontSize="9" fontWeight="800" fill={isBeatActive ? 'var(--accent)' : 'var(--text)'}>
                {labelText}
              </text>
            </g>
          );
        })}
        <text x="160" y="10" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
          Темп: ♩ = {safeBpm} BPM · Долей: {pattern.length}
        </text>
      </svg>
      <button
        type="button"
        onClick={handleTogglePlay}
        className="min-w-[8.5rem] px-3 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] hover:border-[var(--accent)] text-xs font-extrabold text-[var(--primary-dark)] cursor-pointer transition-colors"
      >
        {isPlaying ? '⏹ Зупинити' : '🔊 Послухати такт'}
      </button>
    </div>
  );
};

export const PerspectiveGuideSvg: React.FC<{
  hPct: number;
  vPct: number;
  interactive?: boolean;
  onChangeHorizon?: (val: number) => void;
  onChangeVanishing?: (val: number) => void;
}> = ({ hPct, vPct, interactive = false, onChangeHorizon, onChangeVanishing }) => {
  const { surfaceRef, bindPointerDrag } = useSurfacePointerDrag<SVGSVGElement>({
    viewWidth: 300,
    viewHeight: 118,
    disabled: !interactive || (!onChangeHorizon && !onChangeVanishing),
    onPoint: ({ x, y }) => {
      const nextH = Math.round(Math.max(20, Math.min(80, (y / 105) * 100)));
      const nextV = Math.round(Math.max(15, Math.min(85, (x / 300) * 100)));
      onChangeHorizon?.(nextH);
      onChangeVanishing?.(nextV);
    },
  });

  const hY = (hPct / 100) * 105;
  const vX = (vPct / 100) * 300;
  const canDrag = interactive && Boolean(onChangeHorizon || onChangeVanishing);

  return (
    <svg
      ref={surfaceRef}
      viewBox="0 0 300 118"
      className={`w-full max-w-[400px] h-auto block select-none ${
        canDrag ? 'cursor-crosshair touch-none' : ''
      }`}
      role="img"
      aria-label="Схема лінійної перспективи"
      {...bindPointerDrag}
    >
      <rect x="8" y="8" width="284" height="96" rx="8" fill="var(--surface-alt)" stroke="var(--border)" strokeWidth="1.5" />
      <polygon points={`${vX},${hY} 54,104 246,104`} fill="var(--surface)" stroke="var(--border-hover)" strokeWidth="1.5" />
      <line x1="8" y1={hY} x2="292" y2={hY} stroke="var(--accent)" strokeWidth="1.8" strokeDasharray="5 3" />
      <line x1="16" y1="14" x2={vX} y2={hY} stroke="var(--hl-border)" strokeWidth="1.1" strokeDasharray="3 3" />
      <line x1="284" y1="14" x2={vX} y2={hY} stroke="var(--hl-border)" strokeWidth="1.1" strokeDasharray="3 3" />
      {canDrag && <circle cx={vX} cy={hY} r="18" fill="transparent" />}
      <circle cx={vX} cy={hY} r={canDrag ? 6 : 5} fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.5" />
      <text
        x={Math.max(86, Math.min(214, vX))}
        y={Math.max(18, hY - 8)}
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="800"
        fill="var(--primary-dark)"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        Горизонт {hPct}% · Точка сходу F ({vPct}%)
      </text>
    </svg>
  );
};

export const LANGUAGE_AND_ARTS_INLINE_WIDGETS: Record<string, WidgetDefinition> = {
  morpheme_builder: {
    type: 'morpheme_builder',
    label: 'Морфемний розбір слова',
    category: 'subject',
    render: (args) => (
      <MorphemeBuilder
        partsRaw={strArg(args, ['parts'], 'prefix:при|root:кордон|suffix:н|ending:ий', 0)}
      />
    ),
  },
  music_rhythm: {
    type: 'music_rhythm',
    label: 'Схема музичного ритму і такту',
    category: 'subject',
    render: (args, ov) => {
      const patternRaw = strArg(args, ['pattern'], '2|1|0|1', 0);
      const bpm = numArg(args, ov, ['bpm', 'tempo'], 96, 1);
      return <MusicRhythmInlineWidget patternRaw={patternRaw} bpm={bpm} />;
    },
    getSliders: (args) => [
      { key: 'bpm', label: 'Темп (уд/хв)', unit: 'bpm', min: 60, max: 140, step: 4, defaultValue: numArg(args, {}, ['bpm', 'tempo'], 96, 1) },
    ],
    getLiveSummary: (args, ov) => {
      const bpm = numArg(args, ov, ['bpm', 'tempo'], 96, 1);
      const secPerBeat = (60 / Math.max(40, bpm)).toFixed(2);
      return `За темпу ${bpm} уд/хв кожна доля звучить приблизно ${secPerBeat} с (${bpm < 80 ? 'повільний ларго/адажіо' : bpm <= 112 ? 'помірний анданте/модерато' : 'жвавий алегро'}).`;
    },
  },
  perspective_guide: {
    type: 'perspective_guide',
    label: 'Схема лінійної перспективи',
    category: 'subject',
    render: (args, ov, opts) => {
      const hPct = Math.max(20, Math.min(80, numArg(args, ov, ['horizon', 'h'], 40, 0)));
      const vPct = Math.max(15, Math.min(85, numArg(args, ov, ['vanishing', 'f', 'v'], 50, 1)));
      return (
        <PerspectiveGuideSvg
          hPct={hPct}
          vPct={vPct}
          interactive={Boolean(opts?.interactive && opts?.onToggleOverride)}
          onChangeHorizon={(val) => opts?.onToggleOverride?.('horizon', val)}
          onChangeVanishing={(val) => opts?.onToggleOverride?.('vanishing', val)}
        />
      );
    },
    getSliders: (args) => [
      { key: 'horizon', label: 'Горизонт', unit: '%', min: 20, max: 80, step: 2, defaultValue: numArg(args, {}, ['horizon', 'h'], 40, 0) },
      { key: 'vanishing', label: 'Точка сходу F', unit: '%', min: 15, max: 85, step: 5, defaultValue: numArg(args, {}, ['vanishing', 'f', 'v'], 50, 1) },
    ],
    getLiveSummary: (args, ov) => {
      const hPct = numArg(args, ov, ['horizon', 'h'], 40, 0);
      return hPct <= 35
        ? 'Висока лінія горизонту створює панорамний «погляд з висоти пташиного польоту».'
        : hPct >= 65
        ? 'Низька лінія горизонту підкреслює висоту неба й монументальність об’єктів.'
        : 'Середня лінія горизонту відповідає природному рівню очей глядача.';
    },
  },
};
