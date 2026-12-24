import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineWrongAttemptDetails } from '../../core/contracts/engine.contract';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { DEFAULT_EXCERPTS, DEFAULT_WORKS, PLOT_STAGES } from './presets';
import { computeCharCoords, computeStageCoords, drawStoryArcCanvas } from './storyArcCanvasRenderer';
import { verifyStoryArcState } from './storyArcVerify';
import type {
  LiteraryDeviceId,
  PlotStageId,
  RelationTypeId,
  StoryArcConfig,
  StoryArcMode,
} from './types';

interface UseStoryArcStateParams {
  config: StoryArcConfig;
  isReadOnly: boolean;
  onStateChange?: (state: unknown) => void;
  onSubmitAnswer?: (answer: unknown) => void;
  onWrongAttempt?: (attempt: EngineWrongAttemptDetails) => void;
}

export function useStoryArcState({
  config,
  isReadOnly,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
}: UseStoryArcStateParams) {
  const visualThemeKey = useVisualThemeKey();
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<StoryArcMode>(lockedMode || 'plot_arc');
  const [workIdx, setWorkIdx] = useState(0);

  const hasCustomEpisodes = Array.isArray(config.episodes) && config.episodes.length > 0;
  const hasCustomChars =
    Array.isArray(config.characters) &&
    config.characters.length >= 2 &&
    Array.isArray(config.relations) &&
    config.relations.length >= 1;

  const activePreset = DEFAULT_WORKS[workIdx] || DEFAULT_WORKS[0];

  const episodes = useMemo(() => {
    const src = hasCustomEpisodes ? config.episodes! : activePreset.episodes;
    if (src.length === 5) {
      return [src[2], src[0], src[4], src[1], src[3]];
    }
    return src;
  }, [hasCustomEpisodes, config.episodes, activePreset]);

  const characters = useMemo(
    () => (hasCustomChars ? config.characters! : activePreset.characters),
    [hasCustomChars, config.characters, activePreset]
  );

  const relations = useMemo(
    () => (hasCustomChars ? config.relations! : activePreset.relations),
    [hasCustomChars, config.relations, activePreset]
  );

  const excerpts = useMemo(
    () => (Array.isArray(config.excerpts) && config.excerpts.length > 0 ? config.excerpts : DEFAULT_EXCERPTS),
    [config.excerpts]
  );

  const [stageAssignments, setStageAssignments] = useState<Partial<Record<PlotStageId, string>>>({});
  const [selectedStage, setSelectedStage] = useState<PlotStageId>('exposition');
  const [relationChoices, setRelationChoices] = useState<Record<string, RelationTypeId>>({});
  const [selectedRelationId, setSelectedRelationId] = useState<string>('');
  const [deviceChoices, setDeviceChoices] = useState<Record<string, LiteraryDeviceId>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setStageAssignments({});
    setSelectedStage('exposition');
    const initRel: Record<string, RelationTypeId> = {};
    relations.forEach((rel) => {
      if (rel.editable === false) {
        initRel[rel.id] = rel.expectedType;
      }
    });
    setRelationChoices(initRel);
    setSelectedRelationId(relations[0]?.id || '');
    setDeviceChoices({});
    setFeedback(null);
    setIsSuccess(false);
  }, [config, workIdx, relations]);

  const assignedEpisodeIds = useMemo(
    () => new Set(Object.values(stageAssignments).filter(Boolean)),
    [stageAssignments]
  );

  useEffect(() => {
    onStateChange?.({
      activeMode,
      storyTitle: config.storyTitle || activePreset.title,
      stageAssignments,
      relationChoices,
      deviceChoices,
    });
  }, [activeMode, config.storyTitle, activePreset.title, stageAssignments, relationChoices, deviceChoices, onStateChange]);

  const stageCoords = useMemo(() => computeStageCoords(), []);
  const charCoords = useMemo(() => computeCharCoords(characters), [characters]);

  useEffect(() => {
    if (!canvasRef.current) return;
    drawStoryArcCanvas({
      canvas: canvasRef.current,
      activeMode,
      stageCoords,
      charCoords,
      stageAssignments,
      selectedStage,
      relations,
      relationChoices,
      selectedRelationId,
    });
  }, [
    activeMode,
    stageCoords,
    charCoords,
    stageAssignments,
    selectedStage,
    relations,
    relationChoices,
    selectedRelationId,
    visualThemeKey,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) * canvasRef.current.width) / rect.width;
    const cy = ((e.clientY - rect.top) * canvasRef.current.height) / rect.height;

    if (activeMode === 'plot_arc') {
      let best: PlotStageId | null = null;
      let bestDist = 42;
      stageCoords.forEach(({ stage, x, y }) => {
        const d = Math.hypot(cx - x, cy - y);
        if (d < bestDist) {
          bestDist = d;
          best = stage.id;
        }
      });
      if (best) setSelectedStage(best);
      return;
    }

    let bestRel: string | null = null;
    let bestDist = 34;
    relations.forEach((rel) => {
      const a = charCoords.find((c) => c.char.id === rel.fromId);
      const b = charCoords.find((c) => c.char.id === rel.toId);
      if (!a || !b) return;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const d = Math.hypot(cx - mx, cy - my);
      if (d < bestDist) {
        bestDist = d;
        bestRel = rel.id;
      }
    });
    if (bestRel) setSelectedRelationId(bestRel);
  };

  const assignEpisodeToStage = (stageId: PlotStageId, episodeId: string) => {
    if (isReadOnly) return;
    setStageAssignments((prev) => {
      const next: Partial<Record<PlotStageId, string>> = {};
      (Object.keys(prev) as PlotStageId[]).forEach((k) => {
        if (prev[k] !== episodeId && k !== stageId) next[k] = prev[k];
      });
      next[stageId] = episodeId;
      return next;
    });
    setFeedback(null);
    setIsSuccess(false);

    const curIdx = PLOT_STAGES.findIndex((s) => s.id === stageId);
    const nextUnassigned = PLOT_STAGES.slice(curIdx + 1).find((s) => s.id !== stageId && !stageAssignments[s.id]);
    if (nextUnassigned) setSelectedStage(nextUnassigned.id);
  };

  const clearStage = (stageId: PlotStageId) => {
    if (isReadOnly) return;
    setStageAssignments((prev) => {
      const copy = { ...prev };
      delete copy[stageId];
      return copy;
    });
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleSelectDevice = (excerptId: string, deviceId: LiteraryDeviceId) => {
    setDeviceChoices((prev) => ({ ...prev, [excerptId]: deviceId }));
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleSelectRelationType = (relId: string, rt: RelationTypeId) => {
    setRelationChoices((prev) => ({ ...prev, [relId]: rt }));
    setFeedback(null);
    setIsSuccess(false);
  };

  const evaluateVerify = () => {
    const outcome = verifyStoryArcState({
      activeMode,
      storyTitle: config.storyTitle || activePreset.title,
      episodes,
      stageAssignments,
      excerpts,
      deviceChoices,
      relations,
      relationChoices,
    });
    setIsSuccess(outcome.ok);
    setFeedback(outcome.feedback);
    if (outcome.ok && outcome.submitPayload) {
      onSubmitAnswer?.(outcome.submitPayload);
    } else if (!outcome.ok && outcome.wrongAttempt && onWrongAttempt) {
      onWrongAttempt(outcome.wrongAttempt);
    }
  };

  return {
    lockedMode,
    activeMode,
    setActiveMode,
    workIdx,
    setWorkIdx,
    hasCustomEpisodes,
    hasCustomChars,
    episodes,
    characters,
    relations,
    excerpts,
    stageAssignments,
    selectedStage,
    setSelectedStage,
    assignedEpisodeIds,
    relationChoices,
    selectedRelationId,
    setSelectedRelationId,
    deviceChoices,
    feedback,
    setFeedback,
    isSuccess,
    canvasRef,
    handleCanvasClick,
    assignEpisodeToStage,
    clearStage,
    handleSelectDevice,
    handleSelectRelationType,
    evaluateVerify,
  };
}
