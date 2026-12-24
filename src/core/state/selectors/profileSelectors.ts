import { useShallow } from 'zustand/react/shallow';
import { useProfileStore } from '../useProfileStore';

/**
 * Атомарні селектори для `useProfileStore`.
 * Підписуйтесь лише на потрібні поля або стабільні екшени профілю.
 */

export const useStudentProfile = () => useProfileStore((s) => s.profile);

export const useProfileActions = () =>
  useProfileStore(
    useShallow((s) => ({
      addResilienceXp: s.addResilienceXp,
      addTraitPoints: s.addTraitPoints,
      addResources: s.addResources,
      addJournalEntry: s.addJournalEntry,
      completeQuest: s.completeQuest,
      completeTask: s.completeTask,
      markQuestStarted: s.markQuestStarted,
      setSubjectChapterIndex: s.setSubjectChapterIndex,
      setSelectedSubject: s.setSelectedSubject,
      resetProfile: s.resetProfile,
    }))
  );
