import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { BlueprintDiagramCard } from '../BlueprintDiagramCard';
import { TaskIllustrationCard } from '../components/TaskIllustrationCard';
import { extractAnchorFactSummary, extractTheoryRuleSummary } from './blockCapabilities';
import { ResolvedBlockContext } from './blockProps';
import {
  looksLikeLatexFormula,
  MathFormulaRenderer,
} from '../../../components/ui/richtext/MathFormulaRenderer';
import { splitFormulaSegments } from '../../../core/utils/formatMathAndNewlines';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

interface TheoryFactProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

const FormulaExpressionPart: React.FC<{
  expr: string;
  vars?: Record<string, any>;
}> = ({ expr, vars }) => {
  if (
    expr.includes('$') ||
    expr.includes('{{') ||
    expr.includes('[[') ||
    expr.includes('**')
  ) {
    return <RichBlockText text={expr} vars={vars} />;
  }
  if (looksLikeLatexFormula(expr)) {
    return <MathFormulaRenderer latex={expr} displayMode />;
  }
  return <span className="whitespace-pre-line">{expr}</span>;
};

const FormulaTextBox: React.FC<{
  formulaText: unknown;
  vars?: Record<string, any>;
  variant?: 'fact' | 'rule';
}> = ({ formulaText, vars, variant = 'fact' }) => {
  const segments = splitFormulaSegments(formulaText);
  if (segments.length === 0) return null;

  const containerCls =
    variant === 'rule'
      ? 'p-2.5 sm:p-3 bg-[var(--color-surface)] rounded border border-[var(--color-primary)] text-center font-mono font-extrabold text-[var(--color-primary-dark)] shadow-xs'
      : 'p-2 sm:p-2.5 bg-[var(--color-bg)] rounded border border-[var(--color-primary)] text-center font-mono font-extrabold text-[var(--color-primary-dark)] shadow-xs';

  if (segments.length > 1) {
    return (
      <div className={containerCls}>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {segments.map((seg, idx) => (
            <div
              key={idx}
              className="px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs sm:text-sm font-mono font-extrabold text-[var(--color-primary-dark)]"
            >
              <FormulaExpressionPart expr={seg} vars={vars} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${containerCls} ${variant === 'rule' ? 'text-base sm:text-lg' : 'text-sm sm:text-base'}`}>
      <FormulaExpressionPart expr={segments[0]} vars={vars} />
    </div>
  );
};

export const AnchorFactBlock: React.FC<TheoryFactProps> = ({ step, ctx }) => {
  const s = step as any;
  const summaryText = extractAnchorFactSummary(s);

  return (
    <div className="p-5 bg-[var(--color-fact-bg)] border border-[var(--color-fact-border)] rounded-[var(--radius-md)] shadow-card space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2 min-w-0 max-w-full">
        <span className="px-2.5 py-1 text-[11px] font-bold bg-[var(--accent)] text-[var(--accent-text)] rounded shadow-xs">
          📜 {s.year && String(s.year) !== '0' ? `${s.year} · ` : ''}
          {s.locationLabel || 'Контекст уроку'}
        </span>
        <ReadAloudBar
          sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
          text={[
            s.associativeHook,
            s.headline,
            summaryText,
            s.formulaText,
            ...(s.stepByStepBreakdown || []),
          ]
            .filter(Boolean)
            .join('. ')}
        />
      </div>

      {s.headline && (
        <h3 className="text-base font-extrabold text-[var(--hl-text)]">
          {stripInlineMarkup(String(s.headline))}
        </h3>
      )}

      <div className="reading-focus-item text-[14px] text-[var(--color-text)] leading-relaxed font-medium p-3.5 bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] shadow-xs space-y-3">
        <RichBlockText
          text={summaryText || s.headline || 'Теоретичні та контекстні відомості.'}
          codeSnippet={s.codeSnippet}
          codeLanguage={s.codeLanguage}
          vars={ctx.resolvedVars}
          interactiveWidgets={!ctx.previewMode}
          resetSignal={ctx.resetSignal}
          activeLens={ctx.activeLens}
        />

        {s.formulaText && (
          <FormulaTextBox formulaText={s.formulaText} vars={ctx.resolvedVars} variant="fact" />
        )}

        {s.stepByStepBreakdown && s.stepByStepBreakdown.length > 0 && (
          <ul className="space-y-2 pt-1">
            {s.stepByStepBreakdown.map((item: string, idx: number) => (
              <li
                key={idx}
                className="p-2.5 bg-[var(--color-surface-subtle)] rounded border border-[var(--color-border)] flex items-start gap-3 text-[13px]"
              >
                <span className="flex items-center justify-center w-5 h-5 bg-[var(--accent)] text-[var(--accent-text)] text-[10px] font-extrabold rounded-[var(--radius-sm)] shrink-0">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <RichBlockText text={item} vars={ctx.resolvedVars} activeLens={ctx.activeLens} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <BlueprintDiagramCard blueprint={s.blueprint} geometry={s.geometry} />

      {!ctx.previewMode &&
        !ctx.hideInlineNextCta &&
        (!ctx.isStacked || ctx.isCurrent) &&
        !(ctx.bookPageMode && ctx.effectiveDensity === 'document' && !ctx.isLast) && (
          <Button
            variant="primary"
            onClick={() => {
              ctx.onAddTraitPoints('curiosity', 4);
              ctx.onStepAdvance();
            }}
            className="w-full text-xs font-bold py-2.5 mt-1"
          >
            {ctx.isLast ? 'Завершити розбір 🎯' : 'Зрозуміло! Продовжити →'}
          </Button>
        )}
    </div>
  );
};

export const TheoryRuleBlock: React.FC<TheoryFactProps> = ({ step, ctx }) => {
  const s = step as any;
  const summaryText = extractTheoryRuleSummary(s);

  return (
    <div className="p-4 sm:p-5 bg-[var(--color-theory-bg)] border-2 border-[var(--color-theory-border)] rounded-[var(--radius-md)] shadow-card space-y-3.5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
            <span className="w-6 h-6 flex items-center justify-center bg-[var(--accent)] text-[var(--accent-text)] rounded-[var(--radius-sm)] text-[10px]">
              📖
            </span>
            Опорний конспект
          </div>
          <ReadAloudBar
            sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
            text={[
              s.associativeHook,
              s.title,
              summaryText,
              s.formulaText,
              ...(s.stepByStepBreakdown || []),
            ]
              .filter(Boolean)
              .join('. ')}
          />
        </div>
        <h3 className="text-lg sm:text-xl font-extrabold text-[var(--color-text)]">
          {stripInlineMarkup(String(s.title || ''))}
        </h3>
      </div>

      <div className="reading-focus-item p-3.5 sm:p-4 bg-[var(--color-theory-accent)] border border-[var(--color-fact-border)] rounded-[var(--radius-sm)] space-y-2.5">
        <div className="text-[14px] font-semibold text-[var(--color-text)] leading-relaxed">
          <RichBlockText
            text={summaryText || s.title || 'Опорне правило уроку.'}
            codeSnippet={s.codeSnippet}
            codeLanguage={s.codeLanguage}
            vars={ctx.resolvedVars}
            interactiveWidgets={!ctx.previewMode}
            resetSignal={ctx.resetSignal}
            activeLens={ctx.activeLens}
          />
        </div>

        {s.formulaText && (
          <FormulaTextBox formulaText={s.formulaText} vars={ctx.resolvedVars} variant="rule" />
        )}
      </div>

      <BlueprintDiagramCard blueprint={s.blueprint} geometry={s.geometry} />
      {s.illustration && (
        <TaskIllustrationCard illustration={s.illustration} vars={ctx.resolvedVars} />
      )}

      {s.stepByStepBreakdown && s.stepByStepBreakdown.length > 0 && (
        <div className="space-y-2">
          <span className="text-[11px] font-extrabold text-[var(--color-muted)] uppercase tracking-wide">
            Покроковий алгоритм дій:
          </span>
          <ul className="grid grid-cols-1 gap-2">
            {s.stepByStepBreakdown.map((item: string, idx: number) => (
              <li
                key={idx}
                className="reading-focus-item p-2.5 sm:p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-start gap-3 shadow-xs"
              >
                <span className="flex items-center justify-center w-6 h-6 bg-[var(--accent)] text-[var(--accent-text)] text-[11px] font-extrabold rounded-[var(--radius-sm)] shrink-0 shadow-sm">
                  {idx + 1}
                </span>
                <div className="text-[13px] font-semibold leading-normal text-[var(--color-text)] flex-1 min-w-0">
                  <RichBlockText text={item} vars={ctx.resolvedVars} activeLens={ctx.activeLens} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!ctx.previewMode &&
        !ctx.hideInlineNextCta &&
        (!ctx.isStacked || ctx.isCurrent) &&
        !(ctx.bookPageMode && ctx.effectiveDensity === 'document' && !ctx.isLast) && (
          <Button
            variant="accent"
            onClick={() => {
              ctx.onAddTraitPoints('curiosity', 5);
              ctx.onStepAdvance();
            }}
            className="w-full text-xs font-extrabold py-2.5 shadow-sm"
          >
            {ctx.isLast ? 'Завершити розбір 🎯' : 'Зрозуміло! Перейти далі →'}
          </Button>
        )}
    </div>
  );
};
