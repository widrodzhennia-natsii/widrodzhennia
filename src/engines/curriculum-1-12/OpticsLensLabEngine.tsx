import React, { useEffect, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

export interface OpticsLensConfig {
  focalLengthCm?: number;
  objectDistanceCm?: number;
  targetImageDistCm?: number;
  lensType?: 'converging' | 'diverging';
  instruction?: string;
}

export const OpticsLensLabEngine: React.FC<EngineProps<OpticsLensConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const [lensType, setLensType] = useState<'converging' | 'diverging'>(config.lensType ?? 'converging');
  const [focalCm, setFocalCm] = useState(config.focalLengthCm ?? 20);
  const [objectDistCm, setObjectDistCm] = useState(config.objectDistanceCm ?? 40);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  useEffect(() => {
    setLensType(config.lensType ?? 'converging');
    setFocalCm(config.focalLengthCm ?? 20);
    setObjectDistCm(config.objectDistanceCm ?? 40);
    setFeedback(null);
    setIsCorrect(false);
  }, [config]);

  // Thin lens formula: 1/f = 1/F - 1/d  -> f = (F * d) / (d - F)
  const signedF = lensType === 'converging' ? focalCm : -focalCm;
  const denom = objectDistCm - signedF;
  const imageDistCm = Math.abs(denom) < 0.001 ? Infinity : (signedF * objectDistCm) / denom;
  const magnification = Number.isFinite(imageDistCm) ? Math.abs(imageDistCm / objectDistCm) : 0;

  useEffect(() => {
    onStateChange?.({ lensType, focalCm, objectDistCm, imageDistCm });
  }, [lensType, focalCm, objectDistCm, imageDistCm, onStateChange]);

  const targetImageDist = config.targetImageDistCm ?? 40;

  const handleCheck = () => {
    if (Number.isFinite(imageDistCm) && Math.abs(imageDistCm - targetImageDist) <= 3) {
      setIsCorrect(true);
      setFeedback(
        `✅ Фокусування точне! Зображення на відстані f = ${imageDistCm.toFixed(1)} см, збільшення Γ = ${magnification.toFixed(2)}×.`
      );
      onSubmitAnswer?.(Number(imageDistCm.toFixed(1)));
    } else {
      setIsCorrect(false);
      setFeedback(
        `🔬 Зараз f = ${
          Number.isFinite(imageDistCm) ? `${imageDistCm.toFixed(1)} см` : '∞ (паралельний пучок)'
        }. Підберіть d та F, щоб отримати f ≈ ${targetImageDist} см.`
      );
    }
  };

  // Map optical coordinates to SVG (center lens x=180, optical axis dynamic for portrait)
  const scale = 2.0; // 1 cm -> 2 px
  const svgH = isPortraitStage ? 230 : 180;
  const lensX = 180;
  const axisY = Math.round(svgH / 2);
  const objX = Math.max(24, Math.min(lensX - 10, lensX - objectDistCm * scale));
  const objH = 26;
  const fLeftX = Math.max(18, lensX - focalCm * scale);
  const fRightX = Math.min(342, lensX + focalCm * scale);
  const imgX = Number.isFinite(imageDistCm)
    ? Math.max(20, Math.min(340, lensX + imageDistCm * scale))
    : 340;
  const imgH = Number.isFinite(imageDistCm)
    ? Math.min(svgH * 0.34, objH * magnification) * (imageDistCm > 0 ? 1 : -1)
    : objH;

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          `🔦 Використовуючи формулу тонкої лінзи (1/F = 1/d + 1/f), налаштуйте F і відстань предмета d, щоб отримати зображення на відстані f ≈ ${targetImageDist} см.`}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={lensType === 'converging' ? 'primary' : 'outline'}
            disabled={isReadOnly}
            onClick={() => setLensType('converging')}
          >
            🔍 Збиральна (+F)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={lensType === 'diverging' ? 'primary' : 'outline'}
            disabled={isReadOnly}
            onClick={() => setLensType('diverging')}
          >
            🪞 Розсіювальна (−F)
          </Button>
        </div>
        <span className="font-mono text-xs font-black text-[var(--primary-dark)] tabular-nums">
          f = {Number.isFinite(imageDistCm) ? `${imageDistCm.toFixed(1)} см` : '∞'} · Γ = {magnification.toFixed(2)}×
        </span>
      </div>

      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        expandTitle="Оптика тонкої лінзи"
        mobileHint="Змінюйте фокус F та відстань d"
        liveDescription={`Лінза ${lensType === 'converging' ? 'збиральна' : 'розсіювальна'}, F=${focalCm} см, d=${objectDistCm} см, зображення f=${Number.isFinite(imageDistCm) ? `${imageDistCm.toFixed(1)} см` : 'нескінченність'}`}
        reserveOverlaySpace
        overlaySlot={
          feedback ? (
            <div
              className={`p-3 rounded-[var(--radius-md)] border text-xs font-bold ${
                isCorrect
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              }`}
            >
              {feedback}
            </div>
          ) : undefined
        }
      >
        <div className="p-2 sm:p-3 flex justify-center bg-[var(--surface)]">
          <svg viewBox={`0 0 360 ${svgH}`} className="w-full max-w-[460px] h-auto" role="img" aria-label="Побудова променів у лінзі">
            {/* Optical axis */}
            <line x1="12" y1={axisY} x2="348" y2={axisY} stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />

            {/* Focal points */}
            <circle cx={fLeftX} cy={axisY} r="3.5" fill="var(--text)" />
            <text x={fLeftX} y={axisY + 16} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-muted)">F</text>
            <circle cx={fRightX} cy={axisY} r="3.5" fill="var(--text)" />
            <text x={fRightX} y={axisY + 16} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-muted)">F</text>

            {/* Lens */}
            <line x1={lensX} y1="26" x2={lensX} y2={svgH - 22} stroke="var(--primary-dark)" strokeWidth="3.5" />
            <text x={lensX} y="18" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--primary-dark)">
              {lensType === 'converging' ? '▲▼' : '▼▲'}
            </text>

            {/* Object arrow */}
            <line x1={objX} y1={axisY} x2={objX} y2={axisY - objH} stroke="var(--text)" strokeWidth="3" />
            <circle cx={objX} cy={axisY - objH} r="3.5" fill="var(--text)" />
            <text x={objX} y={axisY + 17} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">d={objectDistCm}</text>

            {/* Principal rays */}
            <line x1={objX} y1={axisY - objH} x2={lensX} y2={axisY - objH} stroke="var(--accent)" strokeWidth="2" />
            <line x1={lensX} y1={axisY - objH} x2={imgX} y2={axisY + imgH} stroke="var(--accent)" strokeWidth="2" />
            <line x1={objX} y1={axisY - objH} x2={imgX} y2={axisY + imgH} stroke="var(--ok-border)" strokeWidth="1.5" strokeDasharray="3 2" />

            {/* Image arrow */}
            {Number.isFinite(imageDistCm) && (
              <>
                <line
                  x1={imgX}
                  y1={axisY}
                  x2={imgX}
                  y2={axisY + imgH}
                  stroke="var(--accent)"
                  strokeWidth="3"
                  strokeDasharray={imageDistCm < 0 ? '4 2' : undefined}
                />
                <circle cx={imgX} cy={axisY + imgH} r="3.5" fill="var(--accent)" />
              </>
            )}
          </svg>
        </div>
      </SafeCanvasStage>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <PrecisionRangeControl
          label="Фокусна відстань (|F|)"
          value={focalCm}
          min={5}
          max={50}
          step={1}
          fineStep={0.5}
          allowDecimals
          unit="см"
          disabled={isReadOnly}
          onChange={setFocalCm}
        />

        <PrecisionRangeControl
          label="Відстань до предмета (d)"
          value={objectDistCm}
          min={5}
          max={100}
          step={1}
          fineStep={0.5}
          allowDecimals
          unit="см"
          disabled={isReadOnly}
          onChange={setObjectDistCm}
        />
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="accent" size="md" disabled={isReadOnly} onClick={handleCheck}>
          ✓ Зафіксувати фокус
        </Button>
      </div>
    </div>
  );
};
