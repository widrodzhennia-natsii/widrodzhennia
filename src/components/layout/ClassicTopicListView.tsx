import React from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Chapter, SubjectConfig } from '../../curriculum/types';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import { ChapterMasteryRecommendation } from '../../core/pedagogy/chapterMasterySummary';
import type { QuestResumeRecord } from '../../core/contracts/profile.contract';
import { resolveChapterVerificationMarker } from '../../core/curriculum/attributionHelper';
import { useScrollPositionMemory } from '../../core/storage/viewDraftPersistence';
import { getNewlyAvailableExternalGamesForQuest } from '../../core/ingestion/externalGameDiscoveryTracker';
import { ContentLoaderService } from '../../services/contentLoaderService';
import {
  getCanvasGamesAvailabilityRevision,
  subscribeCanvasGamesAvailability,
} from '../../core/ingestion/bundledCanvasGamesIndex';

interface ClassicTopicListViewProps {
  subjectName?: string;
  subject?: SubjectConfig;
  chapters: Chapter[];
  currentChapterIndex: number;
  startedQuestIds: string[];
  completedQuestIds: string[];
  completedTaskIds?: string[];
  questProgressMap?: Record<string, QuestResumeRecord>;
  chapterRecommendations?: Record<string, ChapterMasteryRecommendation>;
  onSelectChapter: (index: number) => void;
  onSelectChapterPractice?: (index: number) => void;
}

