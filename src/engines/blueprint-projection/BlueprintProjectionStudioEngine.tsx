import React from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useBlueprintProjectionState } from './useBlueprintProjectionState';
import {
  CuttingLayoutControlsPanel,
  ProjectionsControlsPanel,
} from './BlueprintProjectionControls';
import type { BlueprintProjectionConfig } from './types';

export type {
  BlueprintMode,
  PartProfile,
  CuttingOrientation,
  BlueprintProjectionConfig,
} from './types';

export const BlueprintProjectionStudioEngine: React.FC<EngineProps<BlueprintProjectionConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const state = useBlueprintProjectionState({
    config,
    onStateChange,
    onSubmitAnswer,
    onWrongAttempt: (attempt) => onWrongAttempt?.(attempt),
  });

  const { activeMode, setActiveMode, lockedMode } = state;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'cutting_layout'
            ? '✂️ Розрахуйте економний розкрій листа з урахуванням припуску на обробку та орієнтації деталей.'
            : '📐 Побудуйте деталь у трьох ортогональних проєкціях (вигляд спереду, зверху та зліва) і проконтролюйте розміри та невидимі лінії.')}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'projections' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('projections');
              state.setFeedback(null);
            }}
          >
            📐 Три проєкції креслення
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'cutting_layout' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('cutting_layout');
              state.setFeedback(null);
            }}
          >
            ✂️ Розкрій та припуски
          </Button>
        </div>
      )}

      <SafeCanvasStage
        onNarrowChange={state.setIsPortraitStage}
        mobileHint={
          activeMode === 'cutting_layout'
            ? `${state.cuttingResult.count} шт. · ККД ${state.cuttingResult.netEfficiencyPct}%`
            : `${state.lengthMm}×${state.depthMm}×${state.heightMm} мм · S=${state.frontAreaMm2} мм²`
        }
        liveDescription={
          activeMode === 'cutting_layout'
            ? `Карта розкрою: вміщується ${state.cuttingResult.count} заготовок, корисне використання матеріалу ${state.cuttingResult.netEfficiencyPct}%.`
            : `Технічне креслення у трьох проєкціях: довжина ${state.lengthMm} мм, глибина ${state.depthMm} мм, висота ${state.heightMm} мм, площа спереду ${state.frontAreaMm2} мм².`
        }
        mobileFullHelp="У режимі креслення змінюйте габарити L, W, H та тип вирізу — усі три ортогональні проєкції й невидимі штрихові лінії оновлюються автоматично. У режимі розкрою підбирайте припуск та поворот на 90° для зменшення відходів."
      >
        <canvas
          ref={state.canvasRef}
          width={520}
          height={state.isPortraitStage ? 360 : 310}
          className="w-full max-w-full h-auto block bg-[var(--surface)] touch-none"
          aria-label="Технічне креслення у трьох проєкціях та карта розкрою"
        />
      </SafeCanvasStage>

      {activeMode === 'projections' ? (
        <ProjectionsControlsPanel
          isReadOnly={isReadOnly}
          profile={state.profile}
          lengthMm={state.lengthMm}
          depthMm={state.depthMm}
          heightMm={state.heightMm}
          effectiveStepW={state.effectiveStepW}
          effectiveStepH={state.effectiveStepH}
          onSelectProfile={(p) => {
            state.setProfile(p);
            state.setFeedback(null);
            state.setIsSuccess(false);
          }}
          onChangeLength={state.setLengthMm}
          onChangeDepth={state.setDepthMm}
          onChangeHeight={state.setHeightMm}
          onChangeStepW={state.setStepWMm}
          onChangeStepH={state.setStepHMm}
        />
      ) : (
        <CuttingLayoutControlsPanel
          isReadOnly={isReadOnly}
          blankW={state.blankW}
          blankH={state.blankH}
          allowanceMm={state.allowanceMm}
          orientation={state.orientation}
          onChangeAllowance={state.setAllowanceMm}
          onChangeOrientation={state.setOrientation}
        />
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {activeMode === 'projections' && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={state.showDimensions ? 'accent' : 'outline'}
                  onClick={() => state.setShowDimensions((v) => !v)}
                >
                  {state.showDimensions ? '📏 Розміри: увімкн.' : '📏 Розміри: вимкн.'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={state.showIsometric ? 'accent' : 'outline'}
                  onClick={() => state.setShowIsometric((v) => !v)}
                >
                  {state.showIsometric ? '🧊 Ізометрія: так' : '🧊 Ізометрія: ні'}
                </Button>
              </>
            )}
          </div>
          <Button type="button" size="md" variant="accent" onClick={state.evaluateVerify}>
            ✓ Перевірити креслення
          </Button>
        </div>
      )}

      {state.feedback && (
        <div className={`status-panel ${state.isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {state.feedback}
        </div>
      )}
    </div>
  );
};
