// Етап 3 (P1): Короткі скінченні міні-ігри нагороди після успішного проходження квесту або накопичення ресурсів
// Детальний план: fix_tech_patch/future_plans/STAGE_3_ECONOMY_CAPTCHA_AND_FINANCE.md

import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { useEconomyAccountsStore } from '../economy/useEconomyAccountsStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import {
  CurriculumContextBridge,
  LessonContextKeyPair,
} from '../../services/pedagogy/curriculumContextBridge';
import { useSessionStore } from '../../core/state/useSessionStore';
import type {
  RewardBudgetRound,
  RewardGameMeta,
  RewardMemorySymbol,
  RewardMosaicTarget,
} from '../../core/contracts/developmental.schema';

export interface RewardMiniGameConfig {
  id: 'mosaic' | 'pairs' | 'buckets';
  title: string;
  subtitle: string;
}

const FALLBACK_GAMES: RewardGameMeta[] = [
  { id: 'mosaic', title: 'Симетричний візерунок', subtitle: 'Короткі раунди на симетрію' },
  { id: 'pairs', title: 'Тихі пари пам’яті', subtitle: 'Пари символів у спокійному ритмі' },
  { id: 'buckets', title: 'Фінансовий баланс', subtitle: 'Кроки розумного розподілу бюджету' },
];

/* ----------------------------------------------------------------------------
 * Game 1: Finite Symmetry Mosaic (4x4 grid, reflect left -> right)
 * --------------------------------------------------------------------------*/
const FALLBACK_MOSAIC_TARGETS: RewardMosaicTarget[] = [
  { title: 'Раунд 1 · Кристал', leftPattern: [1, 4, 5, 9, 13] },
];

const mirrorCell = (idx: number): number => {
  const row = Math.floor(idx / 4);
  const col = idx % 4;
  return row * 4 + (3 - col);
};

