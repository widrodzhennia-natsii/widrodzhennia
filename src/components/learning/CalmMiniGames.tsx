import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../ui/Button';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { CurriculumContextBridge, normalizeSubjectCategory } from '../../services/pedagogy/curriculumContextBridge';
import { OfflineGlossaryService } from '../../services/offlineGlossaryService';
import { useSessionStore } from '../../core/state/useSessionStore';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';

interface MiniGameProps {
  onUnlockHint: () => void;
  playSuccessSound?: () => void;
  questId?: string | null;
  subjectId?: string;
}

/* ============================================================================
 * 1. CONCEPT MATCH MINI-GAME («Сенсові пари»)
 * ========================================================================== */

interface MatchPair {
  id: string;
  left: string;
  right: string;
  symbol: string;
}

const FALLBACK_MATCH_PAIRS: MatchPair[] = [
  { id: 'p1', left: 'Площа прямокутника', right: 'S = a · b', symbol: '□' },
  { id: 'p2', left: 'Периметр прямокутника', right: 'P = 2 · (a + b)', symbol: '▯' },
];

export const ConceptMatchMiniGame: React.FC<MiniGameProps> = ({
  onUnlockHint,
  playSuccessSound,
  questId,
  subjectId,
}) => {
  const sessionQuestId = useSessionStore((s) => s.currentQuestId);
  const sessionSubjectId = useSessionStore((s) => s.selectedSubjectId);
  const activeQuestId = questId ?? sessionQuestId;
  const activeSubjectId = subjectId ?? sessionSubjectId;

  const [fsrsFallbackPairs, setFsrsFallbackPairs] = useState<MatchPair[]>([]);

  const lessonPairs = useMemo<MatchPair[]>(() => {
    if (!activeQuestId) return [];
    const extracted = CurriculumContextBridge.extractLessonKeyPairs(activeQuestId, activeSubjectId);
    if (extracted.length < 2) return [];
    const symbolMap: Record<string, string> = {
      theory: '📖',
      fact: '📌',
      ortho: '✍️',
      morpheme: '🧩',
      thesis: '💡',
      matching: '🔗',
    };
    return extracted.slice(0, 4).map((p) => ({
      id: p.id,
      left: stripInlineMarkup(p.left),
      right: stripInlineMarkup(p.right),
      symbol: symbolMap[p.sourceType] || '📘',
    }));
  }, [activeQuestId, activeSubjectId]);

  useEffect(() => {
    if (lessonPairs.length >= 3) return;
    let cancelled = false;
    Promise.all([OfflineGlossaryService.getSrsQueue(), OfflineGlossaryService.ensureIndexed()])
      .then(([cards, terms]) => {
        if (cancelled) return;
        const cat = normalizeSubjectCategory(activeSubjectId);
        const cardIds = new Set(cards.map((c) => c.termId));
        const prioritizedTerms = terms
          .filter((t) => !cat || t.subjectId.toLowerCase() === cat)
          .sort((a, b) => Number(cardIds.has(b.id)) - Number(cardIds.has(a.id)));
        const mapped = prioritizedTerms.slice(0, 4).map((t) => ({
          id: `srs_${t.id}`,
          left: stripInlineMarkup(t.term),
          right: stripInlineMarkup(t.summary).slice(0, 75),
          symbol: cardIds.has(t.id) ? '🧠' : '🏷️',
        }));
        if (mapped.length >= 2) {
          setFsrsFallbackPairs(mapped);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lessonPairs.length, activeSubjectId]);

  const decks = useMemo(() => {
    const loaded = DevelopmentalContentService.getCalmMiniGameDecks().matchDecks;
    return loaded.length > 0 ? loaded.map((d) => d.pairs) : [FALLBACK_MATCH_PAIRS];
  }, []);
  const [deckIdx] = useState(() => Math.floor(Math.random() * decks.length));

  const { pairs, deckSourceLabel } = useMemo(() => {
    if (lessonPairs.length >= 2) {
      return { pairs: lessonPairs, deckSourceLabel: '📚 З поточного уроку' };
    }
    if (fsrsFallbackPairs.length >= 2) {
      return { pairs: fsrsFallbackPairs, deckSourceLabel: '🧠 З вашого довідника / FSRS' };
    }
    return {
      pairs: decks[deckIdx % decks.length] || FALLBACK_MATCH_PAIRS,
      deckSourceLabel: '🌿 Спокійна тренувальна колода',
    };
  }, [lessonPairs, fsrsFallbackPairs, decks, deckIdx]);

  const shuffledRight = useMemo(() => {
    const copy = [...pairs];
    if (copy.length === 4) {
      return [copy[2], copy[0], copy[3], copy[1]];
    }
    return copy.reverse();
  }, [pairs]);

  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [mismatchNote, setMismatchNote] = useState<string | null>(null);

  const handleRightPick = (pairId: string) => {
    if (!selectedLeft || matchedIds.includes(pairId)) return;
    if (selectedLeft === pairId) {
      const next = [...matchedIds, pairId];
      setMatchedIds(next);
      setSelectedLeft(null);
      setMismatchNote(null);
      if (next.length === pairs.length) {
        playSuccessSound?.();
        setTimeout(onUnlockHint, 550);
      }
    } else {
      setMismatchNote('Ці поняття не утворюють пару — спробуйте уважно зіставити ще раз.');
      setSelectedLeft(null);
    }
  };

  const completed = matchedIds.length === pairs.length;

  return (
    <div className="space-y-3 p-4 bg-[var(--hl-bg)] border border-[var(--hl-border)] rounded-[var(--radius-sm)]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[var(--hl-text)]">
        <span>🔗 Сенсові пари · {deckSourceLabel}</span>
        <span className="tabular-nums font-mono">
          Знайдено {matchedIds.length} з {pairs.length}
        </span>
      </div>

      <p className="text-xs text-[var(--text)] leading-relaxed">
        Спокійно оберіть поняття ліворуч, а потім — відповідну пару праворуч.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          {pairs.map((p) => {
            const isMatched = matchedIds.includes(p.id);
            const isSelected = selectedLeft === p.id;
            return (
              <Button
                key={p.id}
                type="button"
                variant={isMatched ? 'primary' : isSelected ? 'accent' : 'outline'}
                size="sm"
                disabled={isMatched}
                onClick={() => {
                  setMismatchNote(null);
                  setSelectedLeft(p.id);
                }}
                className="w-full !flex-nowrap !items-start justify-start text-left h-auto py-2.5 px-3 gap-2"
              >
                <span className="shrink-0 mt-0.5">{isMatched ? '✓' : p.symbol}</span>
                <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug text-left">{stripInlineMarkup(p.left)}</span>
              </Button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          {shuffledRight.map((p) => {
            const isMatched = matchedIds.includes(p.id);
            return (
              <Button
                key={p.id}
                type="button"
                variant={isMatched ? 'primary' : 'outline'}
                size="sm"
                disabled={isMatched || !selectedLeft}
                onClick={() => handleRightPick(p.id)}
                className="w-full !flex-nowrap !items-start justify-start text-left h-auto py-2.5 px-3 gap-2"
              >
                <span className="shrink-0 mt-0.5">{isMatched ? '✓' : '◇'}</span>
                <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug text-left">{stripInlineMarkup(p.right)}</span>
              </Button>
            );
          })}
        </div>
      </div>

      {mismatchNote && (
        <div className="status-panel status-panel--warning text-xs">{mismatchNote}</div>
      )}

      {completed && (
        <div className="status-panel status-panel--success text-center text-xs">
          Усі пари знайдено! Відкриваємо підказку...
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. PATTERN SEQUENCE MINI-GAME («Логічний патерн»)
 * ========================================================================== */

interface PatternTask {
  title: string;
  sequence: string[];
  options: string[];
  correctOption: string;
  ruleHint: string;
}

const FALLBACK_PATTERN_TASK: PatternTask = {
  title: 'Продовжте числовий ряд (+3)',
  sequence: ['4', '7', '10', '?'],
  options: ['12', '13', '14', '16'],
  correctOption: '13',
  ruleHint: 'Кожне наступне число більше на 3: 10 + 3 = 13.',
};

export const PatternSequenceMiniGame: React.FC<MiniGameProps> = ({
  onUnlockHint,
  playSuccessSound,
}) => {
  const tasks = useMemo(() => {
    const loaded = DevelopmentalContentService.getCalmMiniGameDecks().patternTasks;
    return loaded.length > 0 ? loaded : [FALLBACK_PATTERN_TASK];
  }, []);
  const [taskIdx, setTaskIdx] = useState(() => Math.floor(Math.random() * tasks.length));
  const [picked, setPicked] = useState<string | null>(null);
  const task = tasks[taskIdx % tasks.length] || FALLBACK_PATTERN_TASK;
  const isSolved = picked === task.correctOption;

  const handleChoose = (opt: string) => {
    setPicked(opt);
    if (opt === task.correctOption) {
      playSuccessSound?.();
      setTimeout(onUnlockHint, 600);
    }
  };

  return (
    <div className="space-y-3 p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[var(--primary-dark)]">
        <span>🧩 Логічний патерн</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setPicked(null);
            setTaskIdx((i) => (i + 1) % tasks.length);
          }}
        >
          ↻ Інший патерн
        </Button>
      </div>

      <p className="text-xs font-semibold text-[var(--text)] break-words leading-snug">{stripInlineMarkup(task.title)}:</p>

      <div className="flex flex-wrap items-center justify-center gap-2 p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)]">
        {task.sequence.map((item, idx) => (
          <span
            key={idx}
            className={`px-3 py-1.5 rounded-[var(--radius-sm)] border font-mono font-extrabold text-sm tabular-nums ${
              item === '?'
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            {stripInlineMarkup(item)}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {task.options.map((opt) => (
          <Button
            key={opt}
            type="button"
            variant={picked === opt ? (isSolved ? 'primary' : 'outline') : 'outline'}
            size="sm"
            onClick={() => handleChoose(opt)}
            className="font-mono tabular-nums h-auto py-2 whitespace-normal break-words leading-snug"
          >
            {stripInlineMarkup(opt)}
          </Button>
        ))}
      </div>

      {picked && !isSolved && (
        <div className="status-panel status-panel--warning text-xs break-words leading-snug">
          Поки інша відповідь. Підказка: подивіться, як змінюється кожен наступний елемент.
        </div>
      )}

      {isSolved && (
        <div className="status-panel status-panel--success text-xs break-words leading-snug">
          Вірно! {stripInlineMarkup(task.ruleHint)}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. FOCUS SORT MINI-GAME («Баланс уваги»)
 * ========================================================================== */

interface SortItem {
  id: string;
  label: string;
  bucket: 'left' | 'right';
}

interface SortDeck {
  leftLabel: string;
  rightLabel: string;
  items: SortItem[];
}

const FALLBACK_SORT_DECK: SortDeck = {
  leftLabel: '✓ Істинне твердження',
  rightLabel: '✕ Хибне твердження',
  items: [
    { id: 's1', label: '1 км = 1000 м', bucket: 'left' },
    { id: 's3', label: '1 година = 100 хвилин', bucket: 'right' },
  ],
};

export const FocusSortMiniGame: React.FC<MiniGameProps> = ({
  onUnlockHint,
  playSuccessSound,
}) => {
  const sortDecks = useMemo(() => {
    const loaded = DevelopmentalContentService.getCalmMiniGameDecks().sortDecks;
    return loaded.length > 0 ? loaded : [FALLBACK_SORT_DECK];
  }, []);
  const [deckIdx] = useState(() => Math.floor(Math.random() * sortDecks.length));
  const deck = sortDecks[deckIdx % sortDecks.length] || FALLBACK_SORT_DECK;

  const [placements, setPlacements] = useState<Record<string, 'left' | 'right'>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const assignBucket = (itemId: string, bucket: 'left' | 'right') => {
    setFeedback(null);
    setPlacements((prev) => ({ ...prev, [itemId]: bucket }));
  };

  const allPlaced = deck.items.every((item) => placements[item.id]);

  const handleCheck = () => {
    const wrongCount = deck.items.filter((item) => placements[item.id] !== item.bucket).length;
    if (wrongCount === 0) {
      setFeedback({ ok: true, text: 'Усе розкладено бездоганно! Підказку розблоковано.' });
      playSuccessSound?.();
      setTimeout(onUnlockHint, 550);
    } else {
      setFeedback({
        ok: false,
        text: `Знайдено невідповідностей: ${wrongCount}. Перевірте кожну картку спокійно ще раз.`,
      });
    }
  };

  return (
    <div className="space-y-3 p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[var(--primary-dark)]">
        <span>⚖️ Баланс уваги</span>
        <span className="tabular-nums font-mono">
          Розподілено {Object.keys(placements).length} / {deck.items.length}
        </span>
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Віднесіть кожен приклад до правильної групи:
      </p>

      <div className="space-y-2">
        {deck.items.map((item) => {
          const current = placements[item.id];
          return (
            <div
              key={item.id}
              className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] flex flex-col gap-2"
            >
              <span className="text-xs font-bold text-[var(--text)] break-words leading-snug">{stripInlineMarkup(item.label)}</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0 max-w-full">
                <Button
                  type="button"
                  variant={current === 'left' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => assignBucket(item.id, 'left')}
                  className="w-full h-auto py-2 whitespace-normal break-words leading-snug text-center"
                >
                  {stripInlineMarkup(deck.leftLabel)}
                </Button>
                <Button
                  type="button"
                  variant={current === 'right' ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => assignBucket(item.id, 'right')}
                  className="w-full h-auto py-2 whitespace-normal break-words leading-snug text-center"
                >
                  {stripInlineMarkup(deck.rightLabel)}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {feedback && (
        <div className={`status-panel ${feedback.ok ? 'status-panel--success' : 'status-panel--warning'} text-xs break-words leading-snug`}>
          {feedback.text}
        </div>
      )}

      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!allPlaced || Boolean(feedback?.ok)}
        onClick={handleCheck}
        className="w-full"
      >
        Перевірити розподіл
      </Button>
    </div>
  );
};
