import React, { useState, useEffect, useMemo } from 'react';
import { EngineProps } from '../adapter';
import { soundEngine } from '../../services/soundEngineService';
import { Button } from '../../components/ui/Button';
import {
  ColorPerspectiveConfig,
  getSinglePigmentPreview,
  PIGMENTS,
  PigmentId,
  resolveColorMix,
  TARGET_COLOR_NAMES,
} from './pigmentColorModel';
import { PerspectiveSceneView, ShadingSceneView } from './PerspectiveCanvasScene';

export type { PigmentId, ColorPerspectiveConfig };

export const ColorPerspectiveStudioEngine: React.FC<EngineProps<ColorPerspectiveConfig>> = ({
  config,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const mode =
    config.mode === 'perspective' ? 'perspective' : config.mode === 'shading' ? 'shading' : 'color_mix';

  const configSignature = useMemo(() => JSON.stringify(config ?? {}), [config]);

  const availablePigments: PigmentId[] = useMemo(() => {
    if (Array.isArray(config.availablePigments) && config.availablePigments.length > 0) {
      return config.availablePigments.filter((p): p is PigmentId => p in PIGMENTS);
    }
    return ['yellow', 'red', 'blue', 'white', 'black'];
  }, [config.availablePigments]);

  const targetColorId = String(config.targetColor || 'green').toLowerCase();
  const targetColorLabel = TARGET_COLOR_NAMES[targetColorId] || targetColorId;

  const targetHorizon = Math.max(20, Math.min(80, Number(config.targetHorizon ?? 38)));
  const targetVanishing = Math.max(15, Math.min(85, Number(config.targetVanishing ?? 50)));
  const tolerance = Math.max(3, Number(config.tolerance ?? 8));

  const targetLightAngle = Math.max(20, Math.min(160, Number(config.targetLightAngle ?? 40)));
  const toleranceAngle = Math.max(8, Number(config.toleranceAngle ?? 18));

  const [pickedPigments, setPickedPigments] = useState<PigmentId[]>([]);
  const [horizonPct, setHorizonPct] = useState<number>(52);
  const [vanishingPct, setVanishingPct] = useState<number>(32);
  const [showGuidelines, setShowGuidelines] = useState<boolean>(true);
  const [lightAngle, setLightAngle] = useState<number>(90);
  const [hatchDensity, setHatchDensity] = useState<number>(3);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSolved, setIsSolved] = useState<boolean>(false);

  useEffect(() => {
    setPickedPigments([]);
    setHorizonPct(52);
    setVanishingPct(32);
    setLightAngle(90);
    setHatchDensity(3);
    setStatusMsg(null);
    setIsSolved(false);
  }, [configSignature]);

  const mixedResult = useMemo(() => {
    if (pickedPigments.length === 2) return resolveColorMix(pickedPigments[0], pickedPigments[1]);
    if (pickedPigments.length === 1) return getSinglePigmentPreview(pickedPigments[0]);
    return null;
  }, [pickedPigments]);

  const handlePickPigment = (pigmentId: PigmentId) => {
    if (isReadOnly || isSolved) return;
    soundEngine.playClick();
    setStatusMsg(null);
    setPickedPigments((prev) => (prev.length >= 2 ? [prev[1], pigmentId] : [...prev, pigmentId]));
  };

  const handleVerifyColorMix = () => {
    if (pickedPigments.length < 2 || !mixedResult) {
      soundEngine.playError();
      const hint = 'Оберіть дві фарби на палітрі, щоб утворити новий колір.';
      setStatusMsg(hint);
      onWrongAttempt?.({ signature: 'color_mix_incomplete', expected: 2, actual: pickedPigments.length, misconceptionHint: hint });
      return;
    }

    if (mixedResult.id === targetColorId) {
      soundEngine.playSuccess();
      setIsSolved(true);
      setStatusMsg(
        config.successMessage ||
          `🎨 Чудово! ${mixedResult.formula} — саме так утворюється ${mixedResult.name.toLowerCase()} колір.`
      );
      onSubmitAnswer?.(pickedPigments);
    } else {
      soundEngine.playError();
      const hint = `Утворився «${mixedResult.name}», а нам потрібен «${targetColorLabel}». Спробуйте іншу пару основних або ахроматичних фарб.`;
      setStatusMsg(hint);
      onWrongAttempt?.({ signature: 'color_mix_mismatch', expected: targetColorId, actual: mixedResult.id, misconceptionHint: hint });
    }
  };

  const handleVerifyPerspective = () => {
    const hDiff = Math.abs(horizonPct - targetHorizon);
    const vDiff = Math.abs(vanishingPct - targetVanishing);

    if (hDiff <= tolerance && vDiff <= tolerance) {
      soundEngine.playSuccess();
      setIsSolved(true);
      setStatusMsg(
        config.successMessage ||
          `📐 Точна лінійна перспектива! Горизонт (${horizonPct}%) і точка сходу F (${vanishingPct}%) утворюють гармонійний простір.`
      );
      onSubmitAnswer?.({ horizonPct, vanishingPct });
    } else {
      soundEngine.playError();
      const hints: string[] = [];
      if (hDiff > tolerance) {
        hints.push(
          horizonPct < targetHorizon
            ? `опустіть лінію горизонту нижче (орієнтир ~${targetHorizon}%)`
            : `підніміть лінію горизонту вище (орієнтир ~${targetHorizon}%)`
        );
      }
      if (vDiff > tolerance) {
        hints.push(
          vanishingPct < targetVanishing
            ? `змістіть точку сходу F правіше (~${targetVanishing}%)`
            : `змістіть точку сходу F лівіше (~${targetVanishing}%)`
        );
      }
      const msg = `Потрібне невелике коригування: ${hints.join(' та ')}.`;
      setStatusMsg(msg);
      onWrongAttempt?.({
        signature: 'perspective_mismatch',
        expected: { horizonPct: targetHorizon, vanishingPct: targetVanishing },
        actual: { horizonPct, vanishingPct },
        misconceptionHint: msg,
      });
    }
  };

  const handleVerifyShading = () => {
    const diff = Math.abs(lightAngle - targetLightAngle);
    if (diff <= toleranceAngle) {
      soundEngine.playSuccess();
      setIsSolved(true);
      setStatusMsg(
        config.successMessage ||
          `🕯️ Правильно! За кута освітлення ${lightAngle}° світло, півтінь та падаюча тінь розташовані фізично вірно.`
      );
      onSubmitAnswer?.({ lightAngle, hatchDensity });
    } else {
      soundEngine.playError();
      const msg =
        lightAngle < targetLightAngle
          ? `Джерело світла занадто ліворуч (${lightAngle}°). Перемістіть його трохи правіше (орієнтир ~${targetLightAngle}°).`
          : `Джерело світла занадто праворуч (${lightAngle}°). Перемістіть його лівіше (орієнтир ~${targetLightAngle}°).`;
      setStatusMsg(msg);
      onWrongAttempt?.({
        signature: 'shading_angle_mismatch',
        expected: targetLightAngle,
        actual: lightAngle,
        misconceptionHint: msg,
      });
    }
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3 text-[var(--text)]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--border)]">
        <div className="space-y-0.5 min-w-0 flex-prose-safe">
          <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide flex items-center gap-1.5">
            <span aria-hidden="true">{mode === 'color_mix' ? '🎨' : mode === 'perspective' ? '📐' : '🕯️'}</span>
            <span>
              {config.title ||
                (mode === 'color_mix'
                  ? 'Майстерня кольору Іттена'
                  : mode === 'perspective'
                  ? 'Студія лінійної перспективи'
                  : 'Лабораторія світлотіні та штриху')}
            </span>
          </h4>
          <p className="text-xs text-[var(--text-muted)] font-medium">
            {config.instruction ||
              (mode === 'color_mix'
                ? `Оберіть дві фарби на палітрі, щоб утворити колір: ${targetColorLabel}.`
                : mode === 'perspective'
                ? `Налаштуйте лінію горизонту (~${targetHorizon}%) та точку сходу F (~${targetVanishing}%).`
                : `Установіть кут падіння світла (~${targetLightAngle}°) та простежте за утворенням падаючої тіні.`)}
            {!isReadOnly && mode !== 'color_mix' && (
              <span className="font-semibold text-[var(--primary-dark)]">
                {mode === 'perspective'
                  ? ' · ✋ тягніть точку F прямо по сцені'
                  : ' · ✋ пересувайте сонце по дузі'}
              </span>
            )}
          </p>
        </div>

        <span className="surface-subtle px-2 py-0.5 rounded-[var(--radius-sm)] text-[11px] font-mono font-bold tabular-nums shrink-0">
          {mode === 'color_mix'
            ? `Ціль: ${targetColorLabel}`
            : mode === 'perspective'
            ? `H=${horizonPct}% · F=${vanishingPct}%`
            : `Кут світла: ${lightAngle}°`}
        </span>
      </div>

      {mode === 'color_mix' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            <div className="sm:col-span-5 p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] flex flex-col items-center justify-center gap-2.5 text-center">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <span className="px-2 py-1 rounded bg-[var(--surface)] border border-[var(--border)] min-w-[74px]">
                  {pickedPigments[0] ? PIGMENTS[pickedPigments[0]].name : 'Фарба 1'}
                </span>
                <span>+</span>
                <span className="px-2 py-1 rounded bg-[var(--surface)] border border-[var(--border)] min-w-[74px]">
                  {pickedPigments[1] ? PIGMENTS[pickedPigments[1]].name : 'Фарба 2'}
                </span>
              </div>
              <div
                className="w-24 h-24 rounded-full border-2 border-[var(--border-hover)] shadow-sm flex items-center justify-center transition-colors"
                style={{ background: mixedResult ? mixedResult.swatchHsl : 'var(--surface)' }}
              >
                {!mixedResult && <span className="text-xs font-bold text-[var(--text-muted)]">Палітра</span>}
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-extrabold text-[var(--primary-dark)]">{mixedResult ? mixedResult.name : 'Оберіть 2 фарби праворуч'}</div>
                <div className="text-[11px] font-medium text-[var(--text-muted)]">{mixedResult ? mixedResult.formula : 'Наприклад: Жовтий + Синій'}</div>
              </div>
            </div>

            <div className="sm:col-span-7 space-y-2">
              <span className="text-[11px] font-extrabold text-[var(--text-muted)] uppercase tracking-wide block">
                Доступні фарби (оберіть 2 для змішування):
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {availablePigments.map((pid) => {
                  const p = PIGMENTS[pid];
                  const pickCount = pickedPigments.filter((x) => x === pid).length;
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={isReadOnly || isSolved}
                      onClick={() => handlePickPigment(pid)}
                      className={`p-2.5 rounded-[var(--radius-sm)] border-2 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                        pickCount > 0
                          ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                          : 'bg-[var(--bg)] hover:bg-[var(--surface-hover)] border-[var(--border)] hover:border-[var(--accent)] text-[var(--text)]'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-[var(--radius-sm)] border border-[var(--border-hover)] shrink-0 flex items-center justify-center text-xs font-black"
                        style={{ backgroundColor: p.swatchHsl }}
                        aria-hidden="true"
                      >
                        <span className="px-1 rounded bg-[var(--surface)] text-[var(--text)] opacity-90 text-[10px]">{p.symbol}</span>
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{p.name}</div>
                        <div className="text-[10px] font-medium opacity-80 truncate">{p.tempLabel}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pickedPigments.length === 0 || isReadOnly || isSolved} onClick={() => { setPickedPigments([]); setStatusMsg(null); }}>
              ↺ Очистити палітру
            </Button>
            <Button type="button" variant="accent" disabled={isReadOnly || isSolved} onClick={handleVerifyColorMix}>
              ✓ Перевірити колір
            </Button>
          </div>
        </div>
      )}

      {mode === 'perspective' && (
        <PerspectiveSceneView
          horizonPct={horizonPct}
          vanishingPct={vanishingPct}
          showGuidelines={showGuidelines}
          isDisabled={isReadOnly || isSolved}
          onChangeHorizon={(val) => { setHorizonPct(val); setStatusMsg(null); }}
          onChangeVanishing={(val) => { setVanishingPct(val); setStatusMsg(null); }}
          onToggleGuidelines={() => setShowGuidelines((prev) => !prev)}
          onVerify={handleVerifyPerspective}
        />
      )}

      {mode === 'shading' && (
        <ShadingSceneView
          lightAngle={lightAngle}
          hatchDensity={hatchDensity}
          isDisabled={isReadOnly || isSolved}
          onChangeLightAngle={(val) => { setLightAngle(val); setStatusMsg(null); }}
          onChangeHatchDensity={setHatchDensity}
          onVerify={handleVerifyShading}
        />
      )}

      {statusMsg && (
        <div className={`status-panel ${isSolved ? 'status-panel--success' : 'status-panel--warning'}`}>
          {statusMsg}
        </div>
      )}
    </div>
  );
};
