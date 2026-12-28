import { StoryBlock } from '../../../core/contracts/campaign.contract';
import type { EarnedKeepsakeRecord } from '../../../core/contracts/keepsake.contract';
import { evaluateKeepsakesOnQuestEvent } from '../../../core/keepsakes/systemKeepsakeEvaluator';
import { autoEnrollFsrsAfterLesson } from '../../../core/pedagogy/autoFsrsService';
import { useKeepsakeStore } from '../../../core/state/useKeepsakeStore';
import type { BlockAttemptStats } from '../../../hooks/useAttemptTracker';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { useDiaryStore } from '../../diary/useDiaryStore';
import { useGuidedScheduleStore } from '../../diary/useGuidedScheduleStore';
import { useNotebookStore } from '../../notebook/useNotebookStore';
import { recordSkippedExternalGamesForQuest } from '../../../core/ingestion/externalGameDiscoveryTracker';

interface FinalizeQuestCompletionParams {
  questId: string;
  questTitle?: string;
  subjectId: string;
  gradeId?: string;
  steps: StoryBlock[];
  byBlock: Record<string, BlockAttemptStats>;
  profileId: string;
  profileSeed?: string;
  unlockedHintTaskIds: string[];
  deferredBlockIds: string[];
  completedBlockIds: string[];
  variantNonce: number;
  completeQuest: (questId: string, questTitle?: string) => void;
  setQuestCompletedSummaryVisible: (visible: boolean) => void;
  setEarnedKeepsakesSummary: (records: EarnedKeepsakeRecord[]) => void;
  setSuggestedKeepsakeNotes: (notes: string[]) => void;
}

export function runFinalizeQuestCompletion(p: FinalizeQuestCompletionParams): void {
  recordSkippedExternalGamesForQuest(p.questId, p.subjectId, p.steps);
  p.completeQuest(p.questId, p.questTitle);
  p.setQuestCompletedSummaryVisible(true);

  const lessonStepIds = new Set(p.steps.map((st, idx) => st.id || `step_${idx}`));
  const hintsUsed = p.unlockedHintTaskIds.filter((id) => lessonStepIds.has(id)).length;
  const lessonErrorsCount = Array.from(lessonStepIds).reduce(
    (sum, stepKey) => sum + (p.byBlock[stepKey]?.totalErrors || 0),
    0
  );
  const linkedNoteIds = useNotebookStore
    .getState()
    .notes.filter((n) => n.contextRef.lessonId === p.questId)
    .map((n) => n.id);

  void useDiaryStore.getState().recordAutoLessonCompletion({
    subjectId: p.subjectId,
    lessonId: p.questId,
    lessonTitle: p.questTitle,
    hintsUsed,
    linkedNoteIds,
  });

  void autoEnrollFsrsAfterLesson({
    questId: p.questId,
    questTitle: p.questTitle,
    subjectId: p.subjectId,
    gradeId: p.gradeId,
    steps: p.steps,
    errorsCount: lessonErrorsCount,
    hintsCount: hintsUsed,
  });

  const guidedState = useGuidedScheduleStore.getState();
  const activeGuidedSlot = guidedState.slots[guidedState.currentSlotIndex];
  if (
    guidedState.phase === 'lesson' &&
    activeGuidedSlot &&
    (activeGuidedSlot.lessonId === p.questId || activeGuidedSlot.subjectId === p.subjectId)
  ) {
    guidedState.completeCurrentLesson(true);
  }

  const subjMeta = p.subjectId
    ? ContentLoaderService.getSubjectById(p.subjectId, p.gradeId)
    : undefined;
  const authoredKeepsakes = p.subjectId
    ? ContentLoaderService.getKeepsakesForSubject(p.subjectId, p.gradeId)
    : [];
  const profileSeed = String(p.profileSeed || p.profileId);

  const evalRes = evaluateKeepsakesOnQuestEvent({
    questId: p.questId,
    questTitle: p.questTitle,
    subjectId: p.subjectId,
    subjectTitle: subjMeta?.name,
    profileSeed,
    lessonSteps: p.steps,
    authoredKeepsakes,
    byBlock: p.byBlock,
    deferredBlockIds: p.deferredBlockIds,
    completedBlockIds: p.completedBlockIds,
    unlockedHintIds: p.unlockedHintTaskIds,
    notesCount: linkedNoteIds.length,
    extraVariantsCount: p.variantNonce,
  });

  if (evalRes.recordsToAward.length > 0) {
    useKeepsakeStore.getState().awardOrUpdateKeepsakes(evalRes.recordsToAward);
    const latestMap = new Map(useKeepsakeStore.getState().records.map((r) => [r.relicId, r]));
    p.setEarnedKeepsakesSummary(evalRes.recordsToAward.map((r) => latestMap.get(r.relicId) || r));
    p.setSuggestedKeepsakeNotes(evalRes.suggestedAutoNotes);
  } else {
    p.setEarnedKeepsakesSummary([]);
  }
}
