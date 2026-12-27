import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { extractMicroFramesFromChapter } from '../../../core/pedagogy/microFeedExtractor';
import { useMicroFeedStore } from '../../../core/state/useMicroFeedStore';
import { Button } from '../../../components/ui/Button';
import { ViewportPopover } from '../../../components/ui/ViewportPopover';
import { extractStepLabel } from '../blocks/blockCapabilities';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

export interface DualPurposeTopicNode {
  id: string;
  title: string;
  hookText: string;
  stepIndex: number | null;
  conceptId?: string;
  origin: 'anchor' | 'step';
}

export function buildDualPurposeTopicNodes(
  steps: StoryBlock[],
  microAnchors?: MicroAnchorSpec[]
): DualPurposeTopicNode[] {
  const nodes: DualPurposeTopicNode[] = [];
  const coveredStepIndices = new Set<number>();

  if (Array.isArray(microAnchors)) {
    microAnchors.forEach((anchor, idx) => {
      let stepIndex: number | null = null;
      if (anchor.sourceStepId) {
        const foundById = steps.findIndex((s) => s.id === anchor.sourceStepId);
        if (foundById >= 0) stepIndex = foundById;
      }
      if (stepIndex === null && anchor.targetConceptId) {
        const foundByConcept = steps.findIndex(
          (s) => s.conceptId === anchor.targetConceptId
        );
        if (foundByConcept >= 0) stepIndex = foundByConcept;
      }
      if (stepIndex !== null) {
        coveredStepIndices.add(stepIndex);
      }
      nodes.push({
        id: anchor.id || `anchor_${idx}`,
        title: String(anchor.title || `Вузол ${idx + 1}`).trim(),
        hookText: String(anchor.associativeHook || anchor.explanation || '').trim(),
        stepIndex,
        conceptId: anchor.targetConceptId,
        origin: 'anchor',
      });
    });
  }

  steps.forEach((step, idx) => {
    if (coveredStepIndices.has(idx)) return;
    const hook = typeof step.associativeHook === 'string' ? step.associativeHook.trim() : '';
    const summary = typeof step.microSummary === 'string' ? step.microSummary.trim() : '';
    if (!hook && !summary) return;

    const label = extractStepLabel(step).trim();
    nodes.push({
      id: step.id || `step_node_${idx}`,
      title: label || `Крок ${idx + 1}`,
      hookText: hook || summary,
      stepIndex: idx,
      conceptId: step.conceptId,
      origin: 'step',
    });
  });

  return nodes;
}

interface DualPurposeTopicMapBarProps {
  questId: string;
  questTitle?: string;
  questDescription?: string;
  questStoryText?: string;
  subjectId?: string;
  gradeId?: string;
  steps: StoryBlock[];
  microAnchors?: MicroAnchorSpec[];
  safeIndex: number;
  completedBlockIds?: string[];
  deferredBlockIds?: string[];
  defaultCollapsed?: boolean;
  variant?: 'bar' | 'chip';
  onJumpToStep: (idx: number) => void;
}

