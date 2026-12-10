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
}) => {
  const lessonValidations = useMemo(() => {
    const map = new Map<number, ScenarioContractResult>();
    fileQueue.forEach((item, idx) => {
      if (item.fileType === 'lesson') {
        map.set(
          idx,
          ScenarioContractValidator.validateLessonContract({
            blocks: item.pipeline || [],
            title: item.title,
          })
        );
      }
    });
    return map;
  }, [fileQueue]);

  const totalCriticalErrors = useMemo(() => {
    let sum = 0;
    lessonValidations.forEach((v) => {
      sum += v.errors.length;
    });
    return sum;
  }, [lessonValidations]);

  if (fileQueue.length === 0) return null;

  return (
    <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 border-[var(--color-border)]">
        <span className="font-extrabold text-[var(--color-primary-dark)] text-xs uppercase tracking-wide">
          📄 Черга імпорту ({fileQueue.length}):
        </span>

        <Button
          variant="outline"
          size="sm"
          onClick={onDeduplicate}
          className="text-[10px] font-extrabold py-1 px-3"
        >
          🧹 Очистити дублікати
        </Button>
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
                  <option value="media">🖼️ Медіаресурс</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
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
                    (b: any) => b.type === 'block_dialogue' || b.type === 'dialogue'
                  ).length;
                  const theoryCount = blocks.filter(
                    (b: any) => b.type === 'block_theory_rule' || b.type === 'block_anchor_fact'
                  ).length;
                  const practiceCount = blocks.filter(
                    (b: any) =>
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
                        {contractRes && contractRes.warnings.length > 0 && (
                          <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-warning-bg)] border border-[var(--color-warning-border)] text-[var(--color-warning-text)]">
                            💡 Порад якості: {contractRes.warnings.length} (не блокують)
                          </span>
                        )}
                      </div>

                      {contractRes && (contractRes.errors.length > 0 || contractRes.warnings.length > 0) && (
                        <details className="font-sans text-[11px]">
                          <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
                            Переглянути деталі перевірки ({contractRes.errors.length} критич. · {contractRes.warnings.length} порад)
                          </summary>
                          <div className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
                            {contractRes.errors.map((e, eIdx) => (
                              <div key={`e-${eIdx}`} className="text-[var(--err-text)]">
                                ⛔ <strong>{e.path}:</strong> {e.message}
                              </div>
                            ))}
                            {contractRes.warnings.map((w, wIdx) => (
                              <div key={`w-${wIdx}`} className="text-[var(--color-warning-text)]">
                                💡 <strong>{w.path}:</strong> {w.message}
                              </div>
                            ))}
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