const SymmetryMosaicGame: React.FC<{ onFinished: () => void }> = ({ onFinished }) => {
  const mosaicTargets = useMemo(() => {
    const loaded = DevelopmentalContentService.getRewardMiniGameData().mosaicTargets;
    return loaded.length > 0 ? loaded : FALLBACK_MOSAIC_TARGETS;
  }, []);
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedRight, setSelectedRight] = useState<number[]>([]);
  const [roundError, setRoundError] = useState<string | null>(null);

  const round = mosaicTargets[roundIdx % mosaicTargets.length] || FALLBACK_MOSAIC_TARGETS[0];
  const expectedRight = useMemo(
    () => Array.from(new Set(round.leftPattern.map(mirrorCell))).sort((a, b) => a - b),
    [round]
  );

  const toggleRightCell = (idx: number) => {
    setRoundError(null);
    setSelectedRight((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  };

  const handleCheck = () => {
    const sorted = [...selectedRight].sort((a, b) => a - b);
    const matches =
      sorted.length === expectedRight.length &&
      sorted.every((val, i) => val === expectedRight[i]);

    if (!matches) {
      setRoundError('Дзеркальне відображення правої половини ще не збігається з лівою.');
      return;
    }

    if (roundIdx + 1 >= mosaicTargets.length) {
      onFinished();
    } else {
      setRoundIdx((r) => r + 1);
      setSelectedRight([]);
      setRoundError(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold text-[var(--primary-dark)]">
        <span>{round.title}</span>
        <span className="font-mono tabular-nums text-[var(--text-muted)]">
          Віддзеркаліть праворуч
        </span>
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Ліва частина візерунка вже готова. Позначте симетричні клітинки у правій половині.
      </p>

      <div className="grid grid-cols-4 gap-1.5 max-w-[220px] mx-auto p-2.5 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)]">
        {Array.from({ length: 16 }).map((_, idx) => {
          const col = idx % 4;
          const isLeft = col < 2;
          const activeLeft = isLeft && round.leftPattern.includes(idx);
          const activeRight = !isLeft && selectedRight.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={isLeft}
              onClick={() => toggleRightCell(idx)}
              className={`h-11 rounded-[var(--radius-sm)] border transition-all text-xs font-extrabold ${
                isLeft
                  ? activeLeft
                    ? 'bg-[var(--primary)] border-[var(--primary-dark)] text-[var(--surface)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] opacity-60'
                  : activeRight
                  ? 'bg-[var(--accent)] border-[var(--primary-dark)] text-[var(--accent-text)] cursor-pointer'
                  : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)] cursor-pointer'
              }`}
              aria-label={`Клітинка ${idx + 1}`}
            >
              {activeLeft ? '◆' : activeRight ? '◇' : ''}
            </button>
          );
        })}
      </div>

      {roundError && <div className="status-panel status-panel--warning text-xs">{roundError}</div>}

      <Button type="button" variant="primary" size="sm" onClick={handleCheck} className="w-full">
        {roundIdx + 1 < mosaicTargets.length ? 'Перевірити і далі →' : 'Завершити візерунок ✓'}
      </Button>
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * Game 2: Finite 4-Pair Calm Memory Match
 * --------------------------------------------------------------------------*/
interface MemoryCard {
  uid: number;
  pairId: string;
  symbol: string;
  label: string;
}

const FALLBACK_MEMORY_SYMBOLS: RewardMemorySymbol[] = [
  { pairId: 'compass', symbol: '🧭', label: 'Компас' },
  { pairId: 'leaf', symbol: '🌿', label: 'Спокій' },
];

const buildDeck = (
  symbols: RewardMemorySymbol[],
  topicPairs?: LessonContextKeyPair[]
): { cards: MemoryCard[]; totalPairs: number } => {
  if (topicPairs && topicPairs.length >= 2) {
    const subset = topicPairs.slice(0, 4);
    const cards: MemoryCard[] = [];
    subset.forEach((tp, idx) => {
      cards.push({
        uid: idx * 2,
        pairId: tp.id,
        symbol: '📘',
        label: tp.left.slice(0, 32),
      });
      cards.push({
        uid: idx * 2 + 1,
        pairId: tp.id,
        symbol: '💡',
        label: tp.right.slice(0, 34),
      });
    });
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return { cards, totalPairs: subset.length };
  }

  const doubled = [...symbols, ...symbols].map((item, idx) => ({
    ...item,
    uid: idx,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return { cards: doubled, totalPairs: symbols.length };
};

const QuietMemoryGame: React.FC<{
  onFinished: () => void;
  topicPairs?: LessonContextKeyPair[];
  useTopicMode?: boolean;
}> = ({ onFinished, topicPairs, useTopicMode }) => {
  const symbols = useMemo(() => {
    const loaded = DevelopmentalContentService.getRewardMiniGameData().memorySymbols;
    return loaded.length > 0 ? loaded : FALLBACK_MEMORY_SYMBOLS;
  }, []);
  const activeTopicPairs = useTopicMode ? topicPairs : undefined;
  const [{ cards: deck, totalPairs }] = useState(() => buildDeck(symbols, activeTopicPairs));
  const [flippedUids, setFlippedUids] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  const handleCardClick = (card: MemoryCard) => {
    if (isBusy || matchedPairs.includes(card.pairId) || flippedUids.includes(card.uid)) return;
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      const [firstUid, secondUid] = nextFlipped;
      const firstCard = deck.find((c) => c.uid === firstUid);
      const secondCard = deck.find((c) => c.uid === secondUid);
      if (firstCard && secondCard && firstCard.pairId === secondCard.pairId) {
        const nextMatched = [...matchedPairs, firstCard.pairId];
        setMatchedPairs(nextMatched);
        setFlippedUids([]);
        if (nextMatched.length === totalPairs) {
          setTimeout(onFinished, 450);
        }
      } else {
        setIsBusy(true);
        setTimeout(() => {
          setFlippedUids([]);
          setIsBusy(false);
        }, 650);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold text-[var(--primary-dark)]">
        <span>
          {activeTopicPairs && activeTopicPairs.length >= 2
            ? `Зіставте ${totalPairs} пари з уроку (📘 поняття ↔ 💡 відповідь)`
            : `Знайдіть ${totalPairs} пари без поспіху`}
        </span>
        <span className="font-mono tabular-nums text-[var(--text-muted)]">
          Пари: {matchedPairs.length} / {totalPairs}
        </span>
      </div>

      <div
        className={`grid ${
          activeTopicPairs && activeTopicPairs.length >= 2
            ? 'grid-cols-2 sm:grid-cols-4 max-w-md'
            : 'grid-cols-4 max-w-[300px]'
        } gap-2 mx-auto`}
      >
        {deck.map((card) => {
          const isMatched = matchedPairs.includes(card.pairId);
          const isOpen = isMatched || flippedUids.includes(card.uid);
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleCardClick(card)}
              className={`min-h-[4.25rem] p-1.5 rounded-[var(--radius-sm)] border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                isMatched
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : isOpen
                  ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]'
              }`}
              aria-label={isOpen ? card.label : 'Закрита картка'}
            >
              <span className="text-base">{isOpen ? card.symbol : '◈'}</span>
              {isOpen && (
                <span className="text-[10px] leading-tight font-bold break-words text-center">
                  {card.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * Game 3: Finite 3-Step Budget Sorting
 * --------------------------------------------------------------------------*/
const FALLBACK_BUDGET_ROUNDS: RewardBudgetRound[] = [
  {
    prompt: 'Куди варто спрямувати кошти, щоб вони підтримували щоденні підказки й практику?',
    correct: 'operating',
    feedback: 'Вірно! Поточні робочі витрати покриває саме операційний бюджет.',
  },
];

const TopicQuickRoundsGame: React.FC<{
  onFinished: () => void;
  topicPairs: LessonContextKeyPair[];
}> = ({ onFinished, topicPairs }) => {
  const rounds = useMemo(() => topicPairs.slice(0, 3), [topicPairs]);
  const [step, setStep] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const current = rounds[step % rounds.length];

  const options = useMemo(() => {
    if (!current) return [];
    const others = topicPairs
      .filter((p) => p.id !== current.id)
      .slice(0, 2)
      .map((p) => ({ id: p.id, label: p.right, isCorrect: false }));
    const list = [{ id: current.id, label: current.right, isCorrect: true }, ...others];
    // Deterministic rotation per step
    const shift = step % list.length;
    return [...list.slice(shift), ...list.slice(0, shift)];
  }, [current, topicPairs, step]);

  if (!current) return null;

  const handlePick = (isCorrect: boolean) => {
    if (isCorrect) {
      setNote(null);
      if (step + 1 >= rounds.length) {
        onFinished();
      } else {
        setStep((s) => s + 1);
      }
    } else {
      setNote('Подивіться уважно на формулювання поняття та спробуйте інший варіант.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold text-[var(--primary-dark)]">
        <span>Раунд {step + 1} з {rounds.length} · Закріплення теми</span>
        <span className="text-[var(--text-muted)] font-mono tabular-nums">{rounds.length} кроки</span>
      </div>

      <div className="p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs font-bold text-[var(--text)] leading-relaxed">
        Що відповідає поняттю уроку «{current.left}»?
      </div>

      <div className="grid grid-cols-1 gap-2">
        {options.map((opt) => (
          <Button
            key={opt.id}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePick(opt.isCorrect)}
            className="justify-start text-left"
          >
            {opt.label}
          </Button>
        ))}
      </div>

      {note && <div className="status-panel status-panel--warning text-xs">{note}</div>}
    </div>
  );
};

const BudgetBalanceGame: React.FC<{ onFinished: () => void }> = ({ onFinished }) => {
  const budgetRounds = useMemo(() => {
    const loaded = DevelopmentalContentService.getRewardMiniGameData().budgetRounds;
    return loaded.length > 0 ? loaded : FALLBACK_BUDGET_ROUNDS;
  }, []);
  const [step, setStep] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const current = budgetRounds[step % budgetRounds.length] || FALLBACK_BUDGET_ROUNDS[0];

  const handlePick = (bucket: 'operating' | 'reserve' | 'investment') => {
    if (bucket === current.correct) {
      setNote(null);
      if (step + 1 >= budgetRounds.length) {
        onFinished();
      } else {
        setStep((s) => s + 1);
      }
    } else {
      setNote('Подумайте, яку роль виконує кожен із трьох рахунків, і спробуйте ще раз.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold text-[var(--primary-dark)]">
        <span>Крок {step + 1} з {budgetRounds.length}</span>
        <span className="text-[var(--text-muted)] font-mono tabular-nums">{budgetRounds.length} раунди</span>
      </div>

      <div className="p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs font-bold text-[var(--text)] leading-relaxed">
        {current.prompt}
      </div>

      <div className="grid grid-cols-1 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => handlePick('operating')} className="justify-start">
          🪙 Операційний бюджет (щоденні задачі)
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => handlePick('reserve')} className="justify-start">
          🛡️ Резервний фонд (недоторканний запас)
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => handlePick('investment')} className="justify-start">
          📈 Інвестиційний капітал (довгі проєкти)
        </Button>
      </div>

      {note && <div className="status-panel status-panel--warning text-xs">{note}</div>}
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * Modal Shell
 * --------------------------------------------------------------------------*/
interface RewardMiniGameModalProps {
  isOpen: boolean;
  sourceKey: string;
  onClose: () => void;
}

export const RewardMiniGameModal: React.FC<RewardMiniGameModalProps> = ({
  isOpen,
  sourceKey,
  onClose,
}) => {
  const [selectedGame, setSelectedGame] = useState<RewardMiniGameConfig['id']>('mosaic');
  const [deckMode, setDeckMode] = useState<'classic' | 'topic'>('classic');
  const [completedRunId, setCompletedRunId] = useState(0);
  const [finished, setFinished] = useState(false);
  const [claimedNow, setClaimedNow] = useState(false);

  const currentQuestId = useSessionStore((s) => s.currentQuestId);
  const selectedSubjectId = useSessionStore((s) => s.selectedSubjectId);

  const topicPairs = useMemo(
    () =>
      currentQuestId
        ? CurriculumContextBridge.extractLessonKeyPairs(currentQuestId, selectedSubjectId)
        : [],
    [currentQuestId, selectedSubjectId]
  );
  const hasTopicDeck = topicPairs.length >= 2;
  const activeTopicMode = hasTopicDeck && deckMode === 'topic';

  const gamesList = useMemo(() => {
    const loaded = DevelopmentalContentService.getRewardMiniGameData().gamesMeta;
    return loaded.length > 0 ? loaded : FALLBACK_GAMES;
  }, []);

  const { claimRewardGameBonus } = useEconomyAccountsStore();
  const { notify } = useFeedbackStore();

  const handleGameFinished = () => {
    setFinished(true);
    const claimId = sourceKey ? `${sourceKey}::${selectedGame}` : '';
    if (claimId) {
      const credited = claimRewardGameBonus(claimId, 1, 10, 'Нагорода за спокійну міні-гру');
      setClaimedNow(credited);
      if (credited) {
        notify('Отримано +10 операційних балів та +1 🪙 жетон за коротку гру!', 'success');
      }
    }
  };

  const handleRestart = (nextGame: RewardMiniGameConfig['id'] = selectedGame) => {
    setSelectedGame(nextGame);
    setFinished(false);
    setClaimedNow(false);
    setCompletedRunId((c) => c + 1);
  };

  const handleToggleDeckMode = (nextMode: 'classic' | 'topic') => {
    setDeckMode(nextMode);
    setFinished(false);
    setClaimedNow(false);
    setCompletedRunId((c) => c + 1);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🎮 Коротка гра-нагорода"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Спокійний відпочинок із чітким фіналом (3 раунди без нескінченної стрічки).
        </p>

        {/* Game Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          {gamesList.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => handleRestart(g.id)}
              className={`p-2 rounded-[var(--radius-sm)] border text-left transition-colors cursor-pointer ${
                selectedGame === g.id
                  ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
              }`}
            >
              <div className="text-xs font-extrabold">{g.title}</div>
              <div className="text-[10px] opacity-80">{g.subtitle}</div>
            </button>
          ))}
        </div>

        {/* Classic vs Lesson Pairs mode toggle (for memory pairs & balance/rounds) */}
        {hasTopicDeck && (selectedGame === 'pairs' || selectedGame === 'buckets') && (
          <div className="flex flex-wrap gap-1.5 p-1 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-[11px] font-bold">
            <button
              type="button"
              onClick={() => handleToggleDeckMode('classic')}
              className={`flex-1 py-1.5 px-2.5 rounded cursor-pointer transition-colors ${
                deckMode === 'classic'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              🌿 Спокійна класика
            </button>
            <button
              type="button"
              onClick={() => handleToggleDeckMode('topic')}
              className={`flex-1 py-1.5 px-2.5 rounded cursor-pointer transition-colors ${
                deckMode === 'topic'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              📚 Закріплення теми (пари з уроку)
            </button>
          </div>
        )}

        {/* Active finite game or completion state */}
        {finished ? (
          <div className="p-5 bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)] rounded-[var(--radius-md)] text-center space-y-3">
            <div className="text-2xl">✨</div>
            <h4 className="text-sm font-extrabold">Коротку гру завершено!</h4>
            <p className="text-xs leading-relaxed">
              {claimedNow
                ? 'Нагорода зарахована: +10 до операційного бюджету та +1 🪙 жетон.'
                : 'Чудовий результат! Основну нагороду за цей етап уже отримано раніше.'}
            </p>
            <div className="flex flex-wrap gap-2 justify-center pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => handleRestart(selectedGame)}>
                ↻ Зіграти ще раз
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={onClose}>
                Повернутися
              </Button>
            </div>
          </div>
        ) : (
          <div
            key={`${selectedGame}_${deckMode}_${completedRunId}`}
            className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)]"
          >
            {selectedGame === 'mosaic' && <SymmetryMosaicGame onFinished={handleGameFinished} />}
            {selectedGame === 'pairs' && (
              <QuietMemoryGame
                onFinished={handleGameFinished}
                topicPairs={topicPairs}
                useTopicMode={activeTopicMode}
              />
            )}
            {selectedGame === 'buckets' &&
              (activeTopicMode ? (
                <TopicQuickRoundsGame onFinished={handleGameFinished} topicPairs={topicPairs} />
              ) : (
                <BudgetBalanceGame onFinished={handleGameFinished} />
              ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