export const DualPurposeTopicMapBar: React.FC<DualPurposeTopicMapBarProps> = ({
  questId,
  questTitle,
  questDescription,
  questStoryText,
  subjectId = 'custom',
  gradeId = 'grade_5',
  steps,
  microAnchors,
  safeIndex,
  completedBlockIds = [],
  deferredBlockIds = [],
  defaultCollapsed = false,
  variant = 'bar',
  onJumpToStep,
}) => {
  const requestOpenFeed = useMicroFeedStore((s) => s.requestOpenFeed);
  const [isExpanded, setIsExpanded] = useState<boolean>(
    variant === 'chip' ? false : !defaultCollapsed
  );
  const chipTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setIsExpanded(variant === 'chip' ? false : !defaultCollapsed);
  }, [questId, defaultCollapsed, variant]);

  const nodes = useMemo(
    () => buildDualPurposeTopicNodes(steps, microAnchors),
    [steps, microAnchors]
  );

  // Show only when chapter defines explicit microAnchors OR >= 2 blocks form an associative tree
  const hasExplicitAnchors = Array.isArray(microAnchors) && microAnchors.length > 0;
  if (nodes.length === 0 || (!hasExplicitAnchors && nodes.length < 2)) {
    return null;
  }

  const handleOpenChapterMicroFeed = () => {
    const extracted = extractMicroFramesFromChapter({
      chapter: {
        id: questId,
        title: questTitle || 'Поточний урок',
        description: questDescription || '',
        microAnchors,
        lesson: {
          storyText: questStoryText || '',
        },
      },
      pipeline: steps,
      gradeId,
      gradeLabel: '',
      subjectId,
      subjectTitle: '',
      chapterIndex: 0,
    });
    if (extracted.length === 0) return;
    setIsExpanded(false);
    requestOpenFeed({
      customFrames: extracted,
      previewLabel: questTitle ? `Мікроповторення: ${questTitle}` : 'Мікроповторення уроку',
    });
  };

  if (variant === 'chip') {
    return (
      <>
        <button
          ref={chipTriggerRef}
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-expanded={isExpanded}
          aria-haspopup="dialog"
          className={`density-seg-btn ${isExpanded ? 'density-seg-btn--active' : ''}`}
          title="Асоціативна карта підтем та швидке мікроповторення"
        >
          🗺️ Карта теми ({nodes.length})
        </button>

        <ViewportPopover
          isOpen={isExpanded}
          onClose={() => setIsExpanded(false)}
          triggerRef={chipTriggerRef}
          preferredWidth={360}
          preferredMaxHeight={420}
          align="end"
          ariaLabel="Асоціативна карта підтем уроку"
        >
          <div className="p-3 space-y-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
              <span className="text-xs font-extrabold text-[var(--primary-dark)]">
                🧭 Карта підтем ({nodes.length})
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleOpenChapterMicroFeed}
              >
                ⚡ Мікрострічка
              </Button>
            </div>
            <div className="flex flex-col gap-1.5">
              {nodes.map((node, idx) => {
                const isCurrent = node.stepIndex !== null && node.stepIndex === safeIndex;
                const isJumpable = node.stepIndex !== null;
                const nodeBlockId =
                  node.stepIndex !== null
                    ? steps[node.stepIndex]?.id || `step_${node.stepIndex}`
                    : null;
                const isNodeDone = Boolean(nodeBlockId && completedBlockIds.includes(nodeBlockId));
                const isNodeDeferred = Boolean(
                  nodeBlockId && !isNodeDone && deferredBlockIds.includes(nodeBlockId)
                );
                const cleanHook = stripInlineMarkup(node.hookText || '');
                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!isJumpable}
                    onClick={() => {
                      if (node.stepIndex !== null) {
                        setIsExpanded(false);
                        onJumpToStep(node.stepIndex);
                      }
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-[var(--radius-sm)] border text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isCurrent
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] font-extrabold'
                        : isNodeDeferred
                        ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)] font-semibold'
                        : isNodeDone
                        ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)] font-semibold'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] font-semibold'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="break-words font-bold leading-snug">
                        {isNodeDone ? '✓ ' : isNodeDeferred ? '⏳ ' : ''}
                        {idx + 1}. {node.title}
                      </span>
                      <span className="text-[10px] font-mono shrink-0">
                        {isNodeDeferred
                          ? 'відкладено'
                          : node.stepIndex !== null
                          ? `кр. ${node.stepIndex + 1}`
                          : ''}
                      </span>
                    </div>
                    {cleanHook && (
                      <p className="text-[11px] font-normal text-[var(--text-muted)] break-words mt-0.5 leading-snug">
                        {cleanHook}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </ViewportPopover>
      </>
    );
  }

  return (
    <section
      aria-label="Асоціативна карта підтем уроку"
      className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 space-y-2 min-w-0 max-w-full comfort-no-print"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-expanded={isExpanded}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--primary-dark)] hover:text-[var(--accent)] cursor-pointer min-w-0 max-w-full text-left"
        >
          <span className="truncate">
            🧭 Асоціативна карта підтем ({nodes.length}{' '}
            {nodes.length === 1 ? 'вузол' : nodes.length < 5 ? 'вузли' : 'вузлів'})
          </span>
          <span className="text-[11px] font-bold text-[var(--text-muted)] whitespace-nowrap">
            {isExpanded ? '▴ Згорнути' : '▾ Показати'}
          </span>
        </button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleOpenChapterMicroFeed}
        >
          ⚡ Повторити в мікрострічці
        </Button>
      </div>

      {isExpanded && (
        <div className="flex flex-wrap gap-1.5 pt-0.5 min-w-0 max-w-full">
          {nodes.map((node, idx) => {
            const isCurrent = node.stepIndex !== null && node.stepIndex === safeIndex;
            const isJumpable = node.stepIndex !== null;
            const nodeBlockId =
              node.stepIndex !== null
                ? steps[node.stepIndex]?.id || `step_${node.stepIndex}`
                : null;
            const isNodeDone = Boolean(nodeBlockId && completedBlockIds.includes(nodeBlockId));
            const isNodeDeferred = Boolean(
              nodeBlockId && !isNodeDone && deferredBlockIds.includes(nodeBlockId)
            );
            return (
              <Button
                key={node.id}
                type="button"
                variant={isCurrent ? 'primary' : 'outline'}
                size="sm"
                disabled={!isJumpable}
                title={stripInlineMarkup(node.hookText || node.title)}
                onClick={() => {
                  if (node.stepIndex !== null) {
                    onJumpToStep(node.stepIndex);
                  }
                }}
                className="text-left min-w-0 max-w-full h-auto py-1.5"
              >
                <span className="whitespace-normal break-words leading-snug text-left">
                  {isNodeDone ? '✓ ' : isNodeDeferred ? '⏳ ' : ''}
                  {idx + 1}. {node.title}
                  {node.stepIndex !== null ? ` · кр. ${node.stepIndex + 1}` : ''}
                </span>
              </Button>
            );
          })}
        </div>
      )}
    </section>
  );
};
