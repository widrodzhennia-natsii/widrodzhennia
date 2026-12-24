import React, { useEffect, useState } from 'react';
import { normalizeNumericDecimalInput } from '../../../core/math/decimalNormalization';
import { Button } from '../../../components/ui/Button';
import { IndentedDiagramSvg } from '../../../core/diagrams/IndentedDiagramSvg';
import type { CoopMission } from '../coop.types';

interface CoopFamilyMissionPanelProps {
  pilotName: string;
  navigatorName: string;
  isRolesSwapped: boolean;
  effectiveNavigator: string;
  effectivePilot: string;
  coopMissions: CoopMission[];
  mission: CoopMission;
  activeMissionIndex: number;
  activeStepIndex: number;
  navigatorHintRevealed: boolean;
  completedStepIds: string[];
  completedMissionIds: string[];
  onSetPlayerNames: (pilot: string, navigator: string) => void;
  onSwapRoles: () => void;
  onSelectMission: (idx: number) => void;
  onSelectStep: (idx: number) => void;
  onToggleNavigatorHint: () => void;
  onMarkStepCompleted: (stepId: string, missionId: string, totalSteps: number) => boolean;
  onMissionCompleteReward: (mission: CoopMission) => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const CoopFamilyMissionPanel: React.FC<CoopFamilyMissionPanelProps> = ({
  pilotName,
  navigatorName,
  isRolesSwapped,
  effectiveNavigator,
  effectivePilot,
  coopMissions,
  mission,
  activeMissionIndex,
  activeStepIndex,
  navigatorHintRevealed,
  completedStepIds,
  completedMissionIds,
  onSetPlayerNames,
  onSwapRoles,
  onSelectMission,
  onSelectStep,
  onToggleNavigatorHint,
  onMarkStepCompleted,
  onMissionCompleteReward,
  onNotify,
}) => {
  const step = mission.steps[activeStepIndex] || mission.steps[0];
  const isCurrentStepDone = completedStepIds.includes(step.id);

  const [numericInput, setNumericInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [sliderValue, setSliderValue] = useState<number>(step.sliderConfig?.initial ?? 50);
  const [stepFeedback, setStepFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setNumericInput('');
    setSelectedChoice('');
    setSliderValue(step.sliderConfig?.initial ?? 50);
    setStepFeedback(null);
  }, [mission.id, step.id, step.sliderConfig?.initial]);

  const handleSubmitPilotAction = (e: React.FormEvent) => {
    e.preventDefault();

    let isCorrect = false;
    if (step.controlType === 'numeric') {
      const normalized = Number(normalizeNumericDecimalInput(numericInput));
      const expected = Number(step.expectedAnswer);
      const tol = step.tolerance ?? 0.01;
      isCorrect = Number.isFinite(normalized) && Math.abs(normalized - expected) <= tol;
    } else if (step.controlType === 'slider') {
      const expected = Number(step.expectedAnswer);
      const tol = step.tolerance ?? 0;
      isCorrect = Math.abs(sliderValue - expected) <= tol;
    } else {
      isCorrect = selectedChoice === String(step.expectedAnswer);
    }

    if (!isCorrect) {
      setStepFeedback({
        ok: false,
        text: `Спробуйте узгодити рішення ще раз: Штурман (${effectiveNavigator}) може перевірити умову або відкрити підказку.`,
      });
      return;
    }

    const missionJustCompleted = onMarkStepCompleted(step.id, mission.id, mission.steps.length);
    setStepFeedback({ ok: true, text: step.successReflection });

    if (missionJustCompleted) {
      onMissionCompleteReward(mission);
    } else {
      onNotify('Етап пройдено! Можете помінятися ролями й перейти до наступного кроку.', 'success');
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
              {isRolesSwapped ? '🧭 Зараз Штурман' : '🚀 Зараз Пілот'} (Учасник 1)
            </label>
            <input
              type="text"
              value={pilotName}
              onChange={(e) => onSetPlayerNames(e.target.value, navigatorName)}
              className="input-field py-1.5 text-xs w-full"
              placeholder="Ім’я першого гравця"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
              {isRolesSwapped ? '🚀 Зараз Пілот' : '🧭 Зараз Штурман'} (Учасник 2)
            </label>
            <input
              type="text"
              value={navigatorName}
              onChange={(e) => onSetPlayerNames(pilotName, e.target.value)}
              className="input-field py-1.5 text-xs w-full"
              placeholder="Ім’я другого гравця"
            />
          </div>
        </div>

        <Button type="button" size="sm" variant="accent" onClick={onSwapRoles} className="shrink-0">
          ⇄ Помінятися ролями
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {coopMissions.map((m, idx) => {
          const isDone = completedMissionIds.includes(m.id);
          return (
            <Button
              key={m.id}
              type="button"
              size="sm"
              variant={activeMissionIndex === idx ? 'primary' : 'outline'}
              onClick={() => onSelectMission(idx)}
            >
              {isDone ? '✓ ' : ''}
              {m.title}
            </Button>
          );
        })}
      </div>

      <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-sm text-[var(--primary-dark)]">{mission.title}</h3>
            <p className="text-xs text-[var(--text-muted)]">
              {mission.subjectLabel} · {mission.difficultyLabel} — {mission.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {mission.steps.map((st, sIdx) => {
              const stDone = completedStepIds.includes(st.id);
              return (
                <Button
                  key={st.id}
                  type="button"
                  size="sm"
                  variant={activeStepIndex === sIdx ? 'accent' : 'outline'}
                  onClick={() => onSelectStep(sIdx)}
                >
                  {stDone ? '✓ ' : ''}
                  Етап {sIdx + 1}
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <div className="card space-y-3 flex flex-col justify-between bg-[var(--surface)]">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <span className="font-extrabold text-xs sm:text-sm text-[var(--primary-dark)]">
                🧭 Зона Штурмана — {effectiveNavigator}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] text-[var(--hl-text)]">
                Карта та стратегія
              </span>
            </div>

            <div className="text-xs font-extrabold text-[var(--text)]">{step.title}</div>
            <p className="text-xs sm:text-sm leading-relaxed text-[var(--text)]">
              {step.navigatorBriefing}
            </p>

            {step.navigatorDiagram && (
              <IndentedDiagramSvg sourceText={step.navigatorDiagram} title="Навігаційна схема" />
            )}
          </div>

          <div className="pt-2 border-t border-[var(--border)] space-y-2">
            <Button type="button" size="sm" variant="outline" onClick={onToggleNavigatorHint}>
              {navigatorHintRevealed
                ? '🔽 Сховати підказку Штурмана'
                : '💡 Відкрити підказку для усного пояснення'}
            </Button>

            {navigatorHintRevealed && (
              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs leading-relaxed">
                <strong>Порада для {effectiveNavigator}:</strong> {step.navigatorStrategyHint}
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSubmitPilotAction}
          className="card space-y-3 flex flex-col justify-between bg-[var(--surface)]"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <span className="font-extrabold text-xs sm:text-sm text-[var(--primary-dark)]">
                🚀 Пульт Пілота — {effectivePilot}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)]">
                Керування дією
              </span>
            </div>

            <p className="text-xs sm:text-sm font-bold leading-relaxed text-[var(--text)]">
              {step.pilotPrompt}
            </p>

            {step.controlType === 'numeric' && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={numericInput}
                  onChange={(e) => setNumericInput(e.target.value)}
                  placeholder="Введіть число..."
                  className="input-field py-2 text-sm font-mono flex-1"
                />
                {step.unit && (
                  <span className="font-mono font-bold text-xs text-[var(--text-muted)]">
                    {step.unit}
                  </span>
                )}
              </div>
            )}

            {step.controlType === 'slider' && step.sliderConfig && (
              <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Поточне значення регулятора:</span>
                  <span className="font-mono text-base text-[var(--primary-dark)] tabular-nums">
                    {sliderValue} {step.sliderConfig.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={step.sliderConfig.min}
                  max={step.sliderConfig.max}
                  step={step.sliderConfig.step}
                  value={sliderValue}
                  onChange={(e) => setSliderValue(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
                <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                  <span>
                    {step.sliderConfig.min} {step.sliderConfig.unit}
                  </span>
                  <span>
                    {step.sliderConfig.max} {step.sliderConfig.unit}
                  </span>
                </div>
              </div>
            )}

            {step.controlType === 'choices' && step.options && (
              <div className="grid grid-cols-1 gap-2">
                {step.options.map((opt, idx) => (
                  <Button
                    key={opt}
                    type="button"
                    size="sm"
                    variant={selectedChoice === opt ? 'primary' : 'outline'}
                    onClick={() => setSelectedChoice(opt)}
                    className="justify-start text-left"
                  >
                    <span className="font-mono mr-1.5">{String.fromCharCode(65 + idx)}.</span>
                    <span>{opt}</span>
                  </Button>
                ))}
              </div>
            )}

            {stepFeedback && (
              <div
                className={`status-panel text-xs ${
                  stepFeedback.ok ? 'status-panel--success' : 'status-panel--warning'
                }`}
              >
                {stepFeedback.text}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            <Button type="submit" variant="primary" size="sm">
              ✅ Підтвердити маневр
            </Button>

            {isCurrentStepDone && activeStepIndex < mission.steps.length - 1 && (
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => onSelectStep(activeStepIndex + 1)}
              >
                Наступний етап →
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
