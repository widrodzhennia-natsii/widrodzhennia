import React from 'react';
import { Film, Image as ImageIcon, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { MicroFrame, MicroRecordedAction } from '../../../core/contracts/microFeed.contract';
import { advancedFormantSynth } from '../../../core/audio/formant-synth';
import {
  clampExportTypingSpeedMs,
  resolveExportDimensions,
} from '../../../core/export/microCardCanvasRenderer';
import { ASPECT_OPTIONS, RESOLUTION_OPTIONS, SPEED_PRESETS } from './constants';
import { useMicroFeedExport } from './useMicroFeedExport';

interface ExportSettingsPanelProps {
  exp: ReturnType<typeof useMicroFeedExport>;
  frame: MicroFrame | null;
  recordedActionsByFrameId?: Record<string, MicroRecordedAction[]>;
  onResetRecordedActions?: (frameId: string) => void;
}

export const ExportSettingsPanel: React.FC<ExportSettingsPanelProps> = ({
  exp,
  frame,
  recordedActionsByFrameId,
  onResetRecordedActions,
}) => (
  <div className="space-y-3 min-w-0">
    {exp.scopeMode !== 'custom_text' && (
      <div className="space-y-1.5 min-w-0">
        <div className="text-xs font-extrabold text-[var(--primary-dark)]">Подача картки при експорті:</div>
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            variant={exp.resolvedCardPresentation === 'authentic' ? 'primary' : 'outline'}
            size="sm"
            disabled={exp.isExporting}
            onClick={() => {
              exp.setPresentationMode('authentic');
              exp.setResults([]);
            }}
          >
            📄 Оригінал картки
          </Button>
          <Button
            type="button"
            variant={exp.resolvedCardPresentation === 'comic_dialogue' ? 'primary' : 'outline'}
            size="sm"
            disabled={exp.isExporting}
            onClick={() => {
              exp.setPresentationMode('comic_dialogue');
              exp.setResults([]);
            }}
          >
            💬 Мурмотливий діалог
          </Button>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
          {exp.resolvedCardPresentation === 'comic_dialogue'
            ? 'Персонаж озвучує тезу й висновки поступовим текстом з мурмотінням (зручно для лаконічних слайдів).'
            : 'Картка відтворюється один в один у своєму звичному вигляді (схема, варіанти, кроки дій).'}
        </p>
      </div>
    )}

    {exp.format !== 'image' && (
      <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              Швидкість тексту й мурмотіння (зв’язка):
            </div>
            <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {exp.exportTypingSpeedMs} мс/симв · ~{exp.charsPerSec} симв./с · склад кожні {exp.murmurCadenceMs} мс
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exp.isExporting}
            onClick={() =>
              advancedFormantSynth.playQuietPreviewSequence({
                cadenceMs: exp.murmurCadenceMs,
                speakerName: exp.activeSpeakerForTest,
              })
            }
            className="!min-h-[30px] !py-1 !px-2.5 text-xs"
          >
            🔊 Тест темпу
          </Button>
        </div>

        <input
          type="range"
          min={20}
          max={85}
          step={5}
          aria-label="Швидкість показу тексту та мурмотіння"
          value={exp.exportTypingSpeedMs}
          disabled={exp.isExporting}
          onChange={(e) => {
            exp.setExportTypingSpeedMs(clampExportTypingSpeedMs(Number(e.target.value)));
            exp.setResults([]);
          }}
          className="w-full accent-[var(--accent)] cursor-pointer"
        />

        <div className="flex flex-wrap gap-1">
          {SPEED_PRESETS.map((preset) => (
            <Button
              key={preset.ms}
              type="button"
              variant={exp.exportTypingSpeedMs === preset.ms ? 'primary' : 'outline'}
              size="sm"
              disabled={exp.isExporting}
              onClick={() => {
                exp.setExportTypingSpeedMs(preset.ms);
                exp.setResults([]);
              }}
              className="!min-h-[28px] !py-0.5 !px-2 text-[11px]"
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
    )}

    {exp.scopeMode !== 'custom_text' && (
      <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 space-y-1.5">
        {exp.totalRecordedActionsCount > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exp.includeRecordedActions}
                  disabled={exp.isExporting}
                  onChange={(e) => {
                    exp.setIncludeRecordedActions(e.target.checked);
                    exp.setResults([]);
                  }}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <span className="text-xs font-bold text-[var(--primary-dark)]">
                  🎞️ Відтворити записані кроки дій ({exp.totalRecordedActionsCount})
                </span>
              </label>

              {exp.scopeMode === 'single' &&
                frame &&
                onResetRecordedActions &&
                exp.recordedActionsForTarget.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={exp.isExporting}
                    onClick={() => {
                      onResetRecordedActions(frame.id);
                      exp.setResults([]);
                    }}
                    className="!min-h-[28px] !py-0.5 !px-2 text-xs"
                  >
                    Скинути дії
                  </Button>
                )}
            </div>

            {exp.includeRecordedActions && (
              <>
                {exp.scopeMode === 'single' && exp.recordedActionsForTarget.length > 0 && (
                  <ol className="text-[11px] text-[var(--text)] space-y-0.5 pl-6 max-h-20 overflow-y-auto list-decimal">
                    {exp.recordedActionsForTarget.slice(0, 10).map((act, idx) => (
                      <li key={idx} className="truncate">
                        {act.label}{' '}
                        <span className="text-[var(--text-muted)]">
                          (+{(act.offsetMs / 1000).toFixed(1)} с)
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {exp.format !== 'image' && (
                  <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer pl-6">
                    <input
                      type="checkbox"
                      checked={exp.compressLongPauses}
                      disabled={exp.isExporting}
                      onChange={(e) => {
                        exp.setCompressLongPauses(e.target.checked);
                        exp.setResults([]);
                      }}
                      className="w-3.5 h-3.5 accent-[var(--accent)]"
                    />
                    <span>Автоматично стискати довгі паузи (&gt;2,5 с)</span>
                  </label>
                )}
              </>
            )}
          </>
        ) : (
          <div className="text-xs text-[var(--text-muted)] leading-snug">
            <strong className="text-[var(--primary-dark)]">🎞️ Запис дій (0 кроків):</strong> поки що на
            картці не натиснуто варіант чи нотатку. Якщо у верхній панелі стрічки увімкнено «🔴 Запис
            дій», усі твої вибори на картці збережуться й відобразяться під час експорту.
          </div>
        )}
      </div>
    )}

    <div className="space-y-1.5 min-w-0">
      <div className="text-xs font-extrabold text-[var(--primary-dark)]">Формат кадру (пропорції):</div>
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {ASPECT_OPTIONS.map((opt) => (
          <Button
            key={opt.id}
            type="button"
            variant={exp.aspectRatio === opt.id ? 'primary' : 'outline'}
            size="sm"
            disabled={exp.isExporting}
            onClick={() => {
              exp.setAspectRatio(opt.id);
              exp.setResults([]);
            }}
          >
            {opt.label}
          </Button>
        ))}
      </div>
    </div>

    <div className="space-y-1.5 min-w-0">
      <div className="text-xs font-extrabold text-[var(--primary-dark)]">Розмір вихідного кадру:</div>
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {RESOLUTION_OPTIONS.map((opt) => {
          const previewDims = resolveExportDimensions(exp.aspectRatio, opt.id);
          return (
            <Button
              key={opt.id}
              type="button"
              variant={exp.resolutionScale === opt.id ? 'primary' : 'outline'}
              size="sm"
              disabled={exp.isExporting}
              onClick={() => {
                exp.setResolutionScale(opt.id);
                exp.setStoreResolutionScale(opt.id);
                exp.setResults([]);
              }}
            >
              {opt.label} ({previewDims.width}×{previewDims.height})
            </Button>
          );
        })}
      </div>
      {exp.format === 'gif' && exp.resolutionScale === 'hd' && (
        <p className="text-xs text-[var(--accent)] font-semibold">
          Увага: GIF у 1080p займає багато пам’яті — для швидкого результату краще обрати 540p.
        </p>
      )}
    </div>

    <div className="space-y-1.5 min-w-0">
      <div className="text-xs font-extrabold text-[var(--primary-dark)]">Тип файлу:</div>
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        <Button
          type="button"
          variant={exp.format === 'image' ? 'primary' : 'outline'}
          size="sm"
          disabled={exp.isExporting}
          onClick={() => {
            exp.setFormat('image');
            exp.setResults([]);
          }}
        >
          <ImageIcon className="w-4 h-4 mr-1" />
          Зображення (PNG)
        </Button>
        <Button
          type="button"
          variant={exp.format === 'video' ? 'primary' : 'outline'}
          size="sm"
          disabled={!exp.videoSupported || exp.isExporting}
          onClick={() => {
            exp.setFormat('video');
            exp.setResults([]);
          }}
        >
          <Film className="w-4 h-4 mr-1" />
          Відео (WebM/MP4)
        </Button>
        <Button
          type="button"
          variant={exp.format === 'gif' ? 'primary' : 'outline'}
          size="sm"
          disabled={exp.isExporting}
          onClick={() => {
            exp.setFormat('gif');
            if (exp.resolutionScale === 'hd') exp.setResolutionScale('compact');
            exp.setResults([]);
          }}
        >
          <ImageIcon className="w-4 h-4 mr-1" />
          GIF (без звуку, офлайн)
        </Button>
      </div>
      {!exp.videoSupported && (
        <p className="text-xs text-[var(--text-muted)]">
          Цей браузер не підтримує потоковий відеозапис полотна — доступні миттєве зображення PNG та офлайн-GIF.
        </p>
      )}
    </div>

    {exp.format === 'video' && exp.videoSupported && (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2">
        <span className="text-xs font-bold text-[var(--text)]">Звукова доріжка мурмотіння персонажа:</span>
        <Button
          type="button"
          variant={exp.includeAudio ? 'accent' : 'outline'}
          size="sm"
          disabled={exp.isExporting}
          onClick={() => exp.setIncludeAudio((v) => !v)}
        >
          {exp.includeAudio ? (
            <>
              <Volume2 className="w-3.5 h-3.5 mr-1" /> Зі звуком
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5 mr-1" /> Без звуку
            </>
          )}
        </Button>
      </div>
    )}

    {void recordedActionsByFrameId}
  </div>
);
