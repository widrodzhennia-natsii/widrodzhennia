// Етап 3 (P1): Асоціативна 15-секундна візуальна когнітивна капча за предметами
// Детальний план: fix_tech_patch/future_plans/STAGE_3_ECONOMY_CAPTCHA_AND_FINANCE.md

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { RichBlockText } from '../../components/ui/RichBlockText';
import type { BruteForceReason } from '../../hooks/useAttemptTracker';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import {
  CurriculumContextBridge,
  normalizeSubjectCategory,
  truncateAtWordBoundary,
} from '../../services/pedagogy/curriculumContextBridge';
import { useSessionStore } from '../../core/state/useSessionStore';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';

export type CaptchaVisualKind =
  | 'rect_area'
  | 'triangle_angle'
  | 'sentence_subject'
  | 'sentence_modifier'
  | 'history_anchor'
  | 'physics_circuit'
  | 'logic_and_gate'
  | 'music_rhythm'
  | 'general_scale';

export interface VisualAssociativePuzzle {
  id: string;
  subjectId: string;
  prompt: string;
  visualKind?: CaptchaVisualKind;
  caption: string;
  anchorLabel?: string;
  options: Array<{ id: string; label: string; hint?: string }>;
  correctOptionId: string;
}

const FALLBACK_PUZZLE: VisualAssociativePuzzle = {
  id: 'general_scale',
  subjectId: 'general',
  prompt: 'Яка головна умова рівноваги на зображених важільних терезах?',
  visualKind: 'general_scale',
  caption: 'Ліве плече = Праве плече',
  options: [
    { id: 'equal', label: 'Однакова маса або однаковий добуток сили на плече' },
    { id: 'random', label: 'Перевага будь-якої чаші прискорює розв’язок' },
    { id: 'ignore', label: 'Достатньо знати лише одну сторону без порівняння' },
  ],
  correctOptionId: 'equal',
};

