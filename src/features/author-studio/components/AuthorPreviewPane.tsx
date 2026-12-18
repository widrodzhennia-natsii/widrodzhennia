import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { THEME_OPTIONS, ThemeMode } from '../../../core/state/useThemeStore';
import { SomaticPauseModal } from '../../story-player/SomaticPauseModal';
import { CopilotBar } from '../../story-player/CopilotBar';
import { StoryBlockRenderer } from '../../story-player/blocks/StoryBlockRenderer';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { getHumanBlockLabel } from './AuthorBlockPipelineBar';

interface AuthorPreviewPaneProps {
  lessonId: string;
  draftBlocks: any[];
  previewStepIdx: number;
  previewWidth: 'desktop' | 'mobile';
  previewTheme: ThemeMode;
  previewVariantNonce: number;
  previewSomaticModalOpen: boolean;
  resolvedPreviewBlock: any;
  profileSeed: string;
  onChangeWidth: (w: 'desktop' | 'mobile') => void;
  onChangeTheme: (t: ThemeMode) => void;
  onSelectStep: (idx: number) => void;
  onEditStepFromPreview?: (idx: number) => void;
  onBumpVariantNonce: () => void;
  onSetSomaticModalOpen: (open: boolean) => void;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

const noop = () => {};

export const AuthorPreviewPane: React.FC<AuthorPreviewPaneProps> = ({
  lessonId,
  draftBlocks,
  previewStepIdx,
  previewWidth,
  previewTheme,
  previewVariantNonce,
  previewSomaticModalOpen,
  resolvedPreviewBlock,
  profileSeed,
  onChangeWidth,
  onChangeTheme,
  onSelectStep,
  onEditStepFromPreview,
  onBumpVariantNonce,
  onSetSomaticModalOpen,
  onNotify,
}) => {
  const [previewDrafts, setPreviewDrafts] = useState<Record<string, string>>({});
  const currentRawBlock = draftBlocks[previewStepIdx] || draftBlocks[0];
  const blockKey = currentRawBlock?.id || `step_${previewStepIdx}`;
  const isSomatic = resolvedPreviewBlock?.type === 'block_somatic_pause';

  return (
    <div className="lg:col-span-6 space-y-3">
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)] text-xs">
          <span className="font-extrabold text-[var(--primary-dark)]">
            👁️ Живий попередній перегляд ({previewStepIdx + 1} / {Math.max(1, draftBlocks.length)})
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1">
              <Button
                type="button"
                variant={previewWidth === 'desktop' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => onChangeWidth('desktop')}
              >
                🖥️ ПК
              </Button>
              <Button
                type="button"
                variant={previewWidth === 'mobile' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => onChangeWidth('mobile')}
              >
                📱 375px
              </Button>
            </div>

