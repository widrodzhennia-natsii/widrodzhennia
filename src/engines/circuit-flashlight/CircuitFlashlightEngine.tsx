import React, { useEffect, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import type { CircuitFlashlightConfig } from './circuitFlashlight.types';

export interface CircuitFlashlightEngineConfig extends Partial<CircuitFlashlightConfig> {
  sourceVoltage?: number;
  ledDropVoltage?: number;
  maxSafeCurrentMa?: number;
  targetCurrentMinMa?: number;
  targetCurrentMaxMa?: number;
  availableResistorsOhm?: number[];
  instruction?: string;
}

const DEFAULT_RESISTOR_PRESETS = [47, 100, 150, 220, 330, 470, 680, 1000];

export const CircuitFlashlightEngine: React.FC<EngineProps<CircuitFlashlightEngineConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const voltageV = config.voltageV ?? config.sourceVoltage ?? 3.7;
  const ledForwardV = config.ledForwardV ?? config.ledDropVoltage ?? 2.1;
  const targetMin = config.targetCurrentMinMa ?? 8;
  const targetMax = config.targetCurrentMaxMa ?? config.maxSafeCurrentMa ?? 20;
  const resistorPresets =
    Array.isArray(config.availableResistorsOhm) && config.availableResistorsOhm.length > 0
      ? config.availableResistorsOhm
      : DEFAULT_RESISTOR_PRESETS;

  const [isSwitchOn, setIsSwitchOn] = useState(true);
  const [resistorOhm, setResistorOhm] = useState(config.resistorOhm ?? resistorPresets[0] ?? 470);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  useEffect(() => {
    const nextPresets =
      Array.isArray(config.availableResistorsOhm) && config.availableResistorsOhm.length > 0
        ? config.availableResistorsOhm
        : DEFAULT_RESISTOR_PRESETS;
    setResistorOhm(config.resistorOhm ?? nextPresets[0] ?? 470);
    setIsSwitchOn(true);
    setFeedback(null);
  }, [config]);

  const netV = Math.max(0, voltageV - ledForwardV);
  const currentMa = isSwitchOn && resistorOhm > 0 ? (netV / resistorOhm) * 1000 : 0;
  const burnLimitMa = Math.max(25, targetMax + 5);
  const isBurnedOut = isSwitchOn && currentMa > burnLimitMa;
  const isUnderpowered = isSwitchOn && currentMa > 0 && currentMa < targetMin;
  const isOptimal = isSwitchOn && currentMa >= targetMin && currentMa <= targetMax;

  useEffect(() => {
    onStateChange?.({ isSwitchOn, resistorOhm, currentMa: Number(currentMa.toFixed(1)) });
  }, [isSwitchOn, resistorOhm, currentMa, onStateChange]);

  const handleSelectResistor = (ohm: number) => {
    if (isReadOnly) return;
    setResistorOhm(ohm);
    setFeedback(null);
  };

  const handleCheck = () => {
    if (!isSwitchOn) {
      const hint = 'Замкніть вимикач, щоб струм пішов у коло!';
      setFeedback(`⚠️ ${hint}`);
      onWrongAttempt?.({ signature: 'circuit_switch_open', expected: 'closed', actual: 'open', misconceptionHint: hint });
      return;
    }
    if (isBurnedOut) {
      const hint = `Струм ${currentMa.toFixed(1)} мА перевищує 25 мА — світлодіод згорів. Збільште опір резистора!`;
      setFeedback(`🔥 Перевантаження! ${hint}`);
      onWrongAttempt?.({ signature: 'circuit_overcurrent_burnout', expected: `${targetMin}-${targetMax}mA`, actual: Number(currentMa.toFixed(1)), misconceptionHint: hint });
      return;
    }
    if (isUnderpowered) {
      const hint = `Занадто слабкий струм (${currentMa.toFixed(1)} мА). Потрібно ${targetMin}–${targetMax} мА. Зменште опір резистора.`;
      setFeedback(`🕯️ ${hint}`);
      onWrongAttempt?.({ signature: 'circuit_underpowered', expected: `${targetMin}-${targetMax}mA`, actual: Number(currentMa.toFixed(1)), misconceptionHint: hint });
      return;
    }
    if (isOptimal) {
      setFeedback(
        `✅ Безпечне та яскраве світіння! Струм ${currentMa.toFixed(1)} мА при опорі ${resistorOhm} Ом.`
      );
      onSubmitAnswer?.(resistorOhm);
      return;
    }
    const hint = `Струм ${currentMa.toFixed(1)} мА занадто великий для оптимального діапазону ${targetMin}–${targetMax} мА. Підвищте опір.`;
    setFeedback(`⚡ ${hint}`);
    onWrongAttempt?.({ signature: 'circuit_high_current', expected: `${targetMin}-${targetMax}mA`, actual: Number(currentMa.toFixed(1)), misconceptionHint: hint });
  };

  const statusTone = !isSwitchOn
    ? 'var(--text-muted)'
    : isBurnedOut
    ? 'var(--err-border)'
    : isOptimal
    ? 'var(--ok-border)'
    : 'var(--hl-border)';

  const svgViewH = isPortraitStage ? 230 : 185;
  const yShift = isPortraitStage ? 22 : 2;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          `🔋 Доберіть резистор для Li-ion (${voltageV} В) та світлодіода (Vf = ${ledForwardV} В), щоб струм був у безпечному діапазоні ${targetMin}–${targetMax} мА (без перегріву > 25 мА).`}
      </div>

      {/* Interactive SVG Circuit Diagram inside SafeCanvasStage */}
      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        expandTitle="Електричне коло ліхтарика"
        mobileHint="Торкніться вимикача на схемі або підберіть резистор"
        liveDescription={`Вимикач ${isSwitchOn ? 'замкнено' : 'розімкнено'}, резистор ${resistorOhm} Ом, струм ${currentMa.toFixed(1)} мА`}
        reserveOverlaySpace
        overlaySlot={
          feedback ? (
            <div
              className={`p-3 rounded-[var(--radius-md)] border text-xs font-bold ${
                isOptimal
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : isBurnedOut
                  ? 'bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]'
                  : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              }`}
            >
              {feedback}
            </div>
          ) : undefined
        }
      >
        <div className="p-2 flex flex-col items-center bg-[var(--surface)]">
          <svg
            viewBox={`0 0 360 ${svgViewH}`}
            className="w-full max-w-[460px] h-auto"
            role="img"
            aria-label="Електричне коло ліхтарика"
          >
            <g transform={`translate(0, ${yShift})`}>
              {/* Outer loop wire */}
              <rect
                x="44"
                y="34"
                width="268"
                height="112"
                rx="12"
                fill="none"
                stroke={isSwitchOn && !isBurnedOut ? statusTone : 'var(--border)'}
                strokeWidth="3.5"
                strokeDasharray={isSwitchOn && !isBurnedOut ? '8 5' : undefined}
              />

              {/* Battery (Left side) */}
              <rect x="14" y="60" width="60" height="60" rx="8" fill="var(--surface-alt)" stroke="var(--text)" strokeWidth="2" />
              <text x="44" y="84" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">
                Li-ion
              </text>
              <text x="44" y="103" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--primary-dark)">
                {voltageV} В
              </text>

              {/* Switch (Top center-left, >=44px touch target) */}
              <g
                onClick={() => !isReadOnly && setIsSwitchOn((v) => !v)}
                className="cursor-pointer"
                role="button"
                aria-label="Перемкнути вимикач у колі"
              >
                <rect x="102" y="8" width="76" height="54" fill="transparent" />
                <rect x="108" y="18" width="64" height="32" rx="6" fill="var(--surface-alt)" stroke="var(--border)" strokeWidth="1.5" />
                <line
                  x1="120"
                  y1="34"
                  x2="160"
                  y2={isSwitchOn ? 34 : 21}
                  stroke="var(--text)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="120" cy="34" r="3.5" fill="var(--accent)" />
                <circle cx="160" cy="34" r="3.5" fill="var(--accent)" />
                <text x="140" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text-muted)">
                  {isSwitchOn ? 'УВІМК' : 'ВИМК'}
                </text>
              </g>

              {/* Resistor (Top center-right) */}
              <rect x="202" y="18" width="88" height="30" rx="4" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="2" />
              <text x="246" y="38" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--hl-text)">
                {resistorOhm} Ω
              </text>
              <text x="246" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text-muted)">
                Резистор R
              </text>

              {/* LED (Right side) */}
              <circle
                cx="312"
                cy="90"
                r="28"
                fill={isBurnedOut ? 'var(--err-bg)' : isOptimal ? 'var(--ok-bg)' : 'var(--surface-alt)'}
                stroke={statusTone}
                strokeWidth="2.5"
              />
              {isOptimal && (
                <circle cx="312" cy="90" r="35" fill="none" stroke="var(--ok-border)" strokeWidth="1.5" strokeDasharray="4 3" />
              )}
              <text x="312" y="88" textAnchor="middle" fontSize="16">
                {!isSwitchOn ? '⚫' : isBurnedOut ? '💥' : isOptimal ? '💡' : '🔆'}
              </text>
              <text x="312" y="107" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">
                {ledForwardV}В
              </text>

              {/* Ammeter formula readout at bottom wire */}
              <rect x="112" y="130" width="136" height="32" rx="8" fill="var(--surface-alt)" stroke={statusTone} strokeWidth="2" />
              <text x="180" y="150" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--text)">
                I = {currentMa.toFixed(1)} мА
              </text>
            </g>
          </svg>

          <div className="mt-1.5 text-xs font-mono text-[var(--text-muted)] text-center">
            Закон Ома: I = (U - Vf) / R = ({voltageV} - {ledForwardV}) / {resistorOhm} ≈ {currentMa.toFixed(1)} мА
          </div>
        </div>
      </SafeCanvasStage>

      {/* Controls */}
      <div className="space-y-3">
        <PrecisionRangeControl
          label="Опір резистора R (точний вибір або повзунок)"
          readoutSuffix={`Струм: ${currentMa.toFixed(1)} мА`}
          value={resistorOhm}
          min={10}
          max={2200}
          step={10}
          fineStep={1}
          allowDecimals={false}
          unit="Ω"
          disabled={isReadOnly}
          onChange={(val) => {
            setResistorOhm(val);
            setFeedback(null);
          }}
        />
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          {resistorPresets.map((ohm) => (
            <Button
              key={ohm}
              type="button"
              size="sm"
              variant={resistorOhm === ohm ? 'primary' : 'outline'}
              disabled={isReadOnly}
              onClick={() => handleSelectResistor(ohm)}
              className="font-mono text-xs px-2.5"
            >
              {ohm}Ω
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isReadOnly}
            onClick={() => setIsSwitchOn((v) => !v)}
          >
            {isSwitchOn ? '🔌 Розімкнути коло' : '⚡ Замкнути вимикач'}
          </Button>
          <Button type="button" variant="accent" size="md" disabled={isReadOnly} onClick={handleCheck}>
            ✓ Перевірити безпечний струм
          </Button>
        </div>
      </div>
    </div>
  );
};
