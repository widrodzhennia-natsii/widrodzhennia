import React, { useMemo } from 'react';
import { Button } from '../../components/ui/Button';
import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import {
  ScenarioContractResult,
  ScenarioContractValidator,
} from '../../core/ingestion/scenario-contract-validator';

type QueueItemFileType = ExtractedLessonItem['fileType'];

interface ImportQueuePanelProps {
  fileQueue: ExtractedLessonItem[];
  currentGradeName: string;
  onDeduplicate: () => void;
  onUpdateFileType: (index: number, fileType: QueueItemFileType) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onRemoveItem: (index: number) => void;
  onUpdateItemId: (index: number, newId: string) => void;
  onExecuteImport: () => void;
  onDownloadItemYaml?: (item: ExtractedLessonItem) => void;
  onDownloadAllYaml?: () => void;
  onClearQueue?: () => void;
}

export const ImportQueuePanel: React.FC<ImportQueuePanelProps> = ({
  fileQueue,
  currentGradeName,
  onDeduplicate,
  onUpdateFileType,
  onMoveUp,
  onMoveDown,
  onRemoveItem,
  onUpdateItemId,
  onExecuteImport,
  onDownloadItemYaml,
  onDownloadAllYaml,
  onClearQueue,
}) => {
  const queuedGameEngineIds = useMemo(
    () =>
      fileQueue
        .filter((i) => i.fileType === 'canvas_game')
        .map((i) => String(i.id || i.canvasGameMeta?.engineId || '').trim().toLowerCase())
        .filter(Boolean),
    [fileQueue]
  );

  const lessonValidations = useMemo(() => {
    const map = new Map<number, ScenarioContractResult>();
    fileQueue.forEach((item, idx) => {
      if (item.fileType === 'lesson') {
        map.set(
          idx,
          ScenarioContractValidator.validateLessonContract({
            blocks: item.pipeline || [],
            title: item.title,
            extraEngineIds: queuedGameEngineIds,
          })
        );
      }
    });
    return map;
  }, [fileQueue, queuedGameEngineIds]);

  const { totalCriticalErrors, pendingExternalGamesCount } = useMemo(() => {
    let errorsSum = 0;
    let pendingSum = 0;
    lessonValidations.forEach((v) => {
      errorsSum += v.errors.length;
      pendingSum += v.warnings.filter((w) => w.code === 'PENDING_EXTERNAL_GAME').length;
    });
    return { totalCriticalErrors: errorsSum, pendingExternalGamesCount: pendingSum };
  }, [lessonValidations]);

  if (fileQueue.length === 0) return null;

  return (
    <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-[var(--color-border)]">
        <span className="font-extrabold text-[var(--color-primary-dark)] text-xs uppercase tracking-wide">
          📄 Черга імпорту ({fileQueue.length}):
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {onDownloadAllYaml && fileQueue.some((i) => i.fileType === 'lesson') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDownloadAllYaml}
              className="text-[10px] font-extrabold py-1 px-2.5"
              title="Об’єднати всі уроки черги в один чистий YAML-файл"
            >
              💾 Зберегти все (.yaml)
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDeduplicate}
            className="text-[10px] font-extrabold py-1 px-2.5"
          >
            🧹 Очистити дублікати
          </Button>
          {onClearQueue && fileQueue.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearQueue}
              className="text-[10px] font-extrabold py-1 px-2.5 text-[var(--color-danger-text)]"
            >
              🗑️ Очистити
            </Button>
          )}
        </div>
      </div>

      <div className="max-h-72 overflow-y-auto space-y-2 border border-[var(--color-border)] rounded p-2 bg-[var(--color-bg)]">
        {fileQueue.map((item, idx) => (
          <div
            key={`${item.id}_${idx}`}
            className="p-3 bg-[var(--color-surface)] rounded border border-[var(--color-border)] shadow-xs space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-[var(--color-border)]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[10px] font-extrabold text-[var(--color-muted)] bg-[var(--color-bg)] px-2 py-0.5 rounded border border-[var(--color-border)]">
                  #{idx + 1}
                </span>

                <select
                  value={item.fileType}
                  onChange={(e) => onUpdateFileType(idx, e.target.value as QueueItemFileType)}
                  className="text-[10px] font-extrabold px-3 py-1 rounded border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] cursor-pointer"
                >
                  <option value="lesson">📖 Урок</option>
                  <option value="developmental_pack">🌿 Розвивальний пакет (поза предметами)</option>
                  <option value="blueprint">📐 Блупрінт (Креслення)</option>
                  <option value="world_map">🗺️ Мапа</option>
                  <option value="manifest">📜 Маніфест предмета</option>
                  <option value="avatar">🎭 Персонаж / Аватар</option>
                  <option value="voice_config">🔊 Профіль голосу</option>
                  <option value="canvas_game">🎮 Canvas-гра</option>
                  <option value="media">🖼️ Медіаресурс</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
                {item.sourceFormat === 'json' && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)]"
                    title="Розпізнано з JSON та готово до експорту у YAML"
                  >
                    JSON→YAML
                  </span>
                )}
                {onDownloadItemYaml && (item.fileType === 'lesson' || Boolean(item.convertedYaml)) && (
                  <button
                    type="button"
                    onClick={() => onDownloadItemYaml(item)}
                    className="px-2 py-1 text-[10px] font-bold bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--accent)] rounded cursor-pointer"
                    title="Завантажити цей елемент як чистий .yaml"
                  >
                    💾 .yaml
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onMoveUp(idx)}
                  disabled={idx === 0}
                  className="p-1 text-[10px] font-bold bg-[var(--color-bg)] border border-[var(--color-border)] rounded disabled:opacity-40 cursor-pointer"
                  title="Вгору"
                >
                  ⬆️
                </button>
                <button
                  type="button"
                  onClick={() => onMoveDown(idx)}
                  disabled={idx === fileQueue.length - 1}
                  className="p-1 text-[10px] font-bold bg-[var(--color-bg)] border border-[var(--color-border)] rounded disabled:opacity-40 cursor-pointer"
                  title="Вниз"
                >
                  ⬇️
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveItem(idx)}
                  className="p-1 text-[10px] text-[var(--color-danger-text)] bg-[var(--color-danger-bg)] rounded border border-[var(--color-danger-border)] font-bold ml-1 cursor-pointer"
                  title="Вилучити з черги"
                >
                  🗑️
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-extrabold text-[var(--color-text)] px-1">{item.title}</div>

              <div className="flex flex-wrap items-center gap-2 px-1">
                <span className="text-[10px] font-semibold text-[var(--color-muted)]">
                  Системний ключ:
                </span>
                <input
                  type="text"
                  value={item.id}
                  onChange={(e) => onUpdateItemId(idx, e.target.value)}
                  className="font-mono text-[11px] font-semibold text-[var(--color-muted)] bg-[var(--color-bg)] px-2 py-0.5 rounded border border-[var(--color-border)] flex-1 min-w-[160px]"
                />
              </div>

              <div className="text-[11px] text-[var(--color-muted)] font-mono break-all p-1.5 bg-[var(--color-bg)] rounded border border-[var(--color-border)] space-y-1">
                <div>
                  {item.relativePath ? `📁 ${item.relativePath}` : `📄 ${item.fileName}`}
                  {item.pipeline && item.pipeline.length > 0
                    ? ` · 🧱 ${item.pipeline.length} етапів`
                    : ''}
                  {item.blueprintData
                    ? ` · 📐 Креслення (${Object.keys(item.blueprintData.geometry || {}).length} параметрів)`
                    : ''}
                </div>
                {item.fileType === 'canvas_game' && (
                  <div className="space-y-1 pt-0.5 font-sans">
                    <div className="text-[11px] font-semibold text-[var(--color-primary-dark)]">
                      🎮 Canvas-гра ·{' '}
                      {item.canvasGameMeta?.sandboxPalette === 'game_native'
                        ? 'Власна тема'
                        : 'Тема комбайна'}
                      {' · '}
                      {item.canvasGameMeta?.themePolicy === 'combine_theme'
                        ? 'лише системна'
                        : item.canvasGameMeta?.themePolicy === 'game_native'
                        ? 'лише власна'
                        : 'перемикання теми'}
                    </div>
                    {item.telemetryWarning && (
                      <div className="text-[11px] font-semibold px-2 py-0.5 rounded border border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn-text)] break-words">
                        ⚠ {item.telemetryWarning}
                      </div>
                    )}
                  </div>
                )}
                {item.fileType === 'developmental_pack' && (
                  <div className="text-[11px] font-sans font-semibold text-[var(--color-primary-dark)] pt-0.5">
                    🌿 Позапредметний розвивальний контур
                    {item.developmentalMeta
                      ? ` · ${item.developmentalMeta.itemCount} вправ/кейсів`
                      : ' · Додається у бібліотеку пауз, мовлення або картриджів'}
                  </div>
                )}
                {item.fileType === 'lesson' && (() => {
                  const blocks = item.pipeline || [];
                  const dialogueCount = blocks.filter(
                    (b) => b.type === 'block_dialogue' || b.type === 'dialogue'
                  ).length;
                  const theoryCount = blocks.filter(
                    (b) => b.type === 'block_theory_rule' || b.type === 'block_anchor_fact'
                  ).length;
                  const practiceCount = blocks.filter(
                    (b) =>
                      b.type === 'block_recognition_quiz' ||
                      b.type === 'block_notebook_task' ||
                      b.type === 'block_interactive_sandbox' ||
                      b.type === 'block_boss_challenge'
                  ).length;
                  const contractRes = lessonValidations.get(idx);
                  return (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-1.5 font-sans text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]">
                          📖 Теорія/Факти: {theoryCount}
                        </span>
                        <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]">
                          💬 Діалоги: {dialogueCount}
                        </span>
                        <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]">
                          🎯 Тести/Завдання: {practiceCount}
                        </span>
                        {contractRes && contractRes.errors.length > 0 ? (
                          <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--err-bg)] border border-[var(--err-border)] text-[var(--err-text)]">
                            ⛔ Помилки контракту: {contractRes.errors.length}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)]">
                            ✓ Контракт валідний
                          </span>
                        )}
                        {(() => {
                          if (!contractRes || contractRes.warnings.length === 0) return null;
                          const pendingGameWarnings = contractRes.warnings.filter(
                            (w) => w.code === 'PENDING_EXTERNAL_GAME'
                          );
                          const qualityWarningsCount =
                            contractRes.warnings.length - pendingGameWarnings.length;
                          return (
                            <>
                              {pendingGameWarnings.length > 0 && (
                                <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)]">
                                  🎮 Очікує файлів ігор: {pendingGameWarnings.length} (тихий пропуск)
                                </span>
                              )}
                              {qualityWarningsCount > 0 && (
                                <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-warning-bg)] border border-[var(--color-warning-border)] text-[var(--color-warning-text)]">
                                  💡 Порад якості: {qualityWarningsCount} (не блокують)
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>

                      {contractRes &&
                        (contractRes.errors.length > 0 ||
                          contractRes.warnings.length > 0 ||
                          (contractRes.formulaTraces && contractRes.formulaTraces.length > 0)) && (
                          <details className="font-sans text-[11px]">
                            <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
                              Переглянути деталі перевірки ({contractRes.errors.length} критич. · {contractRes.warnings.length} зауважень
                              {contractRes.formulaTraces && contractRes.formulaTraces.length > 0
                                ? ` · ${contractRes.formulaTraces.length} формул`
                                : ''}
                              )
                            </summary>
                            <div className="mt-1.5 space-y-1 max-h-40 overflow-y-auto">
                              {contractRes.errors.map((e, eIdx) => (
                                <div key={`e-${eIdx}`} className="text-[var(--err-text)]">
                                  ⛔ <strong>{e.path}:</strong> {e.message}
                                </div>
                              ))}
                              {contractRes.warnings.map((w, wIdx) => (
                                <div
                                  key={`w-${wIdx}`}
                                  className={
                                    w.code === 'PENDING_EXTERNAL_GAME'
                                      ? 'text-[var(--hl-text)]'
                                      : 'text-[var(--color-warning-text)]'
                                  }
                                >
                                  {w.code === 'PENDING_EXTERNAL_GAME' ? '🎮' : '💡'}{' '}
                                  <strong>{w.path}:</strong> {w.message}
                                </div>
                              ))}
                              {contractRes.formulaTraces && contractRes.formulaTraces.length > 0 && (
                                <div className="pt-1 mt-1 border-t border-[var(--color-border)] space-y-1 font-mono text-[10px] text-[var(--color-muted)]">
                                  <div className="font-sans font-bold text-[var(--color-text)]">
                                    ∑ Трасування генеративних формул:
                                  </div>
                                  {contractRes.formulaTraces.map((ft, ftIdx) => (
                                    <div key={`ft-${ftIdx}`} className="space-y-0.5 pl-1">
                                      <div className="font-sans font-semibold text-[var(--color-text)]">
                                        Блок #{ft.blockIndex + 1}
                                        {ft.title ? ` (${ft.title})` : ''}
                                      </div>
                                      {ft.lines.map((line, lIdx) => (
                                        <div key={`ftl-${lIdx}`} className="break-all">
                                          {line}
                                        </div>
                                      ))}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </details>
                        )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        ))}
      </div>

      {pendingExternalGamesCount > 0 && totalCriticalErrors === 0 && (
        <div className="status-panel status-panel--info text-xs">
          🎮 У сценаріях згадано зовнішні ігри ({pendingExternalGamesCount}), файли яких ще відсутні в <code className="font-mono">games/</code>. Імпорт дозволено: під час навчання ці етапи тихо пропускатимуться, а після додавання файлів активуються автоматично.
        </div>
      )}

      {totalCriticalErrors > 0 && (
        <div className="status-panel status-panel--danger text-xs">
          ⛔ Знайдено критичні помилки контракту ({totalCriticalErrors}) у черзі імпорту. Виправте зламані посилання, невідомі рушії або порожні відповіді (або вилучіть проблемний файл), перш ніж імпортувати.
        </div>
      )}

      <Button
        variant="accent"
        size="sm"
        disabled={totalCriticalErrors > 0}
        onClick={onExecuteImport}
        className="w-full text-xs font-bold py-2.5"
      >
        {totalCriticalErrors > 0
          ? `⛔ Виправте критичні помилки контракту (${totalCriticalErrors}) перед імпортом`
          : fileQueue.every((i) => i.fileType === 'developmental_pack')
          ? `🌿 Імпортувати ${fileQueue.length} розвивальний(і) пакет(и) поза предметами`
          : `🚀 Імпортувати ${fileQueue.length} елемент(ів) у «${currentGradeName}»`}
      </Button>
    </div>
  );
};
