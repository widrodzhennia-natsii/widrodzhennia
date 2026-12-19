import React, { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import {
  looksLikeLatexFormula,
  MathFormulaRenderer,
} from '../../../components/ui/richtext/MathFormulaRenderer';
import { WidgetParamChangeEvent } from '../../../components/widgets/WidgetRegistry';
import { MicroFrame, MicroRecordedAction } from '../../../core/contracts/microFeed.contract';
import { useComfortStore } from '../../../core/state/useComfortStore';
import { useMicroFeedStore } from '../../../core/state/useMicroFeedStore';
import { MicroFeedIllustration, MicroIllustrationKind } from '../MicroFeedIllustrations';
import { MicroFeedComicScene } from '../MicroFeedComicScene';
import { toVisiblePlainText } from '../../../core/pedagogy/microFeedRichText';
import { splitFormulaSegments } from '../../../core/utils/formatMathAndNewlines';

interface AnchorAndConceptFrameBodyProps {
  frame: MicroFrame;
  isActive?: boolean;
  isPaused?: boolean;
  isMuted?: boolean;
  onInteract: () => void;
  onAnchorSaved: (frame: MicroFrame) => void;
  onSelfRecallReveal?: (frame: MicroFrame, isRevealed: boolean) => void;
  onRecordAction?: (
    frame: MicroFrame,
    action: Omit<MicroRecordedAction, 'offsetMs'>
  ) => void;
  onOpenExport?: (frame: MicroFrame) => void;
}

function formatWidgetParamLabel(ev: WidgetParamChangeEvent): string {
  const s = ev.snapshot;
  if (ev.widgetType === 'perspective_guide') {
    const h = Math.round(s.horizon ?? 40);
    const v = Math.round(s.vanishing ?? 50);
    return `Перспектива: Горизонт ${h}% · F(${v}%)`;
  }
  if (ev.widgetType === 'angle') {
    return `Кут: ${Math.round(s.deg ?? ev.value)}°`;
  }
  if (ev.widgetType === 'fraction') {
    return `Дріб: ${Math.round(s.num ?? ev.value)}/${Math.round(s.den ?? 4)}`;
  }
  if (ev.widgetType === 'scale_gauge') {
    return `Шкала: ${ev.value}`;
  }
  if (ev.widgetType === 'binary_bits') {
    return `Регістр: ${Math.round(ev.value)}`;
  }
  if (ev.widgetType === 'music_rhythm') {
    return `Темп: ${Math.round(s.bpm ?? ev.value)} уд/хв`;
  }
  return `${ev.widgetLabel}: ${ev.paramLabel} ${ev.value}`;
}

function resolveSeedIllustration(frameId: string): MicroIllustrationKind | null {
  if (frameId.includes('cafe_ptah')) return 'bird_cafe';
  if (frameId.includes('math_fractions')) return 'fraction_pie';
  if (frameId.includes('physics_pressure')) return 'ski_pressure';
  if (frameId.includes('bio_chlorophyll')) return 'leaf_sun';
  return null;
}

const FormulaSegmentView: React.FC<{ expr: string }> = ({ expr }) => {
  if (
    expr.includes('$') ||
    expr.includes('{{') ||
    expr.includes('[[') ||
    expr.includes('**')
  ) {
    return <RichBlockText text={expr} />;
  }
  if (looksLikeLatexFormula(expr)) {
    return <MathFormulaRenderer latex={expr} displayMode />;
  }
  return <span className="whitespace-pre-line">{expr}</span>;
};

export const AnchorAndConceptFrameBody: React.FC<AnchorAndConceptFrameBodyProps> = ({
  frame,
  isActive = true,
  isPaused = false,
  isMuted = false,
  onInteract,
  onAnchorSaved,
  onSelfRecallReveal,
  onRecordAction,
  onOpenExport,
}) => {
  const [isRevealed, setIsRevealed] = useState(false);
  const [isFullExpanded, setIsFullExpanded] = useState(false);
  const comfortPresetActive = useComfortStore((s) => s.comfortPresetActive);
  const calmMode = useComfortStore((s) => s.calmMode);
  const calmMotion = comfortPresetActive || calmMode;
  const showLongPreparedTexts = useMicroFeedStore((s) => s.showLongPreparedTexts);
  const enableAnimatedComicCards = useMicroFeedStore((s) => s.enableAnimatedComicCards);

  useEffect(() => {
    setIsRevealed(false);
    setIsFullExpanded(false);
  }, [frame.id]);

  const seedIllust = frame.illustrationKind || resolveSeedIllustration(frame.id);
  const showComicScene = Boolean(frame.comicScene && enableAnimatedComicCards);
  const selfRecall = frame.interaction.kind === 'self_recall' ? frame.interaction : null;
  const isNoteRecall = frame.origin === 'fsrs_due';

  const norm = (s: string | undefined) => (s || '').replace(/\s+/g, ' ').trim();
  const normHook = norm(frame.associativeHook);
  const normBody = norm(frame.bodyText);
  const normReveal = norm(selfRecall?.revealText);
  const normFull = norm(frame.fullBodyText);

  const hasLongFullText = Boolean(normFull) && normFull !== normBody;
  const visFullLen = toVisiblePlainText(normFull).length;
  // Auto-show modest prepared texts (<= 420 visible chars) so rich markup doesn't falsely hide short explanations;
  // for longer essays (> 420 visible chars), respect global showLongPreparedTexts or explicit card expand toggle.
  const shouldDisplayFullText =
    hasLongFullText && (showLongPreparedTexts || isFullExpanded || visFullLen <= 420);
  const canToggleFullText = hasLongFullText && !showLongPreparedTexts && visFullLen > 420;

  const mainText = shouldDisplayFullText ? frame.fullBodyText! : frame.bodyText;
  const normMain = norm(mainText);
  const visHook = norm(toVisiblePlainText(normHook));
  const visMain = norm(toVisiblePlainText(normMain));
  const hookPrefix = visHook.replace(/[….]+$/, '').trim();
  const mainPrefix = visMain.replace(/[….]+$/, '').trim();
  const hookDuplicatesMain =
    Boolean(visHook) &&
    Boolean(visMain) &&
    (visMain === visHook ||
      (hookPrefix.length >= 20 && visMain.startsWith(hookPrefix)) ||
      (mainPrefix.length >= 20 && visHook.startsWith(mainPrefix)));

  const showPrimaryText = Boolean(normMain) && (hookDuplicatesMain || normMain !== normHook);
  const showSeparateHook = Boolean(normHook) && !hookDuplicatesMain;

  const activeWidgetMarkup = shouldDisplayFullText
    ? frame.fullInlineWidgetMarkup || frame.inlineWidgetMarkup
    : frame.inlineWidgetMarkup;

  const hasSteps = Boolean(frame.stepHighlights && frame.stepHighlights.length > 0);
  const showStepsInline = hasSteps && !isNoteRecall;

  const hasDistinctReveal =
    Boolean(selfRecall) &&
    ((Boolean(normReveal) &&
      (isNoteRecall ||
        (normReveal !== normHook && normReveal !== normBody && normReveal !== normMain))) ||
      (hasSteps && !showStepsInline));

  const formulaSegments = frame.formulaText ? splitFormulaSegments(frame.formulaText) : [];

  return (
    <div className="space-y-2.5 sm:space-y-3 min-w-0 max-w-full">
      {showComicScene && frame.comicScene && (
        <MicroFeedComicScene
          scene={frame.comicScene}
          uniqueKey={frame.id}
          isActive={isActive}
          isPaused={isPaused}
          isMuted={isMuted}
          calmMotion={calmMotion}
          onUserInteract={onInteract}
          onStepSelect={(kf) => {
            onRecordAction?.(frame, {
              actionType: 'comic_step',
              paramKey: 'paramValue',
              label: `${kf.label}: ${kf.paramValue}${kf.unit}`,
              value: kf.paramValue,
              paramSnapshot: { paramValue: kf.paramValue },
            });
          }}
          onExportClick={onOpenExport ? () => onOpenExport(frame) : undefined}
        />
      )}

      {/* 1. Logical Anchor Hook / Answer immediately beneath Headline */}
      {showSeparateHook && (
        <div className="text-[15px] sm:text-base leading-snug sm:leading-relaxed text-[var(--text)] font-semibold">
          <RichBlockText text={frame.associativeHook} interactiveWidgets={true} />
        </div>
      )}

      {/* 2. Complete Explanation Body (keeps Q -> A unbroken, expands full text seamlessly) */}
      {(showPrimaryText || canToggleFullText) && (
        <div className="space-y-1.5 min-w-0">
          {showPrimaryText && (
            <div
              className={`text-[15px] leading-snug sm:leading-relaxed ${
                shouldDisplayFullText && hasLongFullText
                  ? 'rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-[var(--text)] font-medium'
                  : hookDuplicatesMain
                  ? 'text-[var(--text)] font-medium'
                  : 'text-[var(--text)]'
              }`}
            >
              <RichBlockText text={mainText} interactiveWidgets={true} />
            </div>
          )}

          {canToggleFullText && (
            <button
              type="button"
              onClick={() => {
                onInteract();
                setIsFullExpanded((prev) => !prev);
              }}
              aria-expanded={isFullExpanded}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] hover:border-[var(--accent)] text-xs font-extrabold text-[var(--primary-dark)] cursor-pointer transition-colors"
            >
              {isFullExpanded ? '▲ Згорнути повний текст' : '📖 Показати весь текст'}
            </button>
          )}
        </div>
      )}

      {/* 3. Visual Illustration & Interactive Inline Widget AFTER Explanation */}
      {!showComicScene && seedIllust && (
        <MicroFeedIllustration
          kind={seedIllust}
          uniqueKey={frame.id}
          isActive={isActive}
          calmMotion={calmMotion}
        />
      )}

      {activeWidgetMarkup && (
        <RichBlockText
          text={activeWidgetMarkup}
          interactiveWidgets={true}
          hideWidgetSliders={false}
          onWidgetParamChange={(ev) => {
            onInteract();
            onRecordAction?.(frame, {
              actionType: 'widget_param',
              widgetType: ev.widgetType,
              paramKey: ev.paramKey,
              label: formatWidgetParamLabel(ev),
              value: ev.value,
              paramSnapshot: ev.snapshot,
            });
          }}
        />
      )}

      {/* 4. Formula Cards (split on `|` into clean theme-safe chips instead of wide scroll) */}
      {formulaSegments.length > 0 && (
        <div className="surface-subtle rounded-[var(--radius-sm)] px-3 py-2 text-center">
          {formulaSegments.length > 1 ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {formulaSegments.map((seg, idx) => (
                <div
                  key={idx}
                  className="px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-sm sm:text-base font-extrabold text-[var(--primary-dark)]"
                >
                  <FormulaSegmentView expr={seg} />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-base font-extrabold text-[var(--primary-dark)] overflow-x-auto">
              <FormulaSegmentView expr={formulaSegments[0]} />
            </div>
          )}
        </div>
      )}

      {/* 5. Step Highlights rendered visibly when part of lesson explanation */}
      {showStepsInline && frame.stepHighlights && (
        <ol className="space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]">
          {frame.stepHighlights.map((step, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-text)] text-[11px] font-extrabold shrink-0 mt-0.5">
                {i + 1}
              </span>
              <span className="flex-1 min-w-0 leading-snug">
                <RichBlockText text={step} interactiveWidgets={true} />
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* 6. Self-Recall / Anchor Pin Action */}
      {selfRecall && (
        <div className="space-y-2 pt-0.5 min-w-0 max-w-full">
          <Button
            type="button"
            variant={isRevealed ? 'accent' : 'primary'}
            aria-expanded={hasDistinctReveal ? isRevealed : undefined}
            onClick={() => {
              onInteract();
              const willReveal = !isRevealed;
              if (willReveal) {
                if (isNoteRecall) {
                  onSelfRecallReveal?.(frame, true);
                } else {
                  onAnchorSaved(frame);
                }
              } else if (isNoteRecall) {
                onSelfRecallReveal?.(frame, false);
              }
              setIsRevealed(willReveal);
            }}
            className="min-h-[42px] sm:min-h-[44px] w-full sm:w-auto text-sm font-bold"
          >
            {isRevealed
              ? isNoteRecall
                ? 'Нотатку відкрито (згорнути)'
                : '✓ Образ закріплено'
              : selfRecall.actionLabel}
          </Button>

          {isRevealed && hasDistinctReveal && (
            <div className="status-panel status-panel--success text-[15px] leading-snug">
              {Boolean(normReveal) &&
                (isNoteRecall ||
                  (normReveal !== normBody && normReveal !== normHook && normReveal !== normMain)) && (
                  <>
                    <div className="font-bold mb-1">
                      {isNoteRecall ? 'Твоя нотатка / пояснення:' : 'Опорне пояснення:'}
                    </div>
                    <RichBlockText text={selfRecall.revealText} interactiveWidgets={true} />
                  </>
                )}
              {!showStepsInline && frame.stepHighlights && frame.stepHighlights.length > 0 && (
                <ul className="list-disc pl-5 mt-1.5 space-y-1 text-sm">
                  {frame.stepHighlights.map((step, i) => (
                    <li key={i}>
                      <RichBlockText text={step} interactiveWidgets={true} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
