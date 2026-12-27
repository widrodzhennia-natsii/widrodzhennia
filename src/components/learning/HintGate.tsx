import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { HistoryQuestion } from './HistoryQuestion';
import { CatchFormulaMiniGame } from './CatchFormulaMiniGame';
import {
  ConceptMatchMiniGame,
  PatternSequenceMiniGame,
  FocusSortMiniGame,
} from './CalmMiniGames';
import { HintGateMode, HintGateQuestion } from '../../hooks/useHintGate';
import { BruteForceReason } from '../../hooks/useAttemptTracker';
import { RichBlockText } from '../ui/RichBlockText';
import type { VarMap } from '../../core/vars/var-engine';
import { VisualAssociativeCaptcha } from '../../features/captcha/VisualAssociativeCaptcha';
import type { StoryBlock } from '../../core/contracts/campaign.contract';
import {
  DEFAULT_HINT_OPERATING_COST,
  useEconomyAccountsStore,
} from '../../features/economy/useEconomyAccountsStore';
import {
  buildAlternativePerspectiveText,
  buildHintLadder,
} from './hintLadderBuilder';

interface HintGateProps {
  isOpen: boolean;
  onClose: () => void;
  mode: HintGateMode;
  onChangeMode: (mode: HintGateMode) => void;
  blockId: string;
  subjectId?: string;
  questId?: string | null;
  hintText: string;
  vars?: VarMap;
  step?: StoryBlock;
  theoryStep?: StoryBlock;
  profileSeed?: string;
  variantNonce?: number;
  question: HintGateQuestion;
  customSteps?: string[];
  isUnlocked: boolean;
  initialLadderLevel?: 1 | 2 | 3 | 4;
  showRefreshEvent?: boolean;
  onUnlock: () => void;
  onAdvanceLadder?: (level: 1 | 2 | 3 | 4) => void;
  onRetryFreshVariant?: () => void;
  onRequestWarmupScaffold?: () => void;
  onRequestCareBreak?: () => void;
  careExerciseTitle?: string;
  careExerciseDurationSec?: number;
  playHintUnlockedSound?: () => void;
  captchaDurationSec: number;
  captchaCyclesCompleted: number;
  captchaMaxCycles: number;
  bruteForceReason: BruteForceReason;
  onCompleteCaptcha: () => void;
  canReturnToTheory: boolean;
  onJumpToTheory?: () => void;
  resources: { wood: number; stone: number; energy: number };
  onSpendForHint?: (cost: { wood?: number; energy?: number }) => boolean;
}

type MiniGameKind = 'algorithm' | 'pairs' | 'pattern' | 'sort';
type AlternativesTab = 'resources' | 'minigame' | 'question';

