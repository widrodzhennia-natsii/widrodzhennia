import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { MicroFrame, MicroRecordedAction } from '../../core/contracts/microFeed.contract';
import type { ExportScopeMode } from './export-modal/constants';
import { useMicroFeedExport } from './export-modal/useMicroFeedExport';
import { CardPreviewPane } from './export-modal/CardPreviewPane';
import { CustomTextDialogueEditor } from './export-modal/CustomTextDialogueEditor';
import { ExportSettingsPanel } from './export-modal/ExportSettingsPanel';
import { ExportProgressFooter } from './export-modal/ExportProgressFooter';

export type { ExportScopeMode };

interface MicroFeedExportModalProps {
  frame: MicroFrame | null;
  sessionFrames?: MicroFrame[];
  recordedActionsByFrameId?: Record<string, MicroRecordedAction[]>;
  initialScope?: ExportScopeMode;
  onResetRecordedActions?: (frameId: string) => void;
  onClose: () => void;
}

export const MicroFeedExportModal: React.FC<MicroFeedExportModalProps> = ({
  frame,
  sessionFrames,
  recordedActionsByFrameId,
  initialScope = 'single',
  onResetRecordedActions,
  onClose,
}) => {
  const exp = useMicroFeedExport({
    frame,
    sessionFrames,
    recordedActionsByFrameId,
    initialScope,
    onClose,
  });

  if (!exp.effectiveTargetFrame || !exp.singleTimeline) return null;

  return (
    <Modal
      isOpen={Boolean(exp.effectiveTargetFrame)}
      onClose={exp.handleClose}
      title="🖼️ Експорт картки (PNG / Відео / GIF)"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3 text-sm text-[var(--text)] min-w-0 max-w-full">
        <CardPreviewPane
          previewCanvasRef={exp.previewCanvasRef}
          dims={exp.dims}
          format={exp.format}
          durationSec={exp.durationSec}
          scopeMode={exp.scopeMode}
          selectedBatchCount={exp.selectedBatchFrames.length}
          aspectRatio={exp.aspectRatio}
          previewPlaying={exp.previewPlaying}
          onTogglePreview={() => exp.setPreviewPlaying((v) => !v)}
        />

        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">Що саме експортувати:</div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {frame && (
              <Button
                type="button"
                variant={exp.scopeMode === 'single' ? 'primary' : 'outline'}
                size="sm"
                disabled={exp.isExporting}
                onClick={() => {
                  exp.setScopeMode('single');
                  exp.setResults([]);
                }}
              >
                Поточна картка
              </Button>
            )}
            {exp.batchList.length > 1 && (
              <>
                <Button
                  type="button"
                  variant={exp.scopeMode === 'combined' ? 'primary' : 'outline'}
                  size="sm"
                  disabled={exp.isExporting}
                  onClick={() => {
                    exp.setScopeMode('combined');
                    exp.setResults([]);
                  }}
                >
                  Уся серія ({exp.selectedBatchFrames.length}){' '}
                  {exp.format === 'image' ? 'одним зображенням' : 'одним відео'}
                </Button>
                <Button
                  type="button"
                  variant={exp.scopeMode === 'separate' ? 'primary' : 'outline'}
                  size="sm"
                  disabled={exp.isExporting}
                  onClick={() => {
                    exp.setScopeMode('separate');
                    exp.setResults([]);
                  }}
                >
                  Окремі файли ({exp.selectedBatchFrames.length})
                </Button>
              </>
            )}
            <Button
              type="button"
              variant={exp.scopeMode === 'custom_text' ? 'primary' : 'outline'}
              size="sm"
              disabled={exp.isExporting}
              onClick={() => {
                exp.setScopeMode('custom_text');
                exp.setResults([]);
              }}
            >
              ✍️ Свій текст (Діалог)
            </Button>
          </div>

          {(exp.scopeMode === 'combined' || exp.scopeMode === 'separate') && exp.batchList.length > 1 && (
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                <span>
                  Картки для серії (обрано {exp.selectedBatchFrames.length} з {exp.batchList.length}):
                </span>
                <button
                  type="button"
                  className="underline text-[var(--accent)]"
                  onClick={() => exp.setSelectedBatchIds(exp.batchList.map((f) => f.id))}
                >
                  Усі
                </button>
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                {exp.batchList.map((item, idx) => {
                  const checked = exp.selectedBatchIds.includes(item.id);
                  const actCount = recordedActionsByFrameId?.[item.id]?.length || 0;
                  return (
                    <label
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-xs py-0.5 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={exp.isExporting}
                          onChange={() => exp.handleToggleBatchFrame(item.id)}
                          className="w-3.5 h-3.5 accent-[var(--accent)] shrink-0"
                        />
                        <span className="truncate font-semibold">
                          {idx + 1}. {item.headline}
                        </span>
                      </span>
                      {actCount > 0 && (
                        <span className="shrink-0 text-[11px] font-bold text-[var(--accent)]">
                          {actCount} дій
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {exp.scopeMode === 'custom_text' && (
          <CustomTextDialogueEditor
            isExporting={exp.isExporting}
            customTitle={exp.customTitle}
            customSpeaker={exp.customSpeaker}
            customAvatar={exp.customAvatar}
            customEmote={exp.customEmote}
            customText={exp.customText}
            splitBySingleLine={exp.splitBySingleLine}
            keyframesCount={exp.standaloneDialogueFrame.comicScene?.keyframes.length || 1}
            savedSlideNotice={exp.savedSlideNotice}
            onChangeTitle={(v) => {
              exp.setCustomTitle(v);
              exp.setSavedSlideNotice(null);
              exp.setResults([]);
            }}
            onChangeSpeaker={(v) => {
              exp.setCustomSpeaker(v);
              exp.setResults([]);
            }}
            onChangeAvatar={(v) => {
              exp.setCustomAvatar(v);
              exp.setResults([]);
            }}
            onChangeEmote={(v) => {
              exp.setCustomEmote(v);
              exp.setResults([]);
            }}
            onChangeText={(v) => {
              exp.setCustomText(v);
              exp.setSavedSlideNotice(null);
              exp.setResults([]);
            }}
            onChangeSplitByLine={(v) => {
              exp.setSplitBySingleLine(v);
              exp.setResults([]);
            }}
            onSaveAsSlide={exp.handleSaveCustomTextAsSlide}
          />
        )}

        <ExportSettingsPanel
          exp={exp}
          frame={frame}
          recordedActionsByFrameId={recordedActionsByFrameId}
          onResetRecordedActions={onResetRecordedActions}
        />

        <ExportProgressFooter
          isExporting={exp.isExporting}
          statusLabel={exp.statusLabel}
          progressPct={exp.progressPct}
          errorMsg={exp.errorMsg}
          results={exp.results}
          format={exp.format}
          onClose={exp.handleClose}
          onStartExport={() => void exp.handleStartExport()}
        />
      </div>
    </Modal>
  );
};
