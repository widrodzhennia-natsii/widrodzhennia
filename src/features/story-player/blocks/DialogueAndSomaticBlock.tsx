import React, { useMemo } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { DialogueCard } from '../DialogueCard';
import { SomaticPauseModal, type SomaticActivityId } from '../SomaticPauseModal';
import { ResolvedBlockContext } from './blockProps';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { inferSlotKindFromScenario } from '../../care-rhythm/careQueueResolver';
import { extractGradeNumber } from '../../../services/content/contentPathRouter';
import { DevelopmentalContentService } from '../../../services/developmentalContentService';

interface DialogueSomaticProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

interface DialogueStepView {
  speaker?: string;
  avatar?: string;
  text?: string;
  content?: string;
  title?: string;
  emote?: 'idea' | 'joy' | 'question' | 'sweat';
}

interface SomaticStepView {
  scenarioId?: string;
  scenarioCategory?: 'somatic_pause' | 'diction_sprint' | 'resilience_scenario';
  activityId?: string;
  activity?: string;
  durationSec?: number;
  duration?: number;
  guideVoiceText?: string;
  inhaleSec?: number;
  holdSec?: number;
  exhaleSec?: number;
  restSec?: number;
  cues?: string[];
}

export const DialogueStepBlock: React.FC<DialogueSomaticProps> = ({ step, ctx }) => {
  const s = step as unknown as DialogueStepView;
  return (
    <DialogueCard
      sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
      speaker={s.speaker || 'Наставник'}
      avatar={s.avatar || '👤'}
      text={s.text || s.content || s.title || '...'}
      emote={s.emote}
      vars={ctx.resolvedVars}
      onNext={() => {
        ctx.onAddTraitPoints('collaboration', 2);
        ctx.onStepAdvance();
      }}
      isLastStep={ctx.isLast}
      instantReveal={
        ctx.previewMode ||
        (ctx.effectiveDensity === 'document' ? !ctx.autoPlayDialoguesInDoc : !ctx.isCurrent)
      }
      hideActionRow={
        ctx.previewMode ||
        ctx.hideInlineNextCta ||
        (ctx.isStacked && !ctx.isCurrent) ||
        (ctx.bookPageMode && ctx.effectiveDensity === 'document' && !ctx.isLast)
      }
    />
  );
};

export const SomaticPauseStepBlock: React.FC<DialogueSomaticProps> = ({ step, ctx }) => {
  const s = step as unknown as SomaticStepView;
  const currentGrade = useProfileStore((st) => st.profile.currentGrade);
  const gradeNum = extractGradeNumber(String(currentGrade || 'grade_5'));

  const resolvedScenario = useMemo(
    () =>
      DevelopmentalContentService.resolveForBlock({
        scenarioId: s.scenarioId,
        scenarioCategory: s.scenarioCategory,
        activityId: s.activityId || s.activity,
        gradeNum,
      }),
    [s.scenarioId, s.scenarioCategory, s.activityId, s.activity, gradeNum]
  );

  const durationSec = s.durationSec || s.duration || resolvedScenario?.durationSec || 25;

  if (ctx.isCurrent && !ctx.previewMode) {
    return (
      <SomaticPauseModal
        isOpen={true}
        scenario={resolvedScenario}
        activityId={(s.activityId || s.activity || resolvedScenario?.activityId || 'double_sigh') as SomaticActivityId}
        durationSec={durationSec}
        guideVoiceText={s.guideVoiceText}
        inhaleSec={s.inhaleSec}
        holdSec={s.holdSec}
        exhaleSec={s.exhaleSec}
        restSec={s.restSec}
        cues={s.cues}
        onComplete={(meta) => {
          const isEarlyClose = Boolean(meta?.isEarlyClose);
          useCareRhythmStore.getState().markExternalCareCompleted({
            scenarioId: resolvedScenario?.id,
            slotKind: resolvedScenario ? inferSlotKindFromScenario(resolvedScenario) : 'breath_or_brain',
            source: 'story_block',
            elapsedSec: meta?.elapsedSec ?? 0,
            isEarlyClose,
            advanceQueue: !isEarlyClose,
            resetFocusTimer: !isEarlyClose,
          });
          if (!isEarlyClose) {
            if (resolvedScenario?.id) {
              DevelopmentalContentService.recordRecentScenarioId(resolvedScenario.id);
            }
            const rewardXp = resolvedScenario?.reward?.resilienceXp ?? 15;
            const traitName = resolvedScenario?.reward?.trait ?? 'selfRegulation';
            const traitPoints = resolvedScenario?.reward?.traitPoints ?? 15;
            ctx.onAddResilienceXp(rewardXp);
            ctx.onAddTraitPoints(traitName, traitPoints);
          }
          ctx.onStepAdvance();
        }}
      />
    );
  }

  return (
    <div className="p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="text-xs font-extrabold text-[var(--primary-dark)]">
          {resolvedScenario?.title || '🌬️ Дихальна та мовленнєва пауза'} ({durationSec} с)
        </div>
        {!ctx.previewMode && (
          <Button type="button" variant="outline" size="sm" onClick={() => ctx.onFocusStep(ctx.stepIndex)}>
            ▶ Розпочати вправу
          </Button>
        )}
      </div>
      <p className="w-full text-xs text-[var(--text-muted)] leading-relaxed">
        {s.guideVoiceText ||
          resolvedScenario?.subtitle ||
          'Спокійне відновлення концентрації перед наступним блоком.'}
      </p>
    </div>
  );
};