export const ClassicTopicListView: React.FC<ClassicTopicListViewProps> = ({
  subjectName,
  subject,
  chapters,
  currentChapterIndex,
  startedQuestIds,
  completedQuestIds,
  completedTaskIds = [],
  questProgressMap,
  chapterRecommendations,
  onSelectChapter,
  onSelectChapterPractice,
}) => {
  const scrollKey = `nush_topic_list_scroll_v1_${subject?.id || subjectName || 'default'}`;
  useScrollPositionMemory(scrollKey);
  const availabilityRevision = React.useSyncExternalStore(
    subscribeCanvasGamesAvailability,
    getCanvasGamesAvailabilityRevision,
    getCanvasGamesAvailabilityRevision
  );
  void availabilityRevision;

  return (
    <Card title={`📋 Список Тем: ${subjectName || 'Навчальний предмет'}`}>
      <p className="text-xs text-[var(--color-muted)] mb-3 leading-relaxed">
        Усі теми відкриті для вільного вивчення. Розпочаті та пройдені теми виділені яскравіше.
      </p>

      <div className="space-y-3">
        {chapters.length === 0 ? (
          <div className="p-10 text-center bg-[var(--color-bg)] border-2 border-dashed border-[var(--color-border)] rounded-[var(--radius-md)]">
            <span className="text-3xl block mb-2">📚</span>
            <p className="text-xs text-[var(--color-muted)] font-bold">
              Для цього предмета ще немає доданих уроків чи тем.
            </p>
          </div>
        ) : (
          chapters.map((chapter, idx) => {
            const isCompleted = completedQuestIds.includes(chapter.id);
            const isStarted = startedQuestIds.includes(chapter.id);
            const isCurrent = idx === currentChapterIndex && isStarted && !isCompleted;
            const resumeRec = questProgressMap?.[chapter.id];
            const resumeStepNum = resumeRec ? resumeRec.lastStepIndex + 1 : 0;
            const deferredCount = resumeRec?.deferredBlockIds?.length || 0;
            const newlyAvailableGames = isCompleted
              ? getNewlyAvailableExternalGamesForQuest({
                  questId: chapter.id,
                  subjectId: subject?.subjectCategory || subject?.id,
                  steps:
                    ContentLoaderService.getPipelineForChapter(chapter.id, subject?.id) || [],
                  completedQuestIds,
                  completedTaskIds,
                })
              : [];

            return (
              <div
                key={chapter.id}
                className="p-4 border-2 rounded-[var(--radius-md)] transition-all flex flex-wrap items-start sm:items-center justify-between gap-3"
                style={{
                  borderColor: isCompleted
                    ? 'var(--color-success-border)'
                    : isCurrent || isStarted
                    ? 'var(--color-primary)'
                    : 'var(--color-border)',
                  backgroundColor: isCompleted
                    ? 'var(--color-success-bg)'
                    : 'var(--color-surface)',
                }}
              >
                <div className="space-y-1.5 flex-prose-safe">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[var(--color-primary-dark)]">
                      Тема {idx + 1}.
                    </span>
                    {isCompleted ? (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-success-text)',
                          backgroundColor: 'var(--color-surface)',
                          borderColor: 'var(--color-success-border)',
                        }}
                      >
                        ✓ Пройдено
                      </span>
                    ) : isStarted ? (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-warning-text)',
                          backgroundColor: 'var(--color-warning-bg)',
                          borderColor: 'var(--color-warning-border)',
                        }}
                      >
                        {resumeStepNum > 1 ? `▶ Крок ${resumeStepNum}` : '▶ Розпочато'}
                      </span>
                    ) : (
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-neutral-text)',
                          backgroundColor: 'var(--color-neutral-bg)',
                          borderColor: 'var(--color-neutral-border)',
                        }}
                      >
                        Доступно
                      </span>
                    )}

                    {newlyAvailableGames.length > 0 && (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--hl-text)',
                          backgroundColor: 'var(--hl-bg)',
                          borderColor: 'var(--hl-border)',
                        }}
                      >
                        🎮 Нова міні-гра: {newlyAvailableGames[0].title}
                      </span>
                    )}

                    {deferredCount > 0 && (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--warn-text)',
                          backgroundColor: 'var(--warn-bg)',
                          borderColor: 'var(--warn-border)',
                        }}
                      >
                        ⏳ Відкладено: {deferredCount}
                      </span>
                    )}

                    {chapter.islandStageName && (
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-muted)',
                          backgroundColor: 'var(--color-surface-subtle)',
                          borderColor: 'var(--color-border)',
                        }}
                      >
                        📍 {chapter.islandStageName}
                      </span>
                    )}

                    {chapterRecommendations?.[chapter.id] === 'review' && (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-warning-text)',
                          backgroundColor: 'var(--color-warning-bg)',
                          borderColor: 'var(--color-warning-border)',
                        }}
                      >
                        🎯 Варто повторити
                      </span>
                    )}

                    {chapterRecommendations?.[chapter.id] === 'confident' && (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-success-text)',
                          backgroundColor: 'var(--color-success-bg)',
                          borderColor: 'var(--color-success-border)',
                        }}
                      >
                        ⚡ Впевнено — можна прискорити
                      </span>
                    )}
                  </div>

                  <h3 className="font-extrabold text-sm text-[var(--color-text)] leading-snug">
                    {chapter.title}
                  </h3>

                  <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                    {stripInlineMarkup(chapter.description || '') ||
                      'Навчальний епізод із теоретичним матеріалом та інтерактивними вправами.'}
                  </p>

                  {(() => {
                    const chVerif = resolveChapterVerificationMarker(chapter, subject);
                    const chAuthor = chapter.attribution?.authorLabel || chapter.authorLabel;
                    const chAiPct = chapter.attribution?.aiSharePercent;
                    return (
                      <div
                        className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug"
                        title={chVerif.meta.summary}
                      >
                        <span
                          className="font-bold"
                          style={{
                            color: chVerif.meta.isWarning
                              ? 'var(--color-warning-text)'
                              : 'var(--color-success-text)',
                          }}
                        >
                          {chVerif.meta.icon} {chVerif.meta.shortLabel}
                          {chVerif.meta.isWarning ? ' · можливі неточності' : ''}
                        </span>
                        {chVerif.reviewedBy && (
                          <span className="text-[var(--text-muted)]">
                            · перевірено: {chVerif.reviewedBy}
                          </span>
                        )}
                        {chAuthor && (
                          <span className="text-[var(--text-muted)]">· автор теми: {chAuthor}</span>
                        )}
                        {chAiPct !== undefined && (
                          <span className="text-[var(--text-muted)] tabular-nums">
                            · ШІ {chAiPct}% / Людина {100 - chAiPct}%
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div className="w-full sm:w-auto flex flex-wrap flex-col sm:flex-row gap-2 min-w-0 max-w-full">
                  <Button
                    variant={isCurrent || isStarted ? 'accent' : 'primary'}
                    size="sm"
                    onClick={() => onSelectChapter(idx)}
                    className="w-full sm:w-auto text-xs font-bold px-3 py-2"
                  >
                    {!isCompleted && isStarted && resumeStepNum > 1
                      ? `▶ Продовжити (крок ${resumeStepNum})`
                      : '📖 Відкрити урок'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onSelectChapterPractice ? onSelectChapterPractice(idx) : onSelectChapter(idx)
                    }
                    className="w-full sm:w-auto text-xs font-bold px-3 py-2"
                  >
                    🎯 Тільки вправи
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
};
