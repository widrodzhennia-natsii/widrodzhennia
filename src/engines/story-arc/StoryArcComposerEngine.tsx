import React from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { DEFAULT_WORKS } from './presets';
import { useStoryArcState } from './useStoryArcState';
import { CharacterMapPanel, LiteraryDevicesPanel, PlotArcPanel } from './StoryArcPanels';
import type { StoryArcConfig } from './types';

export type {
  StoryArcMode,
  PlotStageId,
  RelationTypeId,
  LiteraryDeviceId,
  StoryEpisodeItem,
  StoryCharacterNode,
  StoryCharacterRelation,
  StoryExcerptItem,
  StoryArcConfig,
} from './types';

export const StoryArcComposerEngine: React.FC<EngineProps<StoryArcConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  onHintRequest,
  isReadOnly = false,
}) => {
  const state = useStoryArcState({
    config,
    isReadOnly,
    onStateChange,
    onSubmitAnswer,
    onWrongAttempt: (attempt) => onWrongAttempt?.(attempt),
  });

  const { activeMode, setActiveMode, lockedMode } = state;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        <span>
          {config.instruction ||
            (activeMode === 'character_map'
              ? '🕸️ Дослідіть карту зв’язків між персонажами твору та визначте характер кожного стосунку (союз, конфлікт, наставництво, родина).'
              : activeMode === 'literary_devices'
              ? '✨ Прочитайте художні уривки й визначте, який образний засіб у них використано (епітет, порівняння, метафора, уособлення).'
              : '📈 Розташуйте ключові епізоди твору на композиційній дузі (Експозиція → Зав’язка → Розвиток дії → Кульмінація → Розв’язка).')}
        </span>
        {onHintRequest && (
          <Button type="button" size="sm" variant="outline" onClick={onHintRequest}>
            💡 Підказка
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        {!lockedMode && (
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            <Button
              type="button"
              size="sm"
              variant={activeMode === 'plot_arc' ? 'accent' : 'outline'}
              onClick={() => {
                setActiveMode('plot_arc');
                state.setFeedback(null);
              }}
            >
              📈 Композиційна дуга
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeMode === 'character_map' ? 'accent' : 'outline'}
              onClick={() => {
                setActiveMode('character_map');
                state.setFeedback(null);
              }}
            >
              🕸️ Карта персонажів
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeMode === 'literary_devices' ? 'accent' : 'outline'}
              onClick={() => {
                setActiveMode('literary_devices');
                state.setFeedback(null);
              }}
            >
              ✨ Художні засоби
            </Button>
          </div>
        )}

        {activeMode !== 'literary_devices' && !state.hasCustomEpisodes && !state.hasCustomChars && !isReadOnly && (
          <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
            {DEFAULT_WORKS.map((w, idx) => (
              <Button
                key={w.id}
                type="button"
                size="sm"
                variant={state.workIdx === idx ? 'accent' : 'outline'}
                onClick={() => state.setWorkIdx(idx)}
              >
                {w.title}
              </Button>
            ))}
          </div>
        )}
      </div>

      {activeMode !== 'literary_devices' && (
        <SafeCanvasStage
          mobileHint={
            activeMode === 'plot_arc'
              ? `${Object.keys(state.stageAssignments).length}/5 етапів заповнено`
              : `${state.characters.length} героїв · ${state.relations.length} зв’язків`
          }
          liveDescription={
            activeMode === 'plot_arc'
              ? `Композиційна дуга сюжету: призначено ${Object.keys(state.stageAssignments).length} із 5 сюжетних етапів.`
              : `Карта персонажів: ${state.characters.length} героїв і ${state.relations.length} зв’язків між ними.`
          }
          mobileFullHelp="Натисніть на вершину сюжетної дуги на графіку (або на кнопку етапу нижче), потім оберіть відповідний епізод із переліку. У карті персонажів натисніть на вузол зв’язку між героями, щоб задати його тип."
        >
          <canvas
            ref={state.canvasRef}
            width={520}
            height={250}
            onClick={state.handleCanvasClick}
            className="w-full max-w-full h-auto block bg-[var(--surface)] cursor-pointer"
            aria-label="Інтерактивна композиційна дуга твору та карта зв’язків персонажів"
          />
        </SafeCanvasStage>
      )}

      {activeMode === 'plot_arc' ? (
        <PlotArcPanel
          isReadOnly={isReadOnly}
          episodes={state.episodes}
          stageAssignments={state.stageAssignments}
          selectedStage={state.selectedStage}
          assignedEpisodeIds={state.assignedEpisodeIds}
          onSelectStage={state.setSelectedStage}
          onAssignEpisode={state.assignEpisodeToStage}
          onClearStage={state.clearStage}
        />
      ) : activeMode === 'literary_devices' ? (
        <LiteraryDevicesPanel
          isReadOnly={isReadOnly}
          excerpts={state.excerpts}
          deviceChoices={state.deviceChoices}
          onSelectDevice={state.handleSelectDevice}
        />
      ) : (
        <CharacterMapPanel
          isReadOnly={isReadOnly}
          characters={state.characters}
          relations={state.relations}
          relationChoices={state.relationChoices}
          selectedRelationId={state.selectedRelationId}
          onSelectRelationId={state.setSelectedRelationId}
          onSelectRelationType={state.handleSelectRelationType}
        />
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 max-w-full">
          <Button type="button" size="md" variant="accent" onClick={state.evaluateVerify}>
            ✓ Перевірити аналіз твору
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
