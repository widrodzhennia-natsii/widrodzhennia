import React, { useEffect, useId, useRef, useState } from 'react';
import {
  MicroComicEmote,
  MicroComicKeyframe,
  MicroComicSceneSpec,
} from '../../core/contracts/microFeed.contract';
import { speechAudio } from '../../core/audio/formant-synth';
import { Button } from '../../components/ui/Button';

interface MicroFeedComicSceneProps {
  scene: MicroComicSceneSpec;
  uniqueKey: string;
  isActive: boolean;
  isPaused: boolean;
  isMuted: boolean;
  calmMotion: boolean;
  onUserInteract?: () => void;
  onStepSelect?: (keyframe: MicroComicKeyframe, index: number) => void;
  onExportClick?: () => void;
}

const EMOTE_GLYPHS: Record<MicroComicEmote, string> = {
  idea: '💡',
  sweat: '💧',
  question: '❓',
  joy: '✨',
};

export const MicroFeedComicScene: React.FC<MicroFeedComicSceneProps> = ({
  scene,
  uniqueKey,
  isActive,
  isPaused,
  isMuted,
  calmMotion,
  onUserInteract,
  onStepSelect,
  onExportClick,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const safeId = `${uniqueKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-18)}_${uid}`;
  const keyframes = scene.keyframes;

  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(!calmMotion);
  const [typedBubble, setTypedBubble] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const currentKf = keyframes[stepIdx] || keyframes[0];
  const activeEmote = currentKf?.emote || scene.defaultEmote;
  const shouldAnimate = autoPlay && isActive && !isPaused && !calmMotion && keyframes.length > 1;

  const typingTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  // Sync autoPlay if calmMotion changes
  useEffect(() => {
    if (calmMotion) {
      setAutoPlay(false);
    }
  }, [calmMotion]);

  // Reset to frame 0 when slide becomes active
  useEffect(() => {
    setStepIdx(0);
  }, [uniqueKey, isActive]);

  // Step timeline automatically when active and playing
  useEffect(() => {
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (!shouldAnimate || !currentKf) return;

    const waitMs = Math.max(1800, currentKf.durationMs || 2600);
    advanceTimerRef.current = window.setTimeout(() => {
      setStepIdx((prev) => (prev + 1) % keyframes.length);
    }, waitMs);

    return () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    };
  }, [shouldAnimate, stepIdx, currentKf, keyframes.length]);

  // Typewriter speech bubble + subtle character formant murmuring
  useEffect(() => {
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    const fullText = currentKf?.bubbleText || '';
    if (!isActive || calmMotion || !autoPlay) {
      setTypedBubble(fullText);
      setIsSpeaking(false);
      speechAudio.stop();
      return;
    }

    setTypedBubble('');
    setIsSpeaking(true);
    let idx = 0;

    const tickChar = () => {
      if (idx < fullText.length) {
        const ch = fullText.charAt(idx);
        setTypedBubble(fullText.slice(0, idx + 1));
        if (!isMuted && idx % 3 === 0 && /[а-яА-ЯіІїЇєЄґҐa-zA-Z0-9]/.test(ch)) {
          speechAudio.playSyllable(ch, scene.speaker, activeEmote);
        }
        idx += 1;
        const stepDelay = /[.,!?—]/.test(ch) ? 70 : 24;
        typingTimerRef.current = window.setTimeout(tickChar, stepDelay);
      } else {
        setIsSpeaking(false);
      }
    };

    typingTimerRef.current = window.setTimeout(tickChar, 30);

    return () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      setIsSpeaking(false);
      speechAudio.stop();
    };
  }, [currentKf?.bubbleText, isActive, calmMotion, autoPlay, isMuted, scene.speaker, activeEmote]);

  if (!currentKf) return null;

  const renderVisualSvg = () => {
    if (scene.sceneType === 'angle_humor') {
      const deg = Math.max(10, Math.min(175, currentKf.paramValue));
      const rad = (deg * Math.PI) / 180;
      const cx = 110;
      const cy = 92;
      const r = 68;
      const x2 = cx + r * Math.cos(rad);
      const y2 = cy - r * Math.sin(rad);
      const arcR = 26;
      const ax2 = cx + arcR * Math.cos(rad);
      const ay2 = cy - arcR * Math.sin(rad);
      const isObtuse = deg > 90;
      const isRight = Math.abs(deg - 90) <= 2;
      const rayStroke = isObtuse
        ? 'var(--accent)'
        : isRight
        ? 'var(--ok-border)'
        : 'var(--primary-dark)';

      return (
        <svg
          id={`comic_svg_${safeId}`}
          viewBox="0 0 220 112"
          className="w-full h-auto max-h-[112px] sm:max-h-[128px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
          role="img"
          aria-label={`Схема кута ${deg} градусів: ${currentKf.label}`}
        >
          {/* Baseline ray */}
          <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="var(--text)" strokeWidth="2.5" strokeLinecap="round" />
          {/* Protractor faint semicircle */}
          <path
            d={`M ${cx - r * 0.72} ${cy} A ${r * 0.72} ${r * 0.72} 0 0 1 ${cx + r * 0.72} ${cy}`}
            fill="none"
            stroke="var(--border)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          {/* Angle sector arc */}
          {isRight ? (
            <path
              d={`M ${cx + 18} ${cy} L ${cx + 18} ${cy - 18} L ${cx} ${cy - 18}`}
              fill="var(--hl-bg)"
              stroke="var(--ok-border)"
              strokeWidth="2"
            />
          ) : (
            <path
              d={`M ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 0 0 ${ax2.toFixed(1)} ${ay2.toFixed(1)} L ${cx} ${cy} Z`}
              fill="var(--hl-bg)"
              stroke={rayStroke}
              strokeWidth="2"
            />
          )}
          {/* Dynamic rotating ray */}
          <line
            x1={cx}
            y1={cy}
            x2={x2.toFixed(1)}
            y2={y2.toFixed(1)}
            stroke={rayStroke}
            strokeWidth="3"
            strokeLinecap="round"
            style={{ transition: calmMotion ? 'none' : 'all 420ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
          <circle cx={cx} cy={cy} r="4" fill="var(--accent)" />
          <text x="16" y="24" fontSize="12" fontWeight="800" fill="var(--primary-dark)">
            {currentKf.label}
          </text>
          <text x="16" y="42" fontSize="13" fontWeight="800" fill="var(--accent)">
            {deg}{currentKf.unit}
          </text>
        </svg>
      );
    }

    // Pendulum / parameter oscillation SVG driven strictly by theme tokens
    const deg = Math.max(-45, Math.min(45, currentKf.paramValue));
    const rad = (deg * Math.PI) / 180;
    const pivotX = 110;
    const pivotY = 14;
    const len = 72;
    const bobX = pivotX + len * Math.sin(rad);
    const bobY = pivotY + len * Math.cos(rad);

    return (
      <svg
        id={`comic_svg_${safeId}`}
        viewBox="0 0 220 112"
        className="w-full h-auto max-h-[112px] sm:max-h-[128px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
        role="img"
        aria-label={`Схема коливання: ${currentKf.label}, ${deg} градусів`}
      >
        <line x1="60" y1={pivotY} x2="160" y2={pivotY} stroke="var(--border)" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M 70 76 Q 110 96 150 76"
          fill="none"
          stroke="var(--border)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <line
          x1={pivotX}
          y1={pivotY}
          x2={bobX.toFixed(1)}
          y2={bobY.toFixed(1)}
          stroke="var(--text)"
          strokeWidth="2"
          style={{ transition: calmMotion ? 'none' : 'all 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
        <circle
          cx={bobX.toFixed(1)}
          cy={bobY.toFixed(1)}
          r="10"
          fill={deg === 0 ? 'var(--ok-border)' : 'var(--accent)'}
          stroke="var(--surface)"
          strokeWidth="2"
          style={{ transition: calmMotion ? 'none' : 'all 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
        <text x="14" y="34" fontSize="11" fontWeight="800" fill="var(--primary-dark)">
          {currentKf.label}
        </text>
        <text x="14" y="50" fontSize="12" fontWeight="800" fill="var(--accent)">
          {deg}{currentKf.unit}
        </text>
      </svg>
    );
  };

  return (
    <div
      id={`comic_scene_${safeId}`}
      className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 sm:p-3 space-y-2 min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="text-xs font-extrabold text-[var(--primary-dark)] truncate">
          {scene.speaker} · <span className="tabular-nums text-[var(--accent)]">{currentKf.paramLabel}: {currentKf.paramValue}{currentKf.unit}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {!calmMotion && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onUserInteract?.();
                setAutoPlay((v) => !v);
              }}
              className="!min-h-[30px] !py-0.5 !px-2 text-[11px]"
              aria-label={autoPlay ? 'Зупинити сценку' : 'Відтворити сценку'}
            >
              {autoPlay ? '⏸ Сцена' : '▶ Авторух'}
            </Button>
          )}
          {onExportClick && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onUserInteract?.();
                onExportClick();
              }}
              className="!min-h-[30px] !py-0.5 !px-2 text-[11px]"
              aria-label="Зберегти сценку як PNG, відео або GIF"
            >
              🎬 PNG / Відео
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-2.5 items-center min-w-0">
        {renderVisualSvg()}

        {/* Comic speech bubble + stationary sprite frame */}
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="relative shrink-0">
            <div className="dialogue-avatar-frame !w-12 !h-12 text-2xl">
              <span className={`dialogue-sprite-inner ${isSpeaking ? 'sprite-speaking' : ''}`}>
                {scene.avatar}
              </span>
            </div>
            {activeEmote && (
              <div className="emote-bubble-anchor emote-bubble-pop" aria-hidden="true">
                {EMOTE_GLYPHS[activeEmote]}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs sm:text-sm font-semibold leading-snug text-[var(--text)] grid">
            <span className="sr-only-summary">
              {scene.speaker} ({currentKf.label}): {currentKf.bubbleText}
            </span>
            <span
              className="col-start-1 row-start-1 invisible pointer-events-none select-none"
              aria-hidden="true"
            >
              {currentKf.bubbleText}
            </span>
            <span className="col-start-1 row-start-1" aria-hidden="true">
              {typedBubble}
              {isSpeaking && <span className="font-bold text-[var(--accent)]">|</span>}
            </span>
          </div>
        </div>
      </div>

      {/* Step selector tabs */}
      <div className="flex flex-wrap gap-1.5 min-w-0">
        {keyframes.map((kf, idx) => (
          <button
            key={`${safeId}_kf_${idx}`}
            type="button"
            onClick={() => {
              onUserInteract?.();
              setAutoPlay(false);
              setStepIdx(idx);
              onStepSelect?.(kf, idx);
            }}
            className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              idx === stepIdx
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]'
            }`}
          >
            {kf.label} ({kf.paramValue}{kf.unit})
          </button>
        ))}
      </div>
    </div>
  );
};
