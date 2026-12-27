import React from 'react';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { CopilotBar } from '../CopilotBar';
import type { VarMap } from '../../../core/vars/var-engine';
import type { ZpdEvaluation } from '../../../core/pedagogy/zpdRouter';

interface ZpdScaffoldBannerProps {
  scaffoldSupport: NonNullable<ZpdEvaluation['scaffoldSupport']>;
  safeIndex: number;
  activeStepVars: VarMap;
  scaffoldExpanded: boolean;
  isForcedScaffold: boolean;
  onToggleExpanded: () => void;
  onJumpToTheory: (idx: number) => void;
  onGoToStep: (idx: number) => void;
  onForceScaffold: () => void;
  onOpenCareBreak: () => void;
}

export const ZpdScaffoldBanner: React.FC<ZpdScaffoldBannerProps> = ({
  scaffoldSupport,
  safeIndex,
  activeStepVars,
  scaffoldExpanded,
  isForcedScaffold,
  onToggleExpanded,
  onJumpToTheory,
  onGoToStep,
  onForceScaffold,
  onOpenCareBreak,
}) => (
  <div
    role="region"
    aria-label="Підвідна опора при ускладненні"
    className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--text)] space-y-2 text-xs"
  >
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="font-extrabold text-[var(--hl-text)] flex-prose-safe">
        🪜 {scaffoldSupport.headline}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {scaffoldSupport.theoryIndex !== null && (
          <Button type="button" variant="outline" size="sm" onClick={() => onJumpToTheory(safeIndex)}>
            📖 Теорія (0 ₴)
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={scaffoldExpanded}
          onClick={onToggleExpanded}
        >
          {scaffoldExpanded ? '▴ Згорнути' : '▾ Показати кроки'}
        </Button>
      </div>
    </div>

    {scaffoldExpanded && (
      <div className="space-y-2 pt-1.5 border-t border-[var(--hl-border)]">
        <div className="font-semibold leading-relaxed">
          <RichBlockText text={scaffoldSupport.simplifiedTip} vars={activeStepVars} />
        </div>
        {scaffoldSupport.steps.length > 0 && (
          <ul className="space-y-1 pl-4 list-disc text-[11px] font-medium opacity-95">
            {scaffoldSupport.steps.map((line: string, i: number) => (
              <li key={i}>
                <RichBlockText text={line} vars={activeStepVars} />
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {scaffoldSupport.scaffoldStepIndex !== null && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onGoToStep(scaffoldSupport.scaffoldStepIndex!)}
            >
              🧩 Розминка-опора
            </Button>
          )}
          {scaffoldSupport.canSynthesizeScaffold && !isForcedScaffold && (
            <Button type="button" variant="primary" size="sm" onClick={onForceScaffold}>
              🪜 Спрощений варіант
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onOpenCareBreak}>
            🌿 25-сек пауза
          </Button>
        </div>
      </div>
    )}
  </div>
);

interface ZpdFastTrackAndCareBarProps {
  canShowFastTrackChip: boolean;
  fastTrackOffer?: ZpdEvaluation['fastTrackOffer'];
  onAcceptFastTrack: (targetIndex: number) => void;
  onDismissFastTrack: () => void;
  showCareBreakOffer: boolean;
  carePromptText?: string;
  careActionLabel?: string;
  onOpenCareBreak: () => void;
  copilotText?: string;
  activeStepVars: VarMap;
}

export const ZpdFastTrackAndCareBar: React.FC<ZpdFastTrackAndCareBarProps> = ({
  canShowFastTrackChip,
  fastTrackOffer,
  onAcceptFastTrack,
  onDismissFastTrack,
  showCareBreakOffer,
  carePromptText,
  careActionLabel,
  onOpenCareBreak,
  copilotText,
  activeStepVars,
}) => (
  <>
    {canShowFastTrackChip && fastTrackOffer && (
      <div
        role="region"
        aria-label="Швидкий перехід до виклику"
        className="flex flex-wrap items-center justify-end gap-2 pt-0.5 comfort-no-print"
      >
        <button
          type="button"
          onClick={() => onAcceptFastTrack(fastTrackOffer.targetIndex)}
          title={`Перейти до «${fastTrackOffer.targetTitle}» (${fastTrackOffer.reason})`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] text-xs font-extrabold cursor-pointer hover:opacity-90"
        >
          ⚡ Перейти до виклику
        </button>
        <button
          type="button"
          onClick={onDismissFastTrack}
          aria-label="Сховати пропозицію переходу до виклику"
          className="px-2 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] text-xs font-bold cursor-pointer hover:text-[var(--text)]"
        >
          ✕
        </button>
      </div>
    )}

    {showCareBreakOffer && (
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
        <span className="flex-prose-safe text-[var(--text-muted)] font-semibold">
          {carePromptText ||
            '🌿 Режим турботи: зробіть коротку перерву для очей або голосу, щоб зберегти ясність уваги'}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={onOpenCareBreak}>
          {careActionLabel || '🌿 25-сек ігрова пауза'}
        </Button>
      </div>
    )}

    <CopilotBar guideText={copilotText} vars={activeStepVars} />
  </>
);