export const HintGate: React.FC<HintGateProps> = ({
  isOpen,
  onClose,
  mode,
  onChangeMode,
  blockId,
  subjectId = '',
  questId = null,
  hintText,
  vars,
  step,
  theoryStep,
  profileSeed,
  variantNonce,
  question,
  customSteps,
  isUnlocked,
  initialLadderLevel = 1,
  showRefreshEvent = false,
  onUnlock,
  onAdvanceLadder,
  onRetryFreshVariant,
  onRequestWarmupScaffold,
  onRequestCareBreak,
  careExerciseTitle,
  careExerciseDurationSec,
  playHintUnlockedSound,
  captchaDurationSec,
  captchaCyclesCompleted,
  captchaMaxCycles,
  bruteForceReason,
  onCompleteCaptcha,
  canReturnToTheory,
  onJumpToTheory,
  resources,
  onSpendForHint,
}) => {
  const [unlockedState, setUnlockedState] = useState(isUnlocked);
  const [ladderLevel, setLadderLevel] = useState<1 | 2 | 3 | 4>(initialLadderLevel);
  const [showAltPerspective, setShowAltPerspective] = useState(false);
  const [activeTab, setActiveTab] = useState<AlternativesTab>('resources');
  const [miniGameKind, setMiniGameKind] = useState<MiniGameKind>('pairs');
  const [resourceFeedback, setResourceFeedback] = useState<string | null>(null);

  const { accounts, spendOperatingForHint } = useEconomyAccountsStore();

  useEffect(() => {
    setUnlockedState(isUnlocked);
    setLadderLevel(initialLadderLevel);
    setShowAltPerspective(false);
    setResourceFeedback(null);
    if (isOpen) {
      setActiveTab(mode === 'alternatives' ? 'minigame' : 'resources');
    }
  }, [isUnlocked, isOpen, question.id, mode, blockId, initialLadderLevel]);

  const ladderSteps = React.useMemo(
    () =>
      buildHintLadder({
        hintText,
        explanation: question.explanation,
        step,
        theoryStep,
        vars,
        profileSeed,
        questId: questId || undefined,
        blockId,
        variantNonce,
      }),
    [hintText, question.explanation, step, theoryStep, vars, profileSeed, questId, blockId, variantNonce]
  );

  const altPerspectiveText = React.useMemo(
    () => buildAlternativePerspectiveText({ step, theoryStep, hintText }),
    [step, theoryStep, hintText]
  );

  const setStepLevel = (lvl: 1 | 2 | 3 | 4) => {
    setLadderLevel(lvl);
    onAdvanceLadder?.(lvl);
  };

  const handleSuccess = () => {
    setUnlockedState(true);
    setStepLevel(1);
    onUnlock();
    playHintUnlockedSound?.();
  };

  const handleOperatingUnlock = () => {
    const res = spendOperatingForHint(
      DEFAULT_HINT_OPERATING_COST,
      'Пряма підказка до завдання'
    );
    if (res.ok) {
      setResourceFeedback(null);
      handleSuccess();
    } else {
      setResourceFeedback(
        `На операційному рахунку недостатньо балів (${accounts.operating} із ${DEFAULT_HINT_OPERATING_COST}). Резервний фонд (${accounts.reserve}) захищено — перегляньте теорію безкоштовно (0 ₴) або відкрийте підказку через міні-гру.`
      );
    }
  };

  const handleResourceUnlock = (cost: { wood?: number; energy?: number }, label: string) => {
    if (!onSpendForHint) return;
    const paid = onSpendForHint(cost);
    if (paid) {
      setResourceFeedback(null);
      handleSuccess();
    } else {
      setResourceFeedback(
        `Недостатньо ресурсу для обміну (${label}). Оберіть повернення до теорії (0 ₴) або спокійну міні-гру.`
      );
    }
  };

  const handleConfirmCaptcha = () => {
    onCompleteCaptcha();
    onClose();
  };

  const refreshSupportPanel = showRefreshEvent ? (
    <div
      role="region"
      aria-label="Освіжаючі варіанти підтримки"
      className="p-3 bg-[var(--ok-bg)] border border-[var(--ok-border)] rounded-[var(--radius-sm)] space-y-2 text-xs"
    >
      <div className="font-extrabold text-[var(--ok-text)]">
        🌱 Відчуваєш, що задача трохи втомила? Це нормально — обери, як зручніше продовжити:
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowAltPerspective((v) => !v)}
          className="h-auto py-2 whitespace-normal break-words leading-snug text-center"
        >
          🔍 Інший погляд
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onClose();
            if (onRequestWarmupScaffold) onRequestWarmupScaffold();
            else onRetryFreshVariant?.();
          }}
          className="h-auto py-2 whitespace-normal break-words leading-snug text-center"
        >
          🧩 Розігрів (легші числа)
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onClose();
            onRequestCareBreak?.();
          }}
          className="h-auto py-2 whitespace-normal break-words leading-snug text-center"
        >
          {careExerciseTitle
            ? `🌿 ${careExerciseTitle} (${careExerciseDurationSec ?? 20} с)`
            : '🌿 Пауза 20 с (без штрафу)'}
        </Button>
      </div>
      {showAltPerspective && (
        <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] leading-relaxed">
          <RichBlockText text={altPerspectiveText} vars={vars} />
        </div>
      )}
    </div>
  ) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={mode === 'captcha' ? () => {} : onClose}
      title={
        unlockedState
          ? 'Покрокова підказка'
          : mode === 'captcha'
          ? 'Коротка пауза осмислення'
          : 'Підказки та безкоштовний конспект'
      }
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Always-free return to nearest theory rule */}
        {canReturnToTheory && onJumpToTheory && (
          <div className="p-3 bg-[var(--ok-bg)] border border-[var(--ok-border)] rounded-[var(--radius-sm)] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--ok-text)] flex-prose-safe">
              📖 Повернення до правила теорії завжди безкоштовне (0 ₴ · чернетка збережеться)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onJumpToTheory();
              }}
            >
              Переглянути теорію (0 ₴)
            </Button>
          </div>
        )}

        {unlockedState ? (
          <div className="space-y-3">
            {/* Progressive 4-step hint ladder selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="tablist" aria-label="Рівні підказки">
              {ladderSteps.map((ls) => {
                const isActive = ls.level === ladderLevel;
                const isRevealed = ls.level <= ladderLevel;
                return (
                  <button
                    key={ls.level}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setStepLevel(ls.level)}
                    className={`px-2 py-1.5 rounded-[var(--radius-sm)] border text-[11px] font-bold leading-tight text-center break-words transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                        : isRevealed
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {ls.level}. {ls.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Revealed steps up to current ladderLevel */}
            <div className="space-y-2">
              {ladderSteps
                .filter((ls) => ls.level <= ladderLevel)
                .map((ls) => (
                  <div
                    key={ls.level}
                    className={`p-3.5 rounded-[var(--radius-sm)] border space-y-1.5 ${
                      ls.level === ladderLevel
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] opacity-90'
                    }`}
                  >
                    <h4 className="text-xs font-extrabold text-[var(--hl-text)] uppercase tracking-wide">
                      {ls.level === 1 ? '🧭' : ls.level === 2 ? '🧩' : ls.level === 3 ? '📘' : '💡'}{' '}
                      {ls.title}
                    </h4>
                    <div className="text-sm font-semibold text-[var(--text)] leading-relaxed">
                      <RichBlockText text={ls.body} vars={ls.vars} />
                    </div>
                  </div>
                ))}
            </div>

            {/* Next step / Active consolidation action */}
            <div className="flex flex-col sm:flex-row gap-2">
              {ladderLevel < 4 ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setStepLevel((ladderLevel + 1) as 1 | 2 | 3 | 4)}
                  className="flex-1 h-auto py-2 whitespace-normal break-words leading-snug text-center"
                >
                  {ladderLevel === 1
                    ? '🧩 Показати перший хід / формулу →'
                    : ladderLevel === 2
                    ? '📘 Розібрати схожий приклад →'
                    : '💡 Показати повне пояснення →'}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onRetryFreshVariant?.();
                  }}
                  className="flex-1 h-auto py-2 whitespace-normal break-words leading-snug text-center"
                >
                  ✨ Зрозумів(ла) принцип — спробую новий варіант
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                className="h-auto py-2 whitespace-normal break-words leading-snug text-center"
              >
                До завдання
              </Button>
            </div>

            {refreshSupportPanel}
          </div>
        ) : mode === 'captcha' ? (
          <div className="space-y-3">
            <VisualAssociativeCaptcha
              blockId={blockId || question.id || 'hint_captcha'}
              conceptId={(step as { conceptId?: string } | undefined)?.conceptId}
              subjectId={subjectId}
              questId={questId}
              durationSec={captchaDurationSec}
              bruteForceReason={bruteForceReason}
              captchaCyclesCompleted={captchaCyclesCompleted}
              captchaMaxCycles={captchaMaxCycles}
              onComplete={handleConfirmCaptcha}
              onSwitchToAlternatives={() => onChangeMode('alternatives')}
            />
            {refreshSupportPanel}
          </div>
        ) : (
          <div className="space-y-3">
            {refreshSupportPanel}
            {mode === 'alternatives' && !showRefreshEvent && (
              <div className="status-panel status-panel--warning text-xs space-y-2">
                <div>
                  Ви вже доклали чимало зусиль! Оберіть спосіб відкрити підказку: спокійну міні-гру без витрат, контрольне запитання або оплату з операційного рахунку.
                </div>
                {onRequestCareBreak && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onRequestCareBreak();
                    }}
                  >
                    {careExerciseTitle
                      ? `🌿 Перемкнутись: ${careExerciseTitle} (${careExerciseDurationSec ?? 20} с)`
                      : '🌿 Коротка пауза 20 с (без штрафу)'}
                  </Button>
                )}
              </div>
            )}

            {/* Path selector tabs */}
            <div className="flex flex-wrap gap-1 p-1 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('resources')}
                className={`flex-1 min-w-[110px] py-1.5 px-2 rounded transition-colors cursor-pointer text-center leading-tight break-words ${
                  activeTab === 'resources'
                    ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                🪙 Пряма підказка ({DEFAULT_HINT_OPERATING_COST})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('minigame')}
                className={`flex-1 min-w-[96px] py-1.5 px-2 rounded transition-colors cursor-pointer text-center leading-tight break-words ${
                  activeTab === 'minigame'
                    ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                🧩 Міні-гра (0 ₴)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('question')}
                className={`flex-1 min-w-[88px] py-1.5 px-2 rounded transition-colors cursor-pointer text-center leading-tight break-words ${
                  activeTab === 'question'
                    ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                📝 Запитання
              </button>
            </div>

            {activeTab === 'resources' && (
              <div className="p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text)]">
                  <span>Операційний бюджет для прямої підказки</span>
                  <span className="font-mono tabular-nums text-[var(--primary-dark)]">
                    Операційний: {accounts.operating} · 🛡️ Резерв: {accounts.reserve}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Пряма підказка списується виключно з операційного рахунку ({DEFAULT_HINT_OPERATING_COST} опер.) або базових ресурсів. Ваш резервний фонд не витрачається автоматично, а повернення до конспекту завжди безкоштовне.
                </p>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={accounts.operating < DEFAULT_HINT_OPERATING_COST}
                  onClick={handleOperatingUnlock}
                  className="w-full h-auto py-2 whitespace-normal break-words leading-snug text-center"
                >
                  🪙 Відкрити пряму підказку за {DEFAULT_HINT_OPERATING_COST} балів операційного бюджету
                </Button>

                <div className="pt-2 border-t border-[var(--border)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-muted)]">
                    <span>Або обміняти базові ресурси:</span>
                    <span className="font-mono tabular-nums">
                      🪵 {resources.wood} · ⚡ {resources.energy}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resources.energy < 15}
                      onClick={() => handleResourceUnlock({ energy: 15 }, '15⚡')}
                      className="h-auto py-2 whitespace-normal break-words leading-snug text-center"
                    >
                      ⚡ Обміняти 15 енергії
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resources.wood < 20}
                      onClick={() => handleResourceUnlock({ wood: 20 }, '20🪵')}
                      className="h-auto py-2 whitespace-normal break-words leading-snug text-center"
                    >
                      🪵 Обміняти 20 деревини
                    </Button>
                  </div>
                </div>

                {resourceFeedback && (
                  <div className="status-panel status-panel--warning text-xs">{resourceFeedback}</div>
                )}
              </div>
            )}

            {activeTab === 'minigame' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <Button
                    type="button"
                    variant={miniGameKind === 'pairs' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setMiniGameKind('pairs')}
                    className="h-auto py-1.5 px-2 whitespace-normal break-words leading-snug text-center"
                  >
                    🔗 Сенсові пари
                  </Button>
                  <Button
                    type="button"
                    variant={miniGameKind === 'pattern' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setMiniGameKind('pattern')}
                    className="h-auto py-1.5 px-2 whitespace-normal break-words leading-snug text-center"
                  >
                    🔢 Логічний патерн
                  </Button>
                  <Button
                    type="button"
                    variant={miniGameKind === 'sort' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setMiniGameKind('sort')}
                    className="h-auto py-1.5 px-2 whitespace-normal break-words leading-snug text-center"
                  >
                    ⚖️ Баланс уваги
                  </Button>
                  <Button
                    type="button"
                    variant={miniGameKind === 'algorithm' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setMiniGameKind('algorithm')}
                    className="h-auto py-1.5 px-2 whitespace-normal break-words leading-snug text-center"
                  >
                    🧩 Алгоритм
                  </Button>
                </div>

                {miniGameKind === 'pairs' && (
                  <ConceptMatchMiniGame
                    questId={questId}
                    subjectId={subjectId}
                    onUnlockHint={handleSuccess}
                    playSuccessSound={playHintUnlockedSound}
                  />
                )}
                {miniGameKind === 'pattern' && (
                  <PatternSequenceMiniGame
                    onUnlockHint={handleSuccess}
                    playSuccessSound={playHintUnlockedSound}
                  />
                )}
                {miniGameKind === 'sort' && (
                  <FocusSortMiniGame
                    onUnlockHint={handleSuccess}
                    playSuccessSound={playHintUnlockedSound}
                  />
                )}
                {miniGameKind === 'algorithm' && (
                  <CatchFormulaMiniGame
                    steps={customSteps}
                    onUnlockHint={handleSuccess}
                    playSuccessSound={playHintUnlockedSound}
                  />
                )}
              </div>
            )}

            {activeTab === 'question' && (
              <HistoryQuestion question={question} onSuccess={handleSuccess} />
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