function hashSeed(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = hashSeed(seedStr) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Returns an SVG visual ONLY when the contextual question text genuinely matches
 * that diagram. Prevents misleading unrelated drawings (e.g. a rectangle on fractions).
 */
export function resolveMatchingVisualKind(
  subjectId: string,
  contextText: string
): CaptchaVisualKind | undefined {
  const cat = normalizeSubjectCategory(subjectId);
  const text = (contextText || '').toLowerCase();
  if (!text.trim()) return undefined;

  if (
    (cat.includes('math') || cat.includes('alg') || cat.includes('geom')) &&
    /прямокут|площ[аіу]|периметр|сторо[наи]\s+[abаб]|a\s*[·*×x]\s*b/.test(text)
  ) {
    return 'rect_area';
  }
  if (
    (cat.includes('math') || cat.includes('alg') || cat.includes('geom')) &&
    /прямий\s+кут|прямокутн\w*\s+трикут|90\s*°/.test(text)
  ) {
    return 'triangle_angle';
  }
  if (
    (cat.includes('ukrain') || cat.includes('mova') || cat.includes('lit') || cat.includes('lang')) &&
    /підмет|головн\w*\s+член\w*\s+речен/.test(text)
  ) {
    return 'sentence_subject';
  }
  if (
    (cat.includes('ukrain') || cat.includes('mova') || cat.includes('lit') || cat.includes('lang')) &&
    /означенн|хвиляст/.test(text)
  ) {
    return 'sentence_modifier';
  }
  if (
    (cat.includes('history') || cat.includes('civic')) &&
    /хронолог|стрічк\w*\s+часу|стріл\w*\s+часу|столітт|епох/.test(text)
  ) {
    return 'history_anchor';
  }
  if (
    (cat.includes('physics') || cat.includes('chem') || cat.includes('science')) &&
    /електричн\w*\s+кол|вимикач|сил[аи]\s+струм|замикан|розмикан|закон\s+ома/.test(text)
  ) {
    return 'physics_circuit';
  }
  if (
    (cat.includes('info') || cat.includes('cyber') || cat.includes('tech')) &&
    /логічн\w*\s+(елемент|вентиль|операц)|кон['’]юнкц|\band\b/.test(text)
  ) {
    return 'logic_and_gate';
  }
  if (
    (cat.includes('music') || cat.includes('art')) &&
    /ритм|такт|четвертн|розмір\s+\d+\/\d+|дол[яіею]/.test(text)
  ) {
    return 'music_rhythm';
  }
  if (/терез|рівноваг|важіл/.test(text)) {
    return 'general_scale';
  }
  return undefined;
}

export function buildContextualCaptchaPuzzle(params: {
  subjectId: string;
  blockId: string;
  questId?: string | null;
  conceptId?: string;
  cycleIndex?: number;
}): VisualAssociativePuzzle | null {
  const { subjectId, blockId, questId, conceptId, cycleIndex = 0 } = params;
  if (!questId) return null;

  const allTargets = CurriculumContextBridge.extractLessonMisconceptionTargets(questId, subjectId);
  const allPairs = CurriculumContextBridge.extractLessonKeyPairs(questId, subjectId);
  const seed = `${questId}::${blockId}::${cycleIndex}`;

  // Prioritize targets matching the active block or conceptId so hints stay on-topic
  const scopedTargets = conceptId
    ? allTargets.filter((t) => t.conceptId === conceptId || t.id === blockId)
    : allTargets.filter((t) => t.id === blockId);
  const targetPool = scopedTargets.length > 0 ? scopedTargets : allTargets;

  if (targetPool.length > 0) {
    const chosen = targetPool[(hashSeed(`${questId}::${blockId}`) + cycleIndex) % targetPool.length];
    const cleanFormula = chosen.formulaText ? stripInlineMarkup(chosen.formulaText) : '';
    const cleanRule = stripInlineMarkup(chosen.ruleSummary);
    const cleanTitle = stripInlineMarkup(chosen.title);
    const correctLabel = cleanFormula
      ? `${cleanFormula} (${truncateAtWordBoundary(cleanRule, 80)})`
      : truncateAtWordBoundary(cleanRule, 125);

    const visualKind = resolveMatchingVisualKind(
      subjectId,
      `${cleanTitle} ${cleanFormula} ${cleanRule}`
    );

    // Only use genuine distractors / concise sibling rules & key pairs — never raw diagnosticFeedback prose
    const distractorPool: string[] = [];
    chosen.distractors.forEach((d) => {
      const cd = truncateAtWordBoundary(stripInlineMarkup(d || ''), 115);
      if (cd) distractorPool.push(cd);
    });
    allTargets.forEach((other) => {
      if (other.id !== chosen.id) {
        const text = stripInlineMarkup(other.formulaText || other.ruleSummary);
        if (text) distractorPool.push(truncateAtWordBoundary(text, 115));
      }
    });
    allPairs.forEach((kp) => {
      const right = stripInlineMarkup(kp.right || '');
      if (right && !correctLabel.toLowerCase().includes(right.slice(0, 18).toLowerCase())) {
        distractorPool.push(truncateAtWordBoundary(right, 115));
      }
    });

    const uniqueDistractors = Array.from(
      new Set(
        distractorPool
          .map((d) => d.trim())
          .filter((d) => d.length >= 4 && d.toLowerCase() !== correctLabel.toLowerCase())
      )
    );

    const fallbackDistractors = [
      'Дія виконується навмання без перевірки правила уроку',
      'Показники різних величин поєднуються без урахування одиниць',
      'Головне правило теми не впливає на розв’язок цього завдання',
    ];
    for (const fb of fallbackDistractors) {
      if (uniqueDistractors.length >= 3) break;
      if (!uniqueDistractors.includes(fb)) uniqueDistractors.push(fb);
    }

    const rawOptions = [
      { id: 'ctx_correct', label: correctLabel },
      ...uniqueDistractors.slice(0, 3).map((lbl, idx) => ({
        id: `ctx_dist_${idx}`,
        label: lbl,
      })),
    ];

    return {
      id: `ctx_${questId}_${chosen.id}_${cycleIndex}`,
      subjectId: normalizeSubjectCategory(subjectId) || 'general',
      prompt: `Згадайте правило уроку для «${cleanTitle}»:`,
      visualKind,
      caption: visualKind ? `Контекст теми: ${cleanTitle}` : 'Опорне правило поточного уроку',
      anchorLabel: visualKind ? undefined : cleanTitle,
      options: seededShuffle(rawOptions, seed),
      correctOptionId: 'ctx_correct',
    };
  }

  const scopedPairs = conceptId
    ? allPairs.filter((p) => p.conceptId === conceptId)
    : [];
  const pairPool = scopedPairs.length >= 2 ? scopedPairs : allPairs;

  if (pairPool.length >= 3) {
    const chosenIdx = (hashSeed(`${questId}::${blockId}`) + cycleIndex) % pairPool.length;
    const chosenPair = pairPool[chosenIdx];
    const cleanLeft = stripInlineMarkup(chosenPair.left);
    const cleanRight = stripInlineMarkup(chosenPair.right);
    const visualKind = resolveMatchingVisualKind(subjectId, `${cleanLeft} ${cleanRight}`);
    const distractors = pairPool
      .filter((_, i) => i !== chosenIdx)
      .slice(0, 3)
      .map((kp, idx) => ({
        id: `ctx_pair_d_${idx}`,
        label: truncateAtWordBoundary(stripInlineMarkup(kp.right), 115),
      }));

    return {
      id: `ctx_pair_${questId}_${chosenPair.id}_${cycleIndex}`,
      subjectId: normalizeSubjectCategory(subjectId) || 'general',
      prompt: `Що відповідає поняттю з уроку «${cleanLeft}»?`,
      visualKind,
      caption: visualKind ? `Ключова пара: ${cleanLeft}` : 'Ключове поняття поточного уроку',
      anchorLabel: visualKind ? undefined : cleanLeft,
      options: seededShuffle([{ id: 'ctx_correct', label: cleanRight }, ...distractors], seed),
      correctOptionId: 'ctx_correct',
    };
  }

  return null;
}

const pickSubjectPuzzle = (
  subjectId: string,
  blockId: string,
  questId?: string | null,
  cycleIndex = 0,
  conceptId?: string
): VisualAssociativePuzzle => {
  // Always prefer contextual lesson puzzles first (rotating through targets per cycle)
  const contextual = buildContextualCaptchaPuzzle({
    subjectId,
    blockId,
    questId,
    conceptId,
    cycleIndex,
  });
  if (contextual) return contextual;

  const loaded = DevelopmentalContentService.getVisualCaptchaPuzzles();
  const bank: VisualAssociativePuzzle[] = loaded.length > 0 ? loaded : [FALLBACK_PUZZLE];
  const clean = (subjectId || '').toLowerCase();
  const candidates = bank.filter((p) => {
    if (clean.includes('math') || clean.includes('alg') || clean.includes('geom')) {
      return p.subjectId === 'math';
    }
    if (clean.includes('ukrain') || clean.includes('mova') || clean.includes('lit')) {
      return p.subjectId === 'ukrainian';
    }
    if (clean.includes('history')) return p.subjectId === 'history';
    if (clean.includes('physics') || clean.includes('chem')) return p.subjectId === 'physics';
    if (clean.includes('info') || clean.includes('cyber') || clean.includes('tech')) {
      return p.subjectId === 'informatics';
    }
    if (clean.includes('music') || clean.includes('art')) return p.subjectId === 'music';
    return p.subjectId === 'general' || p.subjectId === 'math';
  });

  const pool = candidates.length > 0 ? candidates : bank;
  const picked = pool[(hashSeed(blockId) + cycleIndex) % pool.length];
  return {
    ...picked,
    options: seededShuffle(picked.options, `${blockId}_${picked.id}_${cycleIndex}`),
  };
};

const PuzzleSvgArt: React.FC<{ kind: CaptchaVisualKind }> = ({ kind }) => {
  const strokeMain = 'var(--primary-dark)';
  const accent = 'var(--accent)';
  const muted = 'var(--text-muted)';
  const fillSoft = 'var(--hl-bg)';

  return (
    <svg
      viewBox="0 0 240 84"
      className="w-full max-w-[260px] h-[84px] mx-auto block"
      role="img"
      aria-label="Візуальна асоціація"
    >
      {kind === 'rect_area' && (
        <>
          <rect x="48" y="14" width="144" height="54" rx="4" fill={fillSoft} stroke={strokeMain} strokeWidth="2.5" />
          <line x1="56" y1="26" x2="184" y2="26" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1="56" y1="41" x2="184" y2="41" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1="56" y1="56" x2="184" y2="56" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="120" y="10" textAnchor="middle" fontSize="11" fontWeight="700" fill={strokeMain}>a</text>
          <text x="34" y="45" textAnchor="middle" fontSize="11" fontWeight="700" fill={strokeMain}>b</text>
        </>
      )}

      {kind === 'triangle_angle' && (
        <>
          <polygon points="56,68 186,68 56,16" fill={fillSoft} stroke={strokeMain} strokeWidth="2.5" />
          <polyline points="56,52 72,52 72,68" fill="none" stroke={accent} strokeWidth="2.5" />
          <text x="92" y="59" fontSize="11" fontWeight="700" fill={accent}>90°</text>
        </>
      )}

      {kind === 'sentence_subject' && (
        <>
          <text x="120" y="34" textAnchor="middle" fontSize="15" fontWeight="700" fill={strokeMain}>
            Команда будує модель
          </text>
          <line x1="42" y1="45" x2="108" y2="45" stroke={accent} strokeWidth="3" />
          <text x="75" y="64" textAnchor="middle" fontSize="11" fontWeight="700" fill={muted}>Хто?</text>
        </>
      )}

      {kind === 'sentence_modifier' && (
        <>
          <text x="120" y="34" textAnchor="middle" fontSize="15" fontWeight="700" fill={strokeMain}>
            Точний розрахунок
          </text>
          <path
            d="M 46 46 Q 54 40 62 46 T 78 46 T 94 46 T 110 46"
            fill="none"
            stroke={accent}
            strokeWidth="2.8"
          />
          <text x="78" y="66" textAnchor="middle" fontSize="11" fontWeight="700" fill={muted}>Який?</text>
        </>
      )}

      {kind === 'history_anchor' && (
        <>
          <line x1="24" y1="42" x2="210" y2="42" stroke={strokeMain} strokeWidth="2.5" />
          <polygon points="210,36 224,42 210,48" fill={accent} />
          <circle cx="58" cy="42" r="6" fill={fillSoft} stroke={accent} strokeWidth="2.5" />
          <circle cx="120" cy="42" r="6" fill={fillSoft} stroke={accent} strokeWidth="2.5" />
          <circle cx="180" cy="42" r="6" fill={fillSoft} stroke={accent} strokeWidth="2.5" />
          <text x="58" y="66" textAnchor="middle" fontSize="10" fontWeight="700" fill={muted}>XVI ст.</text>
          <text x="120" y="26" textAnchor="middle" fontSize="10" fontWeight="700" fill={strokeMain}>Подія А</text>
          <text x="180" y="66" textAnchor="middle" fontSize="10" fontWeight="700" fill={muted}>Подія Б</text>
        </>
      )}

      {kind === 'physics_circuit' && (
        <>
          <line x1="36" y1="48" x2="92" y2="48" stroke={strokeMain} strokeWidth="2.5" />
          <circle cx="92" cy="48" r="4" fill={accent} />
          <line x1="92" y1="48" x2="144" y2="24" stroke={accent} strokeWidth="3" />
          <circle cx="148" cy="48" r="4" fill={accent} />
          <line x1="148" y1="48" x2="204" y2="48" stroke={strokeMain} strokeWidth="2.5" />
          <text x="120" y="72" textAnchor="middle" fontSize="11" fontWeight="700" fill={muted}>Розрив / замикання</text>
        </>
      )}

      {kind === 'logic_and_gate' && (
        <>
          <line x1="40" y1="28" x2="82" y2="28" stroke={strokeMain} strokeWidth="2.5" />
          <line x1="40" y1="54" x2="82" y2="54" stroke={strokeMain} strokeWidth="2.5" />
          <path d="M 82 18 L 122 18 A 23 23 0 0 1 122 64 L 82 64 Z" fill={fillSoft} stroke={strokeMain} strokeWidth="2.5" />
          <line x1="145" y1="41" x2="196" y2="41" stroke={accent} strokeWidth="2.5" />
          <text x="106" y="45" textAnchor="middle" fontSize="13" fontWeight="800" fill={strokeMain}>&amp;</text>
          <text x="30" y="32" textAnchor="middle" fontSize="11" fontWeight="700" fill={muted}>A</text>
          <text x="30" y="58" textAnchor="middle" fontSize="11" fontWeight="700" fill={muted}>B</text>
        </>
      )}

      {kind === 'music_rhythm' && (
        <>
          <line x1="36" y1="56" x2="204" y2="56" stroke={muted} strokeWidth="1.5" />
          <ellipse cx="86" cy="54" rx="9" ry="6" fill={strokeMain} />
          <line x1="94" y1="54" x2="94" y2="20" stroke={strokeMain} strokeWidth="2.5" />
          <ellipse cx="146" cy="54" rx="9" ry="6" fill={accent} />
          <line x1="154" y1="54" x2="154" y2="20" stroke={accent} strokeWidth="2.5" />
          <text x="120" y="76" textAnchor="middle" fontSize="11" fontWeight="700" fill={muted}>♩ + ♩ = 2 долі</text>
        </>
      )}

      {kind === 'general_scale' && (
        <>
          <polygon points="120,38 110,66 130,66" fill={fillSoft} stroke={strokeMain} strokeWidth="2" />
          <line x1="52" y1="38" x2="188" y2="38" stroke={strokeMain} strokeWidth="3" />
          <rect x="44" y="20" width="24" height="14" rx="2" fill={accent} />
          <rect x="172" y="20" width="24" height="14" rx="2" fill={accent} />
          <text x="120" y="24" textAnchor="middle" fontSize="12" fontWeight="800" fill={strokeMain}>=</text>
        </>
      )}
    </svg>
  );
};

interface VisualAssociativeCaptchaProps {
  blockId: string;
  subjectId?: string;
  questId?: string | null;
  conceptId?: string;
  durationSec: number;
  bruteForceReason: BruteForceReason;
  captchaCyclesCompleted: number;
  captchaMaxCycles: number;
  onComplete: () => void;
  onSwitchToAlternatives: () => void;
}

export const VisualAssociativeCaptcha: React.FC<VisualAssociativeCaptchaProps> = ({
  blockId,
  subjectId = '',
  questId,
  conceptId,
  durationSec,
  bruteForceReason,
  captchaCyclesCompleted,
  captchaMaxCycles,
  onComplete,
  onSwitchToAlternatives,
}) => {
  const sessionQuestId = useSessionStore((s) => s.currentQuestId);
  const resolvedQuestId = questId ?? sessionQuestId;
  const puzzle = useMemo(
    () => pickSubjectPuzzle(subjectId, blockId, resolvedQuestId, captchaCyclesCompleted, conceptId),
    [subjectId, blockId, resolvedQuestId, captchaCyclesCompleted, conceptId]
  );
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(5, durationSec));
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [wrongNotice, setWrongNotice] = useState<string | null>(null);
  const [quickUnlockReady, setQuickUnlockReady] = useState(false);

  useEffect(() => {
    setSecondsLeft(Math.max(5, durationSec));
    setPickedId(null);
    setWrongNotice(null);
    setQuickUnlockReady(false);
  }, [blockId, durationSec, captchaCyclesCompleted]);

  const isSolved = pickedId === puzzle.correctOptionId;

  useEffect(() => {
    if (secondsLeft <= 0 || isSolved) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft, isSolved]);

  // Immediately release artificial countdown wait after a correct answer (0.5s gentle transition)
  useEffect(() => {
    if (!isSolved) {
      setQuickUnlockReady(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setQuickUnlockReady(true);
      setSecondsLeft(0);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [isSolved]);

  const timerReady = secondsLeft === 0 || quickUnlockReady;
  const canFinish = timerReady && isSolved;

  const reasonText =
    bruteForceReason === 'rapid_clicks'
      ? 'Спроби надходили надто швидко поспіль. Зробіть спокійний вдих і перегляньте візуальну підказку.'
      : bruteForceReason === 'sequential_guessing'
      ? 'Помічено послідовний підбір варіантів. Коротке зіставлення допоможе згадати ключовий образ правила.'
      : 'Кілька спроб не збіглися з еталоном. Спокійна візуальна асоціація поверне чіткість уваги.';

  const handleSelectOption = (optionId: string) => {
    setPickedId(optionId);
    if (optionId === puzzle.correctOptionId) {
      setWrongNotice(null);
    } else {
      setWrongNotice('Погляньте на схему вище ще раз і оберіть точну пару.');
    }
  };

  return (
    <div className="space-y-3">
      {/* Calm countdown bar */}
      <div className="p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--primary-dark)]">
          <span>⏱️ Спокійна 15-сек візуальна пауза</span>
          <span className="tabular-nums font-mono px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)]">
            {timerReady ? 'Готово' : `${secondsLeft} с`}
          </span>
        </div>

        <p className="text-xs text-[var(--text)] leading-relaxed">{reasonText}</p>

        <div className="h-2 w-full rounded-full overflow-hidden bg-[var(--surface)] border border-[var(--border)]">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-300"
            style={{
              width: `${
                durationSec > 0
                  ? Math.min(100, Math.round(((Math.max(5, durationSec) - secondsLeft) / Math.max(5, durationSec)) * 100))
                  : 100
              }%`,
            }}
          />
        </div>
      </div>

      {/* Subject-adaptive visual association card */}
      <div className="p-3.5 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-3">
        <div className="space-y-1">
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text)] block break-words leading-snug">
            🔍 {puzzle.visualKind ? 'Візуальне зіставлення' : 'Ключове правило теми'}: {stripInlineMarkup(puzzle.prompt)}
          </span>
        </div>

        <div className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] text-center space-y-1.5">
          {puzzle.visualKind ? (
            <PuzzleSvgArt kind={puzzle.visualKind} />
          ) : (
            <div className="px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-xs sm:text-sm font-extrabold text-[var(--hl-text)] break-words leading-snug">
              📌 {stripInlineMarkup(puzzle.anchorLabel || puzzle.caption)}
            </div>
          )}
          <div className="text-[11px] font-semibold text-[var(--text-muted)] break-words leading-snug">
            {stripInlineMarkup(puzzle.caption)}
          </div>
        </div>

        <div className="space-y-2">
          {puzzle.options.map((opt) => {
            const selected = pickedId === opt.id;
            const correct = opt.id === puzzle.correctOptionId;
            return (
              <Button
                key={opt.id}
                type="button"
                variant={selected ? (correct ? 'primary' : 'outline') : 'outline'}
                size="sm"
                onClick={() => handleSelectOption(opt.id)}
                className="w-full !flex-nowrap !items-start justify-start text-left h-auto py-2.5 px-3 gap-2"
              >
                <span className="shrink-0 mt-0.5 leading-none">{selected ? (correct ? '✓' : '✕') : '○'}</span>
                <span className="min-w-0 flex-1 text-left break-words leading-snug">
                  <RichBlockText inline text={opt.label} />
                </span>
              </Button>
            );
          })}
        </div>

        {wrongNotice && (
          <div className="status-panel status-panel--warning text-xs break-words leading-snug">{wrongNotice}</div>
        )}
        {isSolved && (
          <div className="status-panel status-panel--success text-xs break-words leading-snug">
            ✓ Асоціацію знайдено точно! {timerReady ? 'Можна повертатися до завдання.' : 'Хвильку — відкриваємо повернення...'}
          </div>
        )}
      </div>

      {/* Confirm & optional escalation */}
      <div className="flex flex-col sm:flex-row gap-2">
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!canFinish}
          onClick={onComplete}
          className="flex-1"
        >
          {timerReady
            ? isSolved
              ? '✓ Повернутися до спроби (+5 до саморегуляції)'
              : 'Оберіть візуальну пару вище'
            : `Зачекайте ще ${secondsLeft} с...`}
        </Button>

        {captchaCyclesCompleted + 1 >= captchaMaxCycles && (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={onSwitchToAlternatives}
          >
            💡 Мені потрібна підказка
          </Button>
        )}
      </div>
    </div>
  );
};
