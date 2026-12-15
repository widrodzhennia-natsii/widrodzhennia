import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { interpolateVarTemplate, VarMap } from '../../../core/vars/var-engine';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { TextLensMode } from '../TextLensSwitch';
import {
  extractAnchorFactSummary,
  extractFallbackBodyText,
  extractTheoryRuleSummary,
} from '../blocks/blockCapabilities';

export interface ResolvedDualPurposeAnchor {
  title: string;
  hookText: string;
  distinctSummary: string;
  visualHint: string;
  conceptId?: string;
}

export function resolveStepDualPurposeAnchor(
  step: StoryBlock,
  matchedAnchor?: MicroAnchorSpec,
  vars?: VarMap
): ResolvedDualPurposeAnchor | null {
  const s = step as any;
  const safeVars: VarMap = vars ?? {};
  const rawHook = String(s.associativeHook || matchedAnchor?.associativeHook || '').trim();
  const hookText = rawHook ? interpolateVarTemplate(rawHook, safeVars).trim() : '';

  const rawSummary = String(s.microSummary || matchedAnchor?.explanation || '').trim();
  const summaryText = rawSummary ? interpolateVarTemplate(rawSummary, safeVars).trim() : '';

  const mainBodyRaw = String(
    extractAnchorFactSummary(s) || extractTheoryRuleSummary(s) || extractFallbackBodyText(s) || ''
  ).trim();
  const mainBodyNormalized = interpolateVarTemplate(mainBodyRaw, safeVars).trim();

  const distinctSummary =
    summaryText &&
    summaryText !== hookText &&
    summaryText !== mainBodyNormalized &&
    !mainBodyNormalized.includes(summaryText)
      ? summaryText
      : '';

  const visualHint = String(matchedAnchor?.anchorVisualHint || '').trim();

  if (!hookText && !distinctSummary && !visualHint) {
    return null;
  }

  return {
    title: String(matchedAnchor?.title || '').trim(),
    hookText: hookText || distinctSummary,
    distinctSummary: hookText ? distinctSummary : '',
    visualHint,
    conceptId: s.conceptId || matchedAnchor?.targetConceptId,
  };
}

interface DualPurposeAnchorBannerProps {
  step: StoryBlock;
  matchedAnchor?: MicroAnchorSpec;
  vars?: VarMap;
  activeLens: TextLensMode;
  previewMode?: boolean;
}

export const DualPurposeAnchorBanner: React.FC<DualPurposeAnchorBannerProps> = ({
  step,
  matchedAnchor,
  vars,
  activeLens,
  previewMode = false,
}) => {
  const resolved = resolveStepDualPurposeAnchor(step, matchedAnchor, vars);
  if (!resolved) return null;

  return (
    <div
      role="note"
      aria-label="Асоціативний орієнтир підтеми"
      className="mb-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] px-3.5 py-2.5 space-y-1.5 min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--hl-text)] min-w-0 max-w-full">
        <span className="flex-prose-safe">
          🔗 {resolved.title ? `${resolved.title} · Вхід у підтему` : 'Асоціативний орієнтир підтеми'}
        </span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">
          {resolved.conceptId ? `вузол: ${resolved.conceptId}` : 'урок ↔ стрічка'}
        </span>
      </div>

      {resolved.hookText && (
        <div className="text-[13px] font-semibold leading-snug text-[var(--text)] flex-prose-safe">
          <RichBlockText
            text={resolved.hookText}
            vars={vars}
            activeLens={activeLens}
            interactiveWidgets={!previewMode}
          />
        </div>
      )}

      {(resolved.distinctSummary || resolved.visualHint) && (
        <details className="pt-0.5 text-xs">
          <summary className="cursor-pointer select-none text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text)]">
            Теза для швидкого повторення (мікрокартка)
          </summary>
          <div className="pt-1.5 space-y-1.5 text-[var(--text)] leading-relaxed flex-prose-safe">
            {resolved.distinctSummary && (
              <RichBlockText
                text={resolved.distinctSummary}
                vars={vars}
                activeLens={activeLens}
                interactiveWidgets={!previewMode}
              />
            )}
            {resolved.visualHint && (
              <RichBlockText
                text={resolved.visualHint}
                vars={vars}
                activeLens={activeLens}
                interactiveWidgets={!previewMode}
              />
            )}
          </div>
        </details>
      )}
    </div>
  );
};
