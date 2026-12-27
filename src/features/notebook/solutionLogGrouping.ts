import type {
  SolutionLogEntry,
  SolutionLogViewMode,
} from '../../core/contracts/solutionLog.contract';
import type { StoredStudentNote } from '../../core/storage/db';
import { resolveDisplaySubjectTitle } from '../../core/pedagogy/microFeedDisplayLabels';
import type {
  SolutionNotebookExportInput,
  SolutionNotebookStyle,
} from '../export/solutionNotebookExporter';

export interface EntryRoundBadgeInfo {
  baseVariantKey: string;
  roundNumber: number;
  totalRounds?: number;
  label: string;
}

export interface CanvasExerciseBlock {
  id: string;
  kind: 'mini_game_series' | 'single_entry';
  title: string;
  entries: SolutionLogEntry[];
}

export interface CanvasQuestGroup {
  questId: string;
  questTitle: string;
  subjectLabel: string;
  blocks: CanvasExerciseBlock[];
  notes: StoredStudentNote[];
}

const ROUND_SUFFIX_RE = /::r(\d+)$/;

export function mapViewModeToNotebookStyle(mode: SolutionLogViewMode): SolutionNotebookStyle {
  if (mode === 'business') return 'classic';
  if (mode === 'adventure') return 'adventure';
  return 'illustrated';
}

export function isSeriesRestartEntry(entry: SolutionLogEntry): boolean {
  const roleLine = String(entry.storyContext?.roleLine || '').toLowerCase();
  return (
    roleLine.includes('повернення серії') ||
    roleLine.includes('повтору серії') ||
    roleLine.includes('після скидання')
  );
}

export function getBaseVariantKey(entry: SolutionLogEntry): string {
  const raw = String(entry.variantKey || `${entry.questId}::${entry.stepId}::v0`);
  return raw.replace(ROUND_SUFFIX_RE, '');
}

export function buildRoundInfoMap(entries: SolutionLogEntry[]): Map<string, EntryRoundBadgeInfo> {
  const result = new Map<string, EntryRoundBadgeInfo>();
  const groups = new Map<string, Array<{ entry: SolutionLogEntry; parsedIdx?: number }>>();

  entries.forEach((entry) => {
    const match = ROUND_SUFFIX_RE.exec(String(entry.variantKey || ''));
    if (entry.sourceKind !== 'mini_game_round' && !match) return;
    const baseVariantKey = getBaseVariantKey(entry);
    const list = groups.get(baseVariantKey) || [];
    list.push({
      entry,
      parsedIdx: match ? Number(match[1]) : undefined,
    });
    groups.set(baseVariantKey, list);
  });

  groups.forEach((items, baseVariantKey) => {
    const hasExplicitSuffix = items.some((it) => typeof it.parsedIdx === 'number');
    if (items.length <= 1 && !hasExplicitSuffix) return;

    const sorted = [...items].sort((a, b) => {
      if (typeof a.parsedIdx === 'number' && typeof b.parsedIdx === 'number') {
        return a.parsedIdx - b.parsedIdx;
      }
      return a.entry.timestamp - b.entry.timestamp;
    });

    const maxParsedPlusOne = sorted.reduce(
      (max, it) => (typeof it.parsedIdx === 'number' ? Math.max(max, it.parsedIdx + 1) : max),
      0
    );
    const totalRounds =
      sorted.length > 1 || maxParsedPlusOne > 1
        ? Math.max(sorted.length, maxParsedPlusOne)
        : undefined;

    sorted.forEach((it, idx) => {
      const roundNumber = typeof it.parsedIdx === 'number' ? it.parsedIdx + 1 : idx + 1;
      const label = totalRounds ? `Раунд ${roundNumber}/${totalRounds}` : `Раунд ${roundNumber}`;
      result.set(it.entry.id, {
        baseVariantKey,
        roundNumber,
        totalRounds,
        label,
      });
    });
  });

  return result;
}

export function groupEntriesForSingleCanvas(
  entries: SolutionLogEntry[],
  notes: StoredStudentNote[] = []
): {
  sections: CanvasQuestGroup[];
  orphanNotes: StoredStudentNote[];
} {
  const ordered = [...entries].sort((a, b) => a.timestamp - b.timestamp);
  const questMap = new Map<string, {
    questId: string;
    questTitle: string;
    subjectLabel: string;
    entries: SolutionLogEntry[];
    notes: StoredStudentNote[];
  }>();
  const usedNoteIds = new Set<string>();

  ordered.forEach((entry) => {
    const qKey = entry.questId || entry.questTitle || 'general';
    let q = questMap.get(qKey);
    if (!q) {
      q = {
        questId: entry.questId,
        questTitle: entry.questTitle || 'Навчальна тема',
        subjectLabel: entry.subjectId
          ? resolveDisplaySubjectTitle(entry.subjectId)
          : 'Загальний курс',
        entries: [],
        notes: [],
      };
      questMap.set(qKey, q);
    }
    q.entries.push(entry);
  });

  notes.forEach((note) => {
    const lessonKey = note.contextRef.lessonId || note.contextRef.chapterId;
    if (lessonKey && questMap.has(lessonKey)) {
      questMap.get(lessonKey)!.notes.push(note);
      usedNoteIds.add(note.id);
    }
  });

  const sections: CanvasQuestGroup[] = Array.from(questMap.values()).map((q) => {
    const blocks: CanvasExerciseBlock[] = [];
    const miniGameRunMap = new Map<string, CanvasExerciseBlock>();

    q.entries.forEach((entry) => {
      const hasRoundSuffix = ROUND_SUFFIX_RE.test(String(entry.variantKey || ''));
      if (entry.sourceKind === 'mini_game_round' || hasRoundSuffix) {
        const runKey = getBaseVariantKey(entry);
        let runBlock = miniGameRunMap.get(runKey);
        if (!runBlock) {
          runBlock = {
            id: `run_${runKey}`,
            kind: 'mini_game_series',
            title: entry.storyContext?.location || entry.questTitle || 'Міні-гра',
            entries: [],
          };
          miniGameRunMap.set(runKey, runBlock);
          blocks.push(runBlock);
        }
        runBlock.entries.push(entry);
        return;
      }

      blocks.push({
        id: `entry_${entry.id}`,
        kind: 'single_entry',
        title: entry.promptText,
        entries: [entry],
      });
    });

    return {
      questId: q.questId,
      questTitle: q.questTitle,
      subjectLabel: q.subjectLabel,
      blocks,
      notes: q.notes,
    };
  });

  const orphanNotes = notes.filter((n) => !usedNoteIds.has(n.id));
  return { sections, orphanNotes };
}

export function buildFilteredSolutionNotebookInput(params: {
  entries: SolutionLogEntry[];
  viewMode: SolutionLogViewMode;
  notes?: StoredStudentNote[];
  subjectLabel?: string;
  gradeLabel?: string;
}): SolutionNotebookExportInput {
  return {
    title: 'Мій журнал виконаних вправ (суцільне полотно)',
    subjectLabel: params.subjectLabel || undefined,
    gradeLabel: params.gradeLabel || undefined,
    style: mapViewModeToNotebookStyle(params.viewMode),
    entries: params.entries,
    notes: params.notes,
  };
}

export function triggerBlobTextDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
}
