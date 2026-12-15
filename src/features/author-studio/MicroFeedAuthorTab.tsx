import React, { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { MicroAnchorSpec } from '../../core/contracts/microFeed.contract';
import { Chapter, GradeConfig, SubjectConfig } from '../../curriculum/types';
import { extractMicroFramesFromChapter } from '../../core/pedagogy/microFeedExtractor';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { MicroAnchorEditorCard } from './MicroAnchorEditorCard';

interface MicroFeedAuthorTabProps {
  activeGrade?: GradeConfig;
  activeSubject?: SubjectConfig;
  activeChapter?: Chapter;
  lessonTitle: string;
  draftBlocks: any[];
  anchors?: MicroAnchorSpec[];
  onChangeAnchors?: (next: MicroAnchorSpec[]) => void;
  onSaveLesson?: () => void;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const MicroFeedAuthorTab: React.FC<MicroFeedAuthorTabProps> = ({
  activeGrade,
  activeSubject,
  activeChapter,
  lessonTitle,
  draftBlocks,
  anchors: controlledAnchors,
  onChangeAnchors,
  onSaveLesson,
  onNotify,
}) => {
  const requestOpenFeed = useMicroFeedStore((s) => s.requestOpenFeed);
  const [localAnchors, setLocalAnchors] = useState<MicroAnchorSpec[]>(() =>
    activeChapter?.microAnchors ? [...activeChapter.microAnchors] : []
  );
  const anchors = controlledAnchors ?? localAnchors;
  const setAnchors = (updater: MicroAnchorSpec[] | ((prev: MicroAnchorSpec[]) => MicroAnchorSpec[])) => {
    const next = typeof updater === 'function' ? updater(anchors) : updater;
    if (onChangeAnchors) {
      onChangeAnchors(next);
    } else {
      setLocalAnchors(next);
    }
  };

  const handleAutoDraftFromLesson = () => {
    const tempChapter: Chapter = activeChapter || {
      id: `draft_${Date.now()}`,
      title: lessonTitle || 'Чернетка уроку',
      description: '',
      lesson: {} as any,
    };
    const extracted = extractMicroFramesFromChapter({
      chapter: tempChapter,
      pipeline: draftBlocks,
      gradeId: activeGrade?.id || 'grade_5',
      gradeLabel: activeGrade?.name || '5 клас',
      subjectId: activeSubject?.id || 'math',
      subjectTitle: activeSubject?.name || 'Предмет',
      subjectCategory: activeSubject?.subjectCategory,
      chapterIndex: 0,
    });

    const mapped: MicroAnchorSpec[] = extracted.slice(0, 5).map((f, i) => {
      const linkedBlock =
        typeof f.stepIndex === 'number' ? draftBlocks[f.stepIndex] : undefined;
      return {
        id: `anchor_${i + 1}`,
        title: f.headline,
        estimatedSec: f.estimatedSec,
        associativeHook: f.associativeHook,
        explanation: f.bodyText,
        anchorVisualHint: f.inlineWidgetMarkup,
        sourceStepId: linkedBlock?.id || undefined,
        targetConceptId: f.conceptId || linkedBlock?.conceptId || undefined,
      };
    });

    if (mapped.length === 0) {
      mapped.push({
        id: 'anchor_1',
        title: lessonTitle || 'Ключовий образ теми',
        estimatedSec: 20,
        associativeHook: 'Коротка асоціація для запам’ятовування за 10 секунд.',
        explanation: 'Пояснення суті правила чи формули.',
      });
    }
    setAnchors(mapped);
    onNotify(`Сформовано ${mapped.length} мікрофреймів із поточного уроку!`, 'success');
  };

  const handlePreviewInPlayer = () => {
    const frames = anchors.map((a, idx) => ({
      id: a.id || `author_preview_${idx}`,
      kind: 'associative_anchor' as const,
      origin: 'manual_yaml_anchor' as const,
      gradeId: activeGrade?.id || 'grade_5',
      gradeLabel: activeGrade?.name || '5 клас',
      subjectId: activeSubject?.id || 'custom',
      subjectTitle: activeSubject?.name || 'Авторський курс',
      chapterId: activeChapter?.id || 'draft',
      chapterIndex: 0,
      chapterTitle: lessonTitle || 'Авторський урок',
      chainId: 'author_preview_chain',
      chainOrder: idx + 1,
      chainTotal: anchors.length,
      estimatedSec: a.estimatedSec || 20,
      headline: a.title,
      associativeHook: a.associativeHook,
      bodyText: a.explanation || a.associativeHook,
      illustrationKind: a.illustrationKind,
      inlineWidgetMarkup: a.anchorVisualHint,
      interaction: {
        kind: 'self_recall' as const,
        prompt: 'Перевірка авторського якоря:',
        revealText: a.explanation || a.associativeHook,
        actionLabel: 'Зрозумів, закріпити',
      },
    }));

    if (frames.length === 0) {
      onNotify('Спершу додайте або згенеруйте хоча б один якір.', 'warning');
      return;
    }
    requestOpenFeed({
      customFrames: frames,
      previewLabel: 'Попередній перегляд авторського мікроуроку',
    });
  };

  const blockOptions = useMemo(
    () =>
      draftBlocks
        .map((b, idx) => {
          const id = String(b?.id || '').trim();
          if (!id) return null;
          const label = String(b?.title || b?.headline || b?.question || b?.type || id).trim();
          return { id, label: `Крок ${idx + 1} (${id}) · ${label}` };
        })
        .filter((item): item is { id: string; label: string } => Boolean(item)),
    [draftBlocks]
  );

  const buildYamlSnippet = () => {
    const lines = ['microAnchors:'];
    anchors.forEach((a, idx) => {
      lines.push(`  - id: "${a.id || `anchor_${idx + 1}`}"`);
      lines.push(`    title: "${a.title.replace(/"/g, '\\"')}"`);
      lines.push(`    estimatedSec: ${a.estimatedSec || 20}`);
      lines.push(`    associativeHook: "${a.associativeHook.replace(/"/g, '\\"')}"`);
      if (a.sourceStepId) {
        lines.push(`    sourceStepId: "${a.sourceStepId}"`);
      }
      if (a.targetConceptId) {
        lines.push(`    targetConceptId: "${a.targetConceptId.replace(/"/g, '\\"')}"`);
      }
      if (a.illustrationKind) {
        lines.push(`    illustrationKind: "${a.illustrationKind}"`);
      }
      if (a.explanation) {
        lines.push(`    explanation: "${a.explanation.replace(/"/g, '\\"')}"`);
      }
      if (a.anchorVisualHint) {
        lines.push(`    anchorVisualHint: "${a.anchorVisualHint.replace(/"/g, '\\"')}"`);
      }
    });
    return lines.join('\n');
  };

  return (
    <div className="card space-y-4 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex-prose-safe space-y-1">
          <h2 className="text-lg font-extrabold text-[var(--primary-dark)]">
            ⚡ Асоціативні вузли подвійного призначення (урок ↔ мікрострічка)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            В уроці ці якорі працюють як карта підтем і вхідні гачки, а у вертикальній стрічці — як
            картки швидкого повторення й початкові асоціативні дерева.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
          <Button type="button" variant="primary" size="sm" onClick={handleAutoDraftFromLesson}>
            ⚡ Зібрати з кроків уроку
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setAnchors((prev) => [
                ...prev,
                {
                  id: `anchor_${prev.length + 1}`,
                  title: 'Новий асоціативний якір',
                  estimatedSec: 20,
                  associativeHook: 'Ключовий образ або життєва асоціація…',
                  explanation: 'Стисле пояснення правила чи факту.',
                },
              ])
            }
          >
            + Додати якір
          </Button>
          <Button type="button" variant="accent" size="sm" onClick={handlePreviewInPlayer}>
            ▶ Переглянути в плеєрі
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(buildYamlSnippet());
              onNotify('Секцію microAnchors скопійовано в буфер обміну!', 'success');
            }}
          >
            📋 Копіювати YAML
          </Button>
          {onSaveLesson && (
            <Button type="button" variant="accent" size="sm" onClick={onSaveLesson}>
              💾 Зберегти в урок
            </Button>
          )}
        </div>
      </div>

      {anchors.length === 0 ? (
        <div className="status-panel status-panel--neutral">
          Ще немає ручних мікроякорів для цієї глави. Натисніть «⚡ Зібрати з кроків уроку» або
          додайте власний якір.
        </div>
      ) : (
        <div className="space-y-3">
          {anchors.map((a, idx) => (
            <MicroAnchorEditorCard
              key={a.id || idx}
              anchor={a}
              index={idx}
              blockOptions={blockOptions}
              onChange={(patch) =>
                setAnchors((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                )
              }
              onRemove={() => setAnchors((prev) => prev.filter((_, i) => i !== idx))}
            />
          ))}
        </div>
      )}
    </div>
  );
};
