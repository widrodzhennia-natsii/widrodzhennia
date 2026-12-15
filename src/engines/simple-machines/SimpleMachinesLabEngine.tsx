import React, { useEffect, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { SvgHatchDefs, useWidgetHatchIds } from '../../components/widgets/SvgHatchDefs';

export type MachineTab = 'lever' | 'pulley' | 'inclined_plane';

export interface SimpleMachinesConfig {
  mode?: MachineTab | 'all';
  targetBalanced?: boolean;
  targetLoadN?: number;
  targetPulleyType?: 'fixed' | 'movable';
  maxRampEffortN?: number;
  instruction?: string;
}

export const SimpleMachinesLabEngine: React.FC<EngineProps<SimpleMachinesConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const hatchIds = useWidgetHatchIds();
  const mode = config.mode ?? 'all';
  const [activeTab, setActiveTab] = useState<MachineTab>(mode === 'all' ? 'lever' : mode);

  // Lever state (F1 * d1 = F2 * d2)
  const [f1, setF1] = useState(40);
  const [d1, setD1] = useState(3);
  const [f2, setF2] = useState(60);
  const [d2, setD2] = useState(1);

  // Pulley state
  const [pulleyType, setPulleyType] = useState<'fixed' | 'movable'>('fixed');
  const [pulleyLoadN, setPulleyLoadN] = useState(config.targetLoadN ?? 120);
  const liftHeightM = 2;

  // Inclined plane state
  const [rampLoadN, setRampLoadN] = useState(config.targetLoadN ?? 120);
  const [rampHeightM, setRampHeightM] = useState(2);
  const [rampLengthM, setRampLengthM] = useState(4);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  useEffect(() => {
    setActiveTab(mode === 'all' ? 'lever' : mode);
    if (config.targetLoadN !== undefined) {
      setPulleyLoadN(config.targetLoadN);
      setRampLoadN(config.targetLoadN);
    }
    setFeedback(null);
    setIsSuccess(false);
  }, [config, mode]);

  const momentLeft = Number((f1 * d1).toFixed(2));
  const momentRight = Number((f2 * d2).toFixed(2));
  const isLeverBalanced = Math.abs(momentLeft - momentRight) < 0.05;
  const tiltDeg = isLeverBalanced ? 0 : Math.max(-14, Math.min(14, (momentRight - momentLeft) / 14));

  const pulleyAdvantage = pulleyType === 'movable' ? 2 : 1;
  const pulleyEffortN = Number((pulleyLoadN / pulleyAdvantage).toFixed(2));
  const pulleyRopeM = liftHeightM * pulleyAdvantage;
  const pulleyWorkJ = Number((pulleyEffortN * pulleyRopeM).toFixed(2));

  const rampAdvantage = Number((rampLengthM / rampHeightM).toFixed(2));
  const rampEffortN = Number(((rampLoadN * rampHeightM) / rampLengthM).toFixed(1));
  const rampWorkJ = Number((rampLoadN * rampHeightM).toFixed(2));

  useEffect(() => {
    onStateChange?.({
      activeTab,
      isLeverBalanced,
      pulleyType,
      pulleyEffortN,
      rampEffortN,
      rampAdvantage,
    });
  }, [activeTab, isLeverBalanced, pulleyType, pulleyEffortN, rampEffortN, rampAdvantage, onStateChange]);

  const handleVerify = () => {
    if (activeTab === 'lever') {
      if (isLeverBalanced) {
        setIsSuccess(true);
        setFeedback(`✅ Рівновага досягнута! M₁ = ${f1}·${d1} = ${momentLeft} Н·м дорівнює M₂ = ${f2}·${d2} = ${momentRight} Н·м.`);
        onSubmitAnswer?.({ tab: 'lever', f1, d1, f2, d2, moment: momentLeft });
      } else {
        setIsSuccess(false);
        const hint = `Важіль ще не врівноважений: зліва ${momentLeft} Н·м, справа ${momentRight} Н·м. Підберіть силу або плече.`;
        setFeedback(`⚖️ ${hint}`);
        onWrongAttempt?.({
          signature: 'simple_machine_lever_unbalanced',
          expected: momentLeft,
          actual: momentRight,
          misconceptionHint: hint,
        });
      }
      return;
    }

    if (activeTab === 'pulley') {
      const targetOk = !config.targetPulleyType || pulleyType === config.targetPulleyType;
      if (pulleyType === 'movable' && targetOk) {
        setIsSuccess(true);
        setFeedback(`✅ Рухомий блок дає виграш у силі у 2 рази: F = ${pulleyEffortN} Н замість ${pulleyLoadN} Н, але мотузки треба витягнути вдвічі більше (${pulleyRopeM} м).`);
        onSubmitAnswer?.({ tab: 'pulley', pulleyType, pulleyEffortN, pulleyWorkJ });
      } else if (targetOk) {
        setIsSuccess(true);
        setFeedback(`✅ Нерухомий блок змінює лише напрям сили (виграш 1×): F = ${pulleyEffortN} Н. Перемкніть на рухомий блок, щоб порівняти виграш 2×.`);
        onSubmitAnswer?.({ tab: 'pulley', pulleyType, pulleyEffortN, pulleyWorkJ });
      } else {
        setIsSuccess(false);
        const hint = 'Оберіть рухомий блок, щоб зменшити силу тяжіння удвічі.';
        setFeedback(`⚙️ ${hint}`);
        onWrongAttempt?.({
          signature: 'simple_machine_pulley_mismatch',
          expected: config.targetPulleyType,
          actual: pulleyType,
          misconceptionHint: hint,
        });
      }
      return;
    }

    const maxEffort = config.maxRampEffortN ?? rampLoadN * 0.5;
    if (rampEffortN <= maxEffort) {
      setIsSuccess(true);
      setFeedback(`✅ Похила площина дає виграш у силі у ${rampAdvantage}× (F = ${rampEffortN} Н ≤ ${maxEffort} Н), а робота A = ${rampWorkJ} Дж не змінюється.`);
      onSubmitAnswer?.({ tab: 'inclined_plane', rampEffortN, rampAdvantage, rampWorkJ });
    } else {
      setIsSuccess(false);
      const hint = `Зараз сила тяги F = ${rampEffortN} Н. Збільште довжину схилу L або зменште висоту h, щоб F ≤ ${maxEffort} Н.`;
      setFeedback(`📐 ${hint}`);
      onWrongAttempt?.({
        signature: 'simple_machine_ramp_effort_high',
        expected: maxEffort,
        actual: rampEffortN,
        misconceptionHint: hint,
      });
    }
  };

  const leverShift = isPortraitStage ? 26 : 0;
  const pulleyShift = isPortraitStage ? 26 : 0;
  const rampShift = isPortraitStage ? 26 : 0;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          '⚙️ Дослідіть «золоте правило» механіки: скільки виграємо в силі — стільки ж програємо у відстані, а робота залишається однаковою.'}
      </div>

      {mode === 'all' && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button type="button" size="sm" variant={activeTab === 'lever' ? 'primary' : 'outline'} onClick={() => { setActiveTab('lever'); setFeedback(null); }}>
            ⚖️ Важіль
          </Button>
          <Button type="button" size="sm" variant={activeTab === 'pulley' ? 'primary' : 'outline'} onClick={() => { setActiveTab('pulley'); setFeedback(null); }}>
            🛞 Блоки (1× / 2×)
          </Button>
          <Button type="button" size="sm" variant={activeTab === 'inclined_plane' ? 'primary' : 'outline'} onClick={() => { setActiveTab('inclined_plane'); setFeedback(null); }}>
            📐 Похила площина
          </Button>
        </div>
      )}

      {activeTab === 'lever' && (
        <div className="p-2.5 sm:p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
          <SafeCanvasStage
            onNarrowChange={setIsPortraitStage}
            expandTitle="Симулятор важеля"
            mobileHint="Налаштуйте сили F₁, F₂ та плечі d₁, d₂"
            liveDescription={`Лівий момент ${momentLeft} Н·м, правий ${momentRight} Н·м`}
          >
            <svg
              viewBox={isPortraitStage ? '0 0 360 210' : '0 0 360 155'}
              className="w-full max-w-[460px] mx-auto block h-auto bg-[var(--bg)]"
              role="img"
              aria-label="Симулятор важеля"
            >
              <SvgHatchDefs ids={hatchIds} />
              <g transform={leverShift ? `translate(0, ${leverShift})` : undefined}>
                <polygon points="164,132 196,132 180,96" fill={`url(#${hatchIds.diagA})`} stroke="var(--text)" strokeWidth="2" />
                <g transform={`rotate(${tiltDeg} 180 94)`}>
                  <rect x="44" y="88" width="272" height="10" rx="4" fill={isLeverBalanced ? 'var(--ok-border)' : 'var(--accent)'} />
                  {/* Left load at distance d1 */}
                  <g transform={`translate(${180 - d1 * 32}, 0)`}>
                    <rect x="-22" y="52" width="44" height="34" rx="4" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="2" />
                    <text x="0" y="73" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--hl-text)">{f1} Н</text>
                  </g>
                  {/* Right load at distance d2 */}
                  <g transform={`translate(${180 + d2 * 32}, 0)`}>
                    <rect x="-22" y="52" width="44" height="34" rx="4" fill="var(--ok-bg)" stroke="var(--ok-border)" strokeWidth="2" />
                    <text x="0" y="73" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--ok-text)">{f2} Н</text>
                  </g>
                </g>
                <text x="180" y="22" textAnchor="middle" fontSize="12" fontWeight="900" fill={isLeverBalanced ? 'var(--ok-text)' : 'var(--text)'}>
                  {isLeverBalanced ? '⚖️ РІВНОВАГА (M₁ = M₂)' : momentLeft > momentRight ? '◀ ПЕРЕВАГА ЛІВОРУЧ' : '▶ ПЕРЕВАГА ПРАВОРУЧ'}
                </text>
              </g>
            </svg>
          </SafeCanvasStage>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] space-y-2">
              <PrecisionRangeControl
                label="Сила ліворуч F₁"
                value={f1}
                min={5}
                max={200}
                step={5}
                fineStep={1}
                unit="Н"
                disabled={isReadOnly}
                onChange={setF1}
                compact
              />
              <PrecisionRangeControl
                label="Плече d₁"
                value={d1}
                min={0.5}
                max={4}
                step={0.5}
                fineStep={0.1}
                allowDecimals
                unit="м"
                disabled={isReadOnly}
                onChange={setD1}
                compact
              />
            </div>
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] space-y-2">
              <PrecisionRangeControl
                label="Сила праворуч F₂"
                value={f2}
                min={5}
                max={200}
                step={5}
                fineStep={1}
                unit="Н"
                disabled={isReadOnly}
                onChange={setF2}
                compact
              />
              <PrecisionRangeControl
                label="Плече d₂"
                value={d2}
                min={0.5}
                max={4}
                step={0.5}
                fineStep={0.1}
                allowDecimals
                unit="м"
                disabled={isReadOnly}
                onChange={setD2}
                compact
              />
            </div>
          </div>
          <div className="text-xs font-mono text-center text-[var(--text-muted)]">
            M₁ = {f1} × {d1} = <strong>{momentLeft} Н·м</strong> · M₂ = {f2} × {d2} = <strong>{momentRight} Н·м</strong>
          </div>
        </div>
      )}

      {activeTab === 'pulley' && (
        <div className="p-3 sm:p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
            <Button type="button" size="sm" variant={pulleyType === 'fixed' ? 'primary' : 'outline'} disabled={isReadOnly} onClick={() => setPulleyType('fixed')}>
              Нерухомий блок (1×)
            </Button>
            <Button type="button" size="sm" variant={pulleyType === 'movable' ? 'primary' : 'outline'} disabled={isReadOnly} onClick={() => setPulleyType('movable')}>
              Рухомий блок (2×)
            </Button>
          </div>
          <SafeCanvasStage
            onNarrowChange={setIsPortraitStage}
            expandTitle="Система блоків"
            mobileHint="Порівнюйте нерухомий (1×) та рухомий (2×) блоки"
            liveDescription={`${pulleyType === 'fixed' ? 'Нерухомий' : 'Рухомий'} блок, вантаж ${pulleyLoadN} Н, сила ${pulleyEffortN} Н`}
          >
            <svg
              viewBox={isPortraitStage ? '0 0 340 205' : '0 0 340 155'}
              className="w-full max-w-[440px] mx-auto block h-auto bg-[var(--bg)]"
              role="img"
              aria-label="Блоки"
            >
              <SvgHatchDefs ids={hatchIds} />
              <g transform={pulleyShift ? `translate(0, ${pulleyShift})` : undefined}>
                <line x1="60" y1="16" x2="280" y2="16" stroke="var(--text)" strokeWidth="4" />
                {pulleyType === 'fixed' ? (
                  <>
                    <line x1="160" y1="16" x2="160" y2="52" stroke="var(--text)" strokeWidth="3" />
                    <circle cx="160" cy="52" r="22" fill={`url(#${hatchIds.dots})`} stroke="var(--accent)" strokeWidth="3" />
                    <line x1="138" y1="52" x2="138" y2="102" stroke="var(--text)" strokeWidth="2.5" />
                    <line x1="182" y1="52" x2="182" y2="112" stroke="var(--ok-border)" strokeWidth="2.5" strokeDasharray="4 2" />
                    <rect x="111" y="102" width="54" height="32" rx="4" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="2" />
                    <text x="138" y="122" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--hl-text)">{pulleyLoadN} Н</text>
                    <text x="216" y="96" fontSize="12" fontWeight="900" fill="var(--ok-text)">↓ F = {pulleyEffortN} Н</text>
                  </>
                ) : (
                  <>
                    <line x1="138" y1="16" x2="138" y2="68" stroke="var(--text)" strokeWidth="2.5" />
                    <line x1="182" y1="68" x2="182" y2="24" stroke="var(--ok-border)" strokeWidth="2.5" strokeDasharray="4 2" />
                    <circle cx="160" cy="68" r="22" fill={`url(#${hatchIds.diagB})`} stroke="var(--ok-border)" strokeWidth="3" />
                    <rect x="133" y="98" width="54" height="32" rx="4" fill="var(--hl-bg)" stroke="var(--hl-border)" strokeWidth="2" />
                    <text x="160" y="118" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--hl-text)">{pulleyLoadN} Н</text>
                    <text x="216" y="42" fontSize="12" fontWeight="900" fill="var(--ok-text)">↑ F = {pulleyEffortN} Н</text>
                  </>
                )}
              </g>
            </svg>
          </SafeCanvasStage>
          <PrecisionRangeControl
            label="Вага вантажу P"
            value={pulleyLoadN}
            min={10}
            max={300}
            step={10}
            fineStep={1}
            unit="Н"
            disabled={isReadOnly}
            onChange={setPulleyLoadN}
          />
          <div className="text-xs font-mono text-[var(--text-muted)] text-center">
            Виграш: <strong>{pulleyAdvantage}×</strong> · Потрібна сила F = <strong>{pulleyEffortN} Н</strong> · Довжина мотузки s = <strong>{pulleyRopeM} м</strong> · Робота A = <strong>{pulleyWorkJ} Дж</strong>
          </div>
        </div>
      )}

      {activeTab === 'inclined_plane' && (
        <div className="p-3 sm:p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <SafeCanvasStage
            onNarrowChange={setIsPortraitStage}
            expandTitle="Похила площина"
            mobileHint="Регулюйте висоту h та довжину схилу L"
            liveDescription={`Похила площина висотою ${rampHeightM} м, довжиною ${rampLengthM} м, сила тяги ${rampEffortN} Н`}
          >
            <svg
              viewBox={isPortraitStage ? '0 0 360 210' : '0 0 360 155'}
              className="w-full max-w-[460px] mx-auto block h-auto bg-[var(--bg)]"
              role="img"
              aria-label="Похила площина"
            >
              <SvgHatchDefs ids={hatchIds} />
              <g transform={rampShift ? `translate(0, ${rampShift})` : undefined}>
                <polygon points={`40,130 296,130 296,${130 - Math.min(105, rampHeightM * 22)}`} fill={`url(#${hatchIds.cross})`} stroke="var(--text)" strokeWidth="2.5" />
                <text x="304" y={130 - Math.min(105, rampHeightM * 22) * 0.5} fontSize="12" fontWeight="900" fill="var(--text)">h={rampHeightM}м</text>
                <text x="155" y="72" fontSize="12" fontWeight="900" fill="var(--primary-dark)">L={rampLengthM} м · F={rampEffortN} Н</text>
                <text x="165" y="148" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-muted)">Вантаж P = {rampLoadN} Н</text>
              </g>
            </svg>
          </SafeCanvasStage>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <PrecisionRangeControl
              label="Вага P"
              value={rampLoadN}
              min={10}
              max={300}
              step={10}
              fineStep={1}
              unit="Н"
              disabled={isReadOnly}
              onChange={setRampLoadN}
              compact
            />
            <PrecisionRangeControl
              label="Висота h"
              value={rampHeightM}
              min={0.5}
              max={4.5}
              step={0.5}
              fineStep={0.1}
              allowDecimals
              unit="м"
              disabled={isReadOnly}
              onChange={(nextH) => {
                setRampHeightM(nextH);
                if (rampLengthM < nextH) setRampLengthM(nextH);
              }}
              compact
            />
            <PrecisionRangeControl
              label="Довжина L"
              value={rampLengthM}
              min={1}
              max={10}
              step={0.5}
              fineStep={0.1}
              allowDecimals
              unit="м"
              disabled={isReadOnly}
              onChange={(nextL) => setRampLengthM(Math.max(rampHeightM, nextL))}
              compact
            />
          </div>
          <div className="text-xs font-mono text-[var(--text-muted)] text-center">
            F = P · h / L = <strong>{rampEffortN} Н</strong> · Виграш у силі: <strong>{rampAdvantage}×</strong> · Робота A = <strong>{rampWorkJ} Дж</strong>
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" variant="accent" size="md" onClick={handleVerify}>
            ✓ Перевірити механізм
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};
