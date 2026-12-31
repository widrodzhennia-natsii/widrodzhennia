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

            const recommendation = chapterRecommendations?.[chapter.id];
            const contextualBadge =
              recommendation === 'review'
                ? {
                    text: '🎯 Варто повторити',
                    color: 'var(--warn-text)',
                    bg: 'var(--warn-bg)',
                    border: 'var(--warn-border)',
                  }
                : deferredCount > 0
                ? {
                    text: `⏳ Відкладено: ${deferredCount}`,
                    color: 'var(--warn-text)',
                    bg: 'var(--warn-bg)',
                    border: 'var(--warn-border)',
                  }
                : newlyAvailableGames.length > 0
                ? {
                    text: `🎮 Нова міні-гра: ${newlyAvailableGames[0].title}`,
                    color: 'var(--hl-text)',
                    bg: 'var(--hl-bg)',
                    border: 'var(--hl-border)',
                  }
                : recommendation === 'confident'
                ? {
                    text: '⚡ Впевнено — можна прискорити',
                    color: 'var(--ok-text)',
                    bg: 'var(--ok-bg)',
                    border: 'var(--ok-border)',
                  }
                : null;

            const chVerif = resolveChapterVerificationMarker(chapter, subject);
            const chAuthor = chapter.attribution?.authorLabel || chapter.authorLabel;
            const chAiPct = chapter.attribution?.aiSharePercent;
            const hasSecondaryDetails = Boolean(
              chapter.islandStageName || chVerif.reviewedBy || chAuthor || chAiPct !== undefined
            );

            return (
              <div
                key={chapter.id}
                className="p-4 border-2 rounded-[var(--radius-md)] transition-all flex flex-wrap items-start sm:items-center justify-between gap-3"
                style={{
                  borderColor: isCompleted
                    ? 'var(--ok-border)'
                    : isCurrent || isStarted
                    ? 'var(--accent)'
                    : 'var(--border)',
                  backgroundColor: isCompleted ? 'var(--ok-bg)' : 'var(--surface)',
                }}
              >
                <div className="space-y-1.5 flex-prose-safe">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[var(--primary-dark)]">
                      Тема {idx + 1}.
                    </span>
                    {isCompleted ? (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--ok-text)',
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--ok-border)',
                        }}
                      >
                        ✓ Пройдено
                      </span>
                    ) : isStarted ? (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--warn-text)',
                          backgroundColor: 'var(--warn-bg)',
                          borderColor: 'var(--warn-border)',
                        }}
                      >
                        {resumeStepNum > 1 ? `▶ Крок ${resumeStepNum}` : '▶ Розпочато'}
                      </span>
                    ) : (
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--text)',
                          backgroundColor: 'var(--surface-alt)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        Доступно
                      </span>
                    )}

                    {contextualBadge && (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: contextualBadge.color,
                          backgroundColor: contextualBadge.bg,
                          borderColor: contextualBadge.border,
                        }}
                      >
                        {contextualBadge.text}
                      </span>
                    )}
                  </div>

                  <h3 className="font-extrabold text-sm text-[var(--text)] leading-snug">
                    {chapter.title}
                  </h3>

                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {stripInlineMarkup(chapter.description || '') ||
                      'Навчальний епізод із теоретичним матеріалом та інтерактивними вправами.'}
                  </p>

                  <div
                    className="text-[11px] flex flex-wrap items-center gap-x-2.5 gap-y-1 leading-snug"
                    title={chVerif.meta.summary}
                  >
                    <span
                      className="font-bold"
                      style={{
                        color: chVerif.meta.isWarning ? 'var(--warn-text)' : 'var(--ok-text)',
                      }}
                    >
                      {chVerif.meta.icon} {chVerif.meta.shortLabel}
                      {chVerif.meta.isWarning ? ' · можливі неточності' : ''}
                    </span>

                    {hasSecondaryDetails && (
                      <details className="inline-block text-[11px] text-[var(--text-muted)]">
                        <summary className="cursor-pointer font-semibold hover:text-[var(--text)] select-none list-none inline-flex items-center gap-1">
                          <span aria-hidden="true">ℹ️</span>
                          <span>Деталі теми</span>
                        </summary>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                          {chapter.islandStageName && <span>📍 {chapter.islandStageName}</span>}
                          {chVerif.reviewedBy && <span>· перевірено: {chVerif.reviewedBy}</span>}
                          {chAuthor && <span>· автор теми: {chAuthor}</span>}
                          {chAiPct !== undefined && (
                            <span className="tabular-nums">
                              · ШІ {chAiPct}% / Людина {100 - chAiPct}%
                            </span>
                          )}
                        </div>
                      </details>
                    )}
                  </div>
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
