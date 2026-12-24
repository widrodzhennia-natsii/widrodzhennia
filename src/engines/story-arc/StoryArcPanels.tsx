import React from 'react';
import { Button } from '../../components/ui/Button';
import { LITERARY_DEVICES, PLOT_STAGES, RELATION_META } from './presets';
import type {
  LiteraryDeviceId,
  PlotStageId,
  RelationTypeId,
  StoryCharacterNode,
  StoryCharacterRelation,
  StoryEpisodeItem,
  StoryExcerptItem,
} from './types';

interface PlotArcPanelProps {
  isReadOnly: boolean;
  episodes: StoryEpisodeItem[];
  stageAssignments: Partial<Record<PlotStageId, string>>;
  selectedStage: PlotStageId;
  assignedEpisodeIds: Set<string | undefined>;
  onSelectStage: (stageId: PlotStageId) => void;
  onAssignEpisode: (stageId: PlotStageId, episodeId: string) => void;
  onClearStage: (stageId: PlotStageId) => void;
}

export const PlotArcPanel: React.FC<PlotArcPanelProps> = ({
  isReadOnly,
  episodes,
  stageAssignments,
  selectedStage,
  assignedEpisodeIds,
  onSelectStage,
  onAssignEpisode,
  onClearStage,
}) => {
  const selectedStageMeta = PLOT_STAGES.find((s) => s.id === selectedStage) || PLOT_STAGES[0];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        {PLOT_STAGES.map((stage) => {
          const epId = stageAssignments[stage.id];
          const ep = episodes.find((e) => e.id === epId);
          const isSelected = selectedStage === stage.id;
          return (
            <div
              key={stage.id}
              onClick={() => onSelectStage(stage.id)}
              className={`p-2 rounded-[var(--radius-sm)] border text-xs cursor-pointer transition-colors ${
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--hl-bg)]'
                  : ep
                  ? 'border-[var(--ok-border)] bg-[var(--ok-bg)]'
                  : 'border-[var(--border)] bg-[var(--surface-alt)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-bold text-[var(--primary-dark)]">
                <span>{stage.shortLabel}</span>
                {ep && !isReadOnly && (
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onClearStage(stage.id);
                    }}
                    className="text-[var(--err-text)] px-1 hover:opacity-75 cursor-pointer"
                    aria-label={`Очистити ${stage.label}`}
                  >
                    ✕
                  </button>
                )}
              </div>
              <div className="mt-1 text-[11px] leading-snug text-[var(--text)]">
                {ep ? ep.title : <span className="text-[var(--text-muted)] italic">Оберіть епізод…</span>}
              </div>
            </div>
          );
        })}
      </div>

      {!isReadOnly && (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
          <div className="text-xs font-bold text-[var(--primary-dark)]">
            Етап «{selectedStageMeta.label}» — <span className="font-normal text-[var(--text-muted)]">{selectedStageMeta.desc}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {episodes.map((ep) => {
              const used = assignedEpisodeIds.has(ep.id);
              const isCurrent = stageAssignments[selectedStage] === ep.id;
              return (
                <Button
                  key={ep.id}
                  type="button"
                  size="sm"
                  variant={isCurrent ? 'accent' : used ? 'outline' : 'primary'}
                  onClick={() => onAssignEpisode(selectedStage, ep.id)}
                >
                  {used && !isCurrent ? `✓ ${ep.title}` : ep.title}
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface LiteraryDevicesPanelProps {
  isReadOnly: boolean;
  excerpts: StoryExcerptItem[];
  deviceChoices: Record<string, LiteraryDeviceId>;
  onSelectDevice: (excerptId: string, deviceId: LiteraryDeviceId) => void;
}

export const LiteraryDevicesPanel: React.FC<LiteraryDevicesPanelProps> = ({
  isReadOnly,
  excerpts,
  deviceChoices,
  onSelectDevice,
}) => (
  <div className="space-y-2.5">
    {excerpts.map((ex) => {
      const picked = deviceChoices[ex.id];
      return (
        <div
          key={ex.id}
          className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2"
        >
          <div className="text-sm font-semibold text-[var(--primary-dark)]">{ex.quote}</div>
          {ex.authorNote && <div className="text-[11px] text-[var(--text-muted)]">{ex.authorNote}</div>}
          <div className="flex flex-wrap gap-1.5">
            {LITERARY_DEVICES.map((dev) => (
              <Button
                key={dev.id}
                type="button"
                size="sm"
                disabled={isReadOnly}
                variant={picked === dev.id ? 'accent' : 'outline'}
                onClick={() => onSelectDevice(ex.id, dev.id)}
              >
                {dev.label}
              </Button>
            ))}
          </div>
        </div>
      );
    })}
  </div>
);

interface CharacterMapPanelProps {
  isReadOnly: boolean;
  characters: StoryCharacterNode[];
  relations: StoryCharacterRelation[];
  relationChoices: Record<string, RelationTypeId>;
  selectedRelationId: string;
  onSelectRelationId: (id: string) => void;
  onSelectRelationType: (relId: string, rt: RelationTypeId) => void;
}

export const CharacterMapPanel: React.FC<CharacterMapPanelProps> = ({
  isReadOnly,
  characters,
  relations,
  relationChoices,
  selectedRelationId,
  onSelectRelationId,
  onSelectRelationType,
}) => {
  const selectedRelation = relations.find((r) => r.id === selectedRelationId) || relations[0];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {relations.map((rel) => {
          const fromName = characters.find((c) => c.id === rel.fromId)?.name || rel.fromId;
          const toName = characters.find((c) => c.id === rel.toId)?.name || rel.toId;
          const chosen = relationChoices[rel.id];
          return (
            <Button
              key={rel.id}
              type="button"
              size="sm"
              variant={selectedRelationId === rel.id ? 'accent' : 'outline'}
              onClick={() => onSelectRelationId(rel.id)}
            >
              {fromName} ↔ {toName} {chosen ? `(${RELATION_META[chosen].glyph})` : ''}
            </Button>
          );
        })}
      </div>

      {selectedRelation && (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
          <div className="text-xs font-bold text-[var(--primary-dark)]">
            Зв’язок:{' '}
            {characters.find((c) => c.id === selectedRelation.fromId)?.name} ↔{' '}
            {characters.find((c) => c.id === selectedRelation.toId)?.name}
            {selectedRelation.note && (
              <span className="ml-2 font-normal text-[var(--text-muted)]">({selectedRelation.note})</span>
            )}
          </div>

          {selectedRelation.editable === false ? (
            <div className="text-xs text-[var(--text-muted)]">
              Заданий автором тип: <strong className="text-[var(--text)]">{RELATION_META[selectedRelation.expectedType].label}</strong>
            </div>
          ) : (
            !isReadOnly && (
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                {(Object.keys(RELATION_META) as RelationTypeId[]).map((rt) => (
                  <Button
                    key={rt}
                    type="button"
                    size="sm"
                    variant={relationChoices[selectedRelation.id] === rt ? 'accent' : 'outline'}
                    onClick={() => onSelectRelationType(selectedRelation.id, rt)}
                  >
                    {RELATION_META[rt].glyph} {RELATION_META[rt].label}
                  </Button>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
