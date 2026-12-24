import { describe, expect, it, beforeEach } from 'vitest';
import {
  normalizeActiveView,
  resolveBackView,
} from '../navigationRoutes';
import { resolveKeepsakeTarget } from '../../features/keepsakes/keepsakeNavigationHelper';
import {
  closeTopOpenModal,
  createHistorySnapshot,
  readHistorySnapshot,
} from '../../hooks/useNavigationHistorySync';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useNotebookStore } from '../../features/notebook/useNotebookStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import type { GradeConfig } from '../../curriculum/types';
import type { QuestStep } from '../../core/contracts/campaign.contract';

const mockStep = { id: 's1', type: 'theory', title: 'Теорія' } as unknown as QuestStep;

const mockGrades = [
  {
    id: 'grade_5',
    gradeNumber: 5,
    name: '5 клас',
    subjects: [
      {
        id: 'math-5',
        name: 'Математика 5',
        subjectCategory: 'math',
        chapters: [{ id: 'ch-m5-1', title: 'Дроби' }],
      },
    ],
  },
  {
    id: 'grade_8',
    gradeNumber: 8,
    name: '8 клас',
    subjects: [
      {
        id: 'math-cat-8',
        name: 'Алгебра 8 (категорія)',
        subjectCategory: 'math-8',
        chapters: [],
      },
      {
        id: 'math-8',
        name: 'Алгебра 8 (точний збіг)',
        subjectCategory: 'math',
        chapters: [{ id: 'ch-m8-1', title: 'Квадратні рівняння' }],
      },
    ],
  },
] as unknown as GradeConfig[];

describe('navigationRoutes', () => {
  it('normalizes legacy chapter_map to subject_hub and rejects unknown views', () => {
    expect(normalizeActiveView('chapter_map')).toBe('subject_hub');
    expect(normalizeActiveView('subject_hub')).toBe('subject_hub');
    expect(normalizeActiveView('author_studio')).toBe('author_studio');
    expect(normalizeActiveView('unknown_screen')).toBe('doors');
    expect(normalizeActiveView(null)).toBe('doors');
  });

  it('resolves deterministic back navigation across screens', () => {
    expect(resolveBackView({ activeView: 'game' })).toBe('subject_hub');
    expect(resolveBackView({ activeView: 'question_bank' })).toBe('subject_hub');
    expect(resolveBackView({ activeView: 'subject_hub' })).toBe('bookshelf');
    expect(resolveBackView({ activeView: 'bookshelf' })).toBe('doors');
    expect(resolveBackView({ activeView: 'doors' })).toBe('doors');

    expect(
      resolveBackView({
        activeView: 'author_studio',
        authorStudioReturnView: 'subject_hub',
      })
    ).toBe('subject_hub');
    expect(
      resolveBackView({
        activeView: 'author_studio',
        authorStudioReturnView: 'author_studio',
      })
    ).toBe('bookshelf');

    expect(
      resolveBackView({
        activeView: 'simulator_lab',
        simulatorLabReturnView: 'bookshelf',
      })
    ).toBe('bookshelf');
    expect(
      resolveBackView({
        activeView: 'simulator_lab',
        simulatorLabReturnView: 'simulator_lab',
      })
    ).toBe('doors');
  });
});

describe('keepsakeNavigationHelper', () => {
  it('resolves quest in the true grade even when user is viewing another grade', () => {
    const target = resolveKeepsakeTarget(
      { subjectId: 'math-8', chapterId: 'ch-m8-1', sourceQuestId: 'ch-m8-1' },
      mockGrades,
      (chId) => (chId === 'ch-m8-1' ? [mockStep] : [])
    );

    expect(target).toEqual({
      kind: 'quest',
      gradeId: 'grade_8',
      subjectId: 'math-8',
      chapterId: 'ch-m8-1',
      pipeline: [mockStep],
    });
  });

  it('falls back to exact subject in its real grade when chapter pipeline is missing', () => {
    const target = resolveKeepsakeTarget(
      { subjectId: 'math-8', chapterId: 'missing-ch', sourceQuestId: '' },
      mockGrades,
      () => []
    );

    expect(target).toEqual({
      kind: 'subject',
      gradeId: 'grade_8',
      subjectId: 'math-8',
    });
  });

  it('returns none when subject and chapter do not exist', () => {
    const target = resolveKeepsakeTarget(
      { subjectId: 'nonexistent-subject', chapterId: 'missing', sourceQuestId: '' },
      mockGrades,
      () => []
    );
    expect(target).toEqual({ kind: 'none' });
  });
});

describe('history sync helpers and store return state', () => {
  beforeEach(() => {
    useSessionStore.setState({
      activeView: 'doors',
      authorStudioReturnView: 'doors',
      simulatorLabReturnView: 'doors',
      isProfileOpen: false,
      isYamlImporterOpen: false,
      isGlossaryOpen: false,
      isDiaryOpen: false,
      isKeepsakesHallOpen: false,
    });
    useNotebookStore.getState().setOpen(false);
    useComfortStore.getState().setPanelOpen(false);
  });

  it('round-trips history snapshot and normalizes legacy chapter_map state', () => {
    const snap = createHistorySnapshot({
      activeView: 'subject_hub',
      selectedGradeId: 'grade_8',
      selectedSubjectId: 'math-8',
    });
    expect(readHistorySnapshot(snap)).toEqual(snap);

    expect(
      readHistorySnapshot({
        __widrNav: true,
        activeView: 'chapter_map',
        selectedGradeId: 'grade_7',
        selectedSubjectId: 'phys-7',
      })
    ).toEqual({
      __widrNav: true,
      activeView: 'subject_hub',
      selectedGradeId: 'grade_7',
      selectedSubjectId: 'phys-7',
    });

    expect(readHistorySnapshot({ foreign: true })).toBeNull();
    expect(readHistorySnapshot(null)).toBeNull();
  });

  it('closes open modals one by one before returning false', () => {
    useComfortStore.getState().setPanelOpen(true);
    useSessionStore.getState().setProfileOpen(true);

    expect(closeTopOpenModal()).toBe(true);
    expect(useComfortStore.getState().isPanelOpen).toBe(false);
    expect(useSessionStore.getState().isProfileOpen).toBe(true);

    expect(closeTopOpenModal()).toBe(true);
    expect(useSessionStore.getState().isProfileOpen).toBe(false);

    expect(closeTopOpenModal()).toBe(false);
  });

  it('remembers authorStudioReturnView across calls and normalizes legacy setActiveView input', () => {
    useSessionStore.getState().setActiveView('subject_hub');
    useSessionStore.getState().openAuthorStudio();
    expect(useSessionStore.getState().activeView).toBe('author_studio');
    expect(useSessionStore.getState().authorStudioReturnView).toBe('subject_hub');

    // Повторний виклик усередині Майстерні не затирає точку повернення
    useSessionStore.getState().openAuthorStudio();
    expect(useSessionStore.getState().authorStudioReturnView).toBe('subject_hub');

    useSessionStore.getState().setActiveView('chapter_map' as unknown as 'subject_hub');
    expect(useSessionStore.getState().activeView).toBe('subject_hub');
  });
});