            <select
              value={previewTheme}
              onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
              className="input-field py-1 text-xs font-bold"
              aria-label="Тема попереднього перегляду"
            >
              {THEME_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  🎨 {t.label}
                </option>
              ))}
            </select>

            {onEditStepFromPreview && draftBlocks.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEditStepFromPreview(previewStepIdx)}
                title="Перейти до редагування поточного кроку в конструкторі"
              >
                ✏️ Редагувати крок
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {draftBlocks.map((blk, idx) => {
            const label = getHumanBlockLabel(blk);
            return (
              <Button
                key={idx}
                type="button"
                variant={previewStepIdx === idx ? 'accent' : 'outline'}
                size="sm"
                onClick={() => onSelectStep(idx)}
                title={label}
              >
                {idx + 1}. {label}
              </Button>
            );
          })}
        </div>

        <div className="flex justify-center p-2 bg-[var(--surface-alt)] rounded-[var(--radius-sm)] border border-[var(--border)] overflow-x-auto">
          <div
            data-theme={previewTheme}
            style={{
              width: previewWidth === 'mobile' ? '375px' : '100%',
              background: 'var(--bg)',
              color: 'var(--text)',
              filter: previewTheme.startsWith('mono-') ? 'grayscale(100%)' : undefined,
            }}
            className="rounded-[var(--radius-md)] border border-[var(--border)] p-4 space-y-4 transition-all shrink-0 max-w-full min-w-0 overflow-x-hidden"
          >
            {!currentRawBlock || !resolvedPreviewBlock ? (
              <div className="text-xs text-[var(--text-muted)] text-center py-6">
                Додайте блок ліворуч для попереднього перегляду.
              </div>
            ) : isSomatic ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[var(--primary-dark)]">
                    🧘 Вбудований перегляд соматичної паузи
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    onClick={() => onSetSomaticModalOpen(true)}
                  >
                    🪟 Тестувати у модалці
                  </Button>
                </div>

                <SomaticPauseModal
                  key={`inline_somatic_${previewStepIdx}_${previewVariantNonce}`}
                  isOpen={true}
                  inlinePreview={true}
                  activityId={resolvedPreviewBlock.activityId || 'vowel_sound_flow'}
                  durationSec={resolvedPreviewBlock.durationSec || 20}
                  guideVoiceText={resolvedPreviewBlock.guideVoiceText}
                  inhaleSec={resolvedPreviewBlock.inhaleSec}
                  holdSec={resolvedPreviewBlock.holdSec}
                  exhaleSec={resolvedPreviewBlock.exhaleSec}
                  restSec={resolvedPreviewBlock.restSec}
                  cues={resolvedPreviewBlock.cues}
                  onComplete={() => {
                    onBumpVariantNonce();
                    onNotify('Цикл соматичної паузи завершено (прев’ю).', 'success');
                  }}
                  onClose={() => {
                    onBumpVariantNonce();
                    onNotify('Прев’ю соматичної паузи скинуто.', 'info');
                  }}
                />

                <SomaticPauseModal
                  isOpen={previewSomaticModalOpen}
                  activityId={resolvedPreviewBlock.activityId || 'vowel_sound_flow'}
                  durationSec={resolvedPreviewBlock.durationSec || 20}
                  guideVoiceText={resolvedPreviewBlock.guideVoiceText}
                  inhaleSec={resolvedPreviewBlock.inhaleSec}
                  holdSec={resolvedPreviewBlock.holdSec}
                  exhaleSec={resolvedPreviewBlock.exhaleSec}
                  restSec={resolvedPreviewBlock.restSec}
                  cues={resolvedPreviewBlock.cues}
                  onComplete={() => {
                    onSetSomaticModalOpen(false);
                    onNotify('Модальне прев’ю паузи завершено.', 'success');
                  }}
                  onClose={() => {
                    onSetSomaticModalOpen(false);
                    onNotify('Вікно соматичної паузи закрито.', 'info');
                  }}
                />
              </div>
            ) : (
              <>
                <StoryBlockRenderer
                  questId={lessonId || 'studio_preview'}
                  rawStep={currentRawBlock as StoryBlock}
                  stepIndex={previewStepIdx}
                  totalSteps={draftBlocks.length}
                  isCurrent={true}
                  effectiveDensity="slides"
                  autoPlayDialoguesInDoc={false}
                  activeLens="all"
                  nearestTheoryStepIndex={null}
                  inputValue={previewDrafts[blockKey] || ''}
                  isCompleted={false}
                  unlockedKeysRaw=""
                  verdictDraft=""
                  stepFeedback={null}
                  profileSeed={profileSeed}
                  variantNonce={previewVariantNonce}
                  previewMode={true}
                  onSetInputDraft={(id, val) =>
                    setPreviewDrafts((prev) => ({ ...prev, [id]: String(val) }))
                  }
                  onSetStepFeedback={noop}
                  onBumpVariantNonce={onBumpVariantNonce}
                  onFocusStep={noop}
                  onAdvance={noop}
                  onJumpToTheory={noop}
                  onOpenHint={noop}
                  onWrongAttempt={noop}
                  onCorrectAttempt={noop}
                  onAddResilienceXp={noop}
                  onAddTraitPoints={noop}
                  onCompleteTask={noop}
                  onPlaySuccess={noop}
                  onPlayError={noop}
                />
                {resolvedPreviewBlock.correctAnswer !== undefined &&
                  String(resolvedPreviewBlock.correctAnswer).trim() !== '' && (
                    <div className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-[11px] font-mono text-[var(--text-muted)]">
                      🔑 Очікувана відповідь: <strong>{String(resolvedPreviewBlock.correctAnswer)}</strong>
                    </div>
                  )}
              </>
            )}

            {resolvedPreviewBlock && (
              <CopilotBar
                guideText={resolvedPreviewBlock.copilotAdvice || resolvedPreviewBlock.copilotHint}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
