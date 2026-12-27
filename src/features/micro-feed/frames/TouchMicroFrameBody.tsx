import React, { useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { FractionSvg } from '../../../components/widgets/stem/FractionsAndAlgebraWidgets';
import {
  MicroFeedCheckAttemptDetails,
  MicroFrame,
  MicroRecordedAction,
  MicroTouchInteraction,
} from '../../../core/contracts/microFeed.contract';
import { systemSpeechService } from '../../../core/audio/systemSpeechService';

interface TouchMicroFrameBodyProps {
  frame: MicroFrame;
  touch: MicroTouchInteraction;
  onInteract: () => void;
  onCheckResult: (
    frame: MicroFrame,
    passed: boolean,
    firstTry: boolean,
    details?: MicroFeedCheckAttemptDetails
  ) => void;
  onRecordAction?: (
    frame: MicroFrame,
    action: Omit<MicroRecordedAction, 'offsetMs'>
  ) => void;
}

const UK_VOWELS = new Set('аеєиіїоуюяАЕЄИІЇОУЮЯ'.split(''));

function formatWordWithStress(word: string, index: number | null): string {
  if (index === null || index < 0 || index >= word.length) return word;
  return `${word.slice(0, index + 1)}\u0301${word.slice(index + 1)}`;
}

export const TouchMicroFrameBody: React.FC<TouchMicroFrameBodyProps> = ({
  frame,
  touch,
  onInteract,
  onCheckResult,
  onRecordAction,
}) => {
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [checkedResult, setCheckedResult] = useState<{ passed: boolean; msg?: string } | null>(null);

  // 1. Stress state
  const [selectedStressIdx, setSelectedStressIdx] = useState<number | null>(null);

  // 2. Punctuation state
  const [gapMarks, setGapMarks] = useState<Record<number, string>>({});
  const [activePunctMark, setActivePunctMark] = useState<string>(
    touch.punctuationData?.availableMarks?.[0] || ','
  );

  // 3. Token marking state
  const [activeToolId, setActiveToolId] = useState<string>(
    touch.tokenMarkingData?.tools?.[0]?.id || 'subj'
  );
  const [tokenMarks, setTokenMarks] = useState<Record<number, string>>({});

  // 4. Ortho slot toggle state (slotIndex -> chosen option string)
  const [orthoChoices, setOrthoChoices] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    touch.orthoData?.segments.forEach((seg, idx) => {
      if (seg.options && seg.options.length > 0) {
        init[idx] = seg.options[0];
      }
    });
    return init;
  });

  // 5. Fraction touch state
  const [fractionNum, setFractionNum] = useState<number>(
    touch.fractionData?.initialNum ?? 0
  );

  // 6. Axis drag/tap state
  const [axisVal, setAxisVal] = useState<number>(touch.axisData?.start ?? 0);
  const axisSvgRef = useRef<SVGSVGElement | null>(null);
  const draggingAxisRef = useRef(false);

  // 7. Pair canvas state (leftIdx -> rightRowIdx)
  const [activeLeftPairIdx, setActiveLeftPairIdx] = useState<number | null>(null);
  const [pairMatches, setPairMatches] = useState<Record<number, number>>({});

  const rightOrderIndices = React.useMemo(() => {
    const len = touch.pairData?.pairs.length || 0;
    if (len <= 1) return Array.from({ length: len }, (_, i) => i);
    const arr = Array.from({ length: len }, (_, i) => i);
    // Deterministic shift so pairs don't start horizontally aligned
    return [...arr.slice(1), arr[0]];
  }, [touch.pairData?.pairs.length]);

  const submitEvaluation = (
    passed: boolean,
    customMsg?: string,
    details?: MicroFeedCheckAttemptDetails
  ) => {
    const nextAttempts = attemptsCount + 1;
    setAttemptsCount(nextAttempts);
    setCheckedResult({ passed, msg: customMsg });
    onCheckResult(frame, passed, nextAttempts === 1, details);
    onRecordAction?.(frame, {
      actionType: 'touch_step',
      label: passed ? 'Вдале сенсорне виконання' : 'Спроба сенсорної вправи',
      value: details?.submittedRaw,
      passed,
    });
  };

  const speakWord = (text: string) => {
    if (!systemSpeechService.isSupported()) return;
    void systemSpeechService.speak(text, {
      sourceId: `touch_word_${frame.id}`,
      lang: 'uk-UA',
      rate: 0.92,
    });
  };

  return (
    <div
      className="space-y-2.5 min-w-0 max-w-full"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="text-[15px] sm:text-base font-bold leading-snug text-[var(--text)]">
        <RichBlockText text={touch.prompt} interactiveWidgets={true} />
      </div>

      {/* Mode 1: Наголос (tap vowel inside the word) */}
      {touch.mode === 'stress_tap' && touch.stressWord && (
        <div className="space-y-2.5">
          <div className="surface-subtle rounded-[var(--radius-md)] p-3 flex flex-wrap items-center justify-center gap-1 select-none">
            {Array.from(touch.stressWord.word).map((ch, idx) => {
              const isVowel = UK_VOWELS.has(ch);
              const isPicked = selectedStressIdx === idx;
              const isCorrectVowel = idx === touch.stressWord?.stressCharIndex;
              if (!isVowel) {
                return (
                  <span
                    key={idx}
                    className="text-xl sm:text-2xl font-extrabold text-[var(--text)] px-0.5 select-none"
                  >
                    {ch}
                  </span>
                );
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onInteract();
                    setSelectedStressIdx(idx);
                    submitEvaluation(isCorrectVowel);
                  }}
                  aria-label={`Поставити наголос на літеру ${ch} (позиція ${idx + 1})`}
                  aria-pressed={isPicked}
                  className={`min-w-[38px] sm:min-w-[44px] min-h-[44px] px-2 rounded-[var(--radius-sm)] border-2 text-xl sm:text-2xl font-extrabold transition-colors cursor-pointer ${
                    isPicked
                      ? checkedResult?.passed
                        ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                        : 'bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]'
                      : 'bg-[var(--surface)] border-[var(--hl-border)] text-[var(--primary-dark)] hover:border-[var(--accent)]'
                  }`}
                >
                  {isPicked ? `${ch}\u0301` : ch}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>👆 Торкнись наголошеної голосної літери</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                speakWord(
                  formatWordWithStress(
                    touch.stressWord!.word,
                    checkedResult?.passed ? touch.stressWord!.stressCharIndex : null
                  )
                )
              }
            >
              <Volume2 className="w-3.5 h-3.5 mr-1" />
              Вимовити
            </Button>
          </div>
        </div>
      )}

      {/* Mode 2: Пунктуація (tap gap between words) */}
      {touch.mode === 'punctuation_tap' && touch.punctuationData && (
        <div className="space-y-2.5">
          {touch.punctuationData.availableMarks.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--text-muted)]">Знак:</span>
              {touch.punctuationData.availableMarks.map((mark) => (
                <Button
                  key={mark}
                  type="button"
                  size="sm"
                  variant={activePunctMark === mark ? 'primary' : 'outline'}
                  onClick={() => setActivePunctMark(mark)}
                  className="min-w-[40px] min-h-[36px] font-extrabold"
                >
                  {mark}
                </Button>
              ))}
            </div>
          )}

          <div className="surface-subtle rounded-[var(--radius-md)] p-3 flex flex-wrap items-center gap-y-2 gap-x-1 leading-relaxed text-[16px] sm:text-lg font-bold text-[var(--text)]">
            {touch.punctuationData.tokens.map((tok, idx) => {
              const isLast = idx === touch.punctuationData!.tokens.length - 1;
              const currentMark = gapMarks[idx] || '';
              return (
                <React.Fragment key={idx}>
                  <span className="px-0.5">{tok}</span>
                  {!isLast && (
                    <button
                      type="button"
                      onClick={() => {
                        onInteract();
                        setCheckedResult(null);
                        setGapMarks((prev) => {
                          const next = { ...prev };
                          if (next[idx] === activePunctMark) {
                            delete next[idx];
                          } else {
                            next[idx] = activePunctMark;
                          }
                          return next;
                        });
                      }}
                      aria-label={`Місце для знака після «${tok}»`}
                      className={`min-w-[34px] min-h-[38px] px-1.5 rounded-[var(--radius-sm)] border text-base font-extrabold cursor-pointer transition-colors ${
                        currentMark
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface)] border-dashed border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {currentMark || '·'}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                onInteract();
                const expected = touch.punctuationData!.gapAnswers;
                const allKeys = new Set([
                  ...Object.keys(expected),
                  ...Object.keys(gapMarks),
                ]);
                let ok = true;
                allKeys.forEach((k) => {
                  const numK = Number(k);
                  if ((gapMarks[numK] || '') !== (expected[numK] || '')) {
                    ok = false;
                  }
                });
                submitEvaluation(ok);
              }}
            >
              ✓ Перевірити розділові знаки
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                setGapMarks({});
                setCheckedResult(null);
              }}
            >
              Очистити
            </Button>
          </div>
        </div>
      )}

      {/* Mode 3: Розбір речень / морфем (tap words or morphemes) */}
      {touch.mode === 'token_mark_tap' && touch.tokenMarkingData && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {touch.tokenMarkingData.tools.map((tool) => (
              <Button
                key={tool.id}
                type="button"
                size="sm"
                variant={activeToolId === tool.id ? 'primary' : 'outline'}
                onClick={() => {
                  onInteract();
                  setActiveToolId(tool.id);
                }}
                className="min-h-[38px]"
              >
                <span className="font-mono mr-1">{tool.preview}</span>
                <span>{tool.label}</span>
              </Button>
            ))}
          </div>

          <div className="surface-subtle rounded-[var(--radius-md)] p-3 flex flex-wrap items-center gap-y-2 gap-x-1.5">
            {touch.tokenMarkingData.tokens.map((tok, idx) => {
              const assignedRole = tokenMarks[idx];
              const assignedTool = touch.tokenMarkingData!.tools.find(
                (t) => t.id === assignedRole
              );
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onInteract();
                    setCheckedResult(null);
                    setTokenMarks((prev) => {
                      const next = { ...prev };
                      if (next[idx] === activeToolId) {
                        delete next[idx];
                      } else {
                        next[idx] = activeToolId;
                      }
                      return next;
                    });
                  }}
                  aria-pressed={Boolean(assignedRole)}
                  className={`min-h-[42px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-[15px] sm:text-base font-bold cursor-pointer transition-colors ${
                    assignedRole
                      ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                  } ${tok.joinWithNext ? 'mr-0' : ''}`}
                >
                  <span>{tok.text}</span>
                  {assignedTool && (
                    <span className="ml-1.5 text-[11px] font-mono font-extrabold text-[var(--accent)]">
                      [{assignedTool.preview}]
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                onInteract();
                const tokens = touch.tokenMarkingData!.tokens;
                const ok = tokens.every((tok, idx) => {
                  const chosen = tokenMarks[idx] || null;
                  const target = tok.targetRole || null;
                  if (target === null) {
                    return chosen === null;
                  }
                  const hasTargetTool = touch.tokenMarkingData!.tools.some(
                    (tl) => tl.id === target
                  );
                  return hasTargetTool ? chosen === target : chosen === null;
                });
                submitEvaluation(ok);
              }}
            >
              ✓ Перевірити розбір
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                setTokenMarks({});
                setCheckedResult(null);
              }}
            >
              Скинути
            </Button>
          </div>
        </div>
      )}

      {/* Mode 4: Правопис у дотику (tap slot inside word to cycle letter/apostrophe) */}
      {touch.mode === 'ortho_toggle_tap' && touch.orthoData && (
        <div className="space-y-2.5">
          <div className="surface-subtle rounded-[var(--radius-md)] p-3 flex flex-wrap items-center justify-center gap-1 text-xl sm:text-2xl font-extrabold text-[var(--text)] select-none">
            {touch.orthoData.segments.map((seg, idx) => {
              if (!seg.options || seg.options.length === 0) {
                return <span key={idx}>{seg.text}</span>;
              }
              const current = orthoChoices[idx] ?? seg.options[0];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onInteract();
                    setCheckedResult(null);
                    const curPos = seg.options!.indexOf(current);
                    const nextOpt = seg.options![(curPos + 1) % seg.options!.length];
                    setOrthoChoices((prev) => ({ ...prev, [idx]: nextOpt }));
                  }}
                  aria-label={`Перемкнути орфограму (${seg.options.join(' або ')})`}
                  className="min-w-[44px] min-h-[44px] px-2.5 rounded-[var(--radius-sm)] border-2 border-dashed border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--hl-text)] cursor-pointer hover:bg-[var(--surface)]"
                >
                  {current}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              👆 Торкнись виділеного віконця, щоб змінити букву/знак
            </span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                onInteract();
                const ok = touch.orthoData!.segments.every((seg, idx) => {
                  if (!seg.options || !seg.correctOption) return true;
                  return orthoChoices[idx] === seg.correctOption;
                });
                submitEvaluation(ok);
              }}
            >
              ✓ Перевірити слово
            </Button>
          </div>
        </div>
      )}

      {/* Mode 5: Сенсорний дріб SVG */}
      {touch.mode === 'svg_fraction_tap' && touch.fractionData && (
        <div className="space-y-2">
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 flex flex-col items-center">
            <FractionSvg
              num={fractionNum}
              den={touch.fractionData.den}
              mode={touch.fractionData.shape}
              interactive={true}
              onChangeNum={(next) => {
                onInteract();
                setCheckedResult(null);
                setFractionNum(next);
                onRecordAction?.(frame, {
                  actionType: 'touch_step',
                  paramKey: 'shaded',
                  label: `Зафарбовано: ${next}/${touch.fractionData!.den}`,
                  value: next,
                  paramSnapshot: { shaded: next },
                });
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              👆 Торкайся частин на схемі (зараз {fractionNum}/{touch.fractionData.den})
            </span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                onInteract();
                submitEvaluation(fractionNum === touch.fractionData!.targetNum, undefined, {
                  submittedRaw: `${fractionNum}/${touch.fractionData!.den}`,
                  expectedAnswer: `${touch.fractionData!.targetNum}/${touch.fractionData!.den}`,
                });
              }}
            >
              ✓ Перевірити дріб
            </Button>
          </div>
        </div>
      )}

      {/* Mode 6: Сенсорна числова вісь SVG (drag або tap прямо на осі) */}
      {touch.mode === 'svg_axis_drag' && touch.axisData && (
        <div className="space-y-2.5">
          {(() => {
            const { min, max, step = 1 } = touch.axisData!;
            const span = Math.max(1, max - min);
            const toX = (val: number) => 24 + ((val - min) / span) * 272;
            const snapFromClientX = (clientX: number) => {
              const svg = axisSvgRef.current;
              if (!svg) return;
              const rect = svg.getBoundingClientRect();
              if (rect.width <= 0) return;
              const svgX = ((clientX - rect.left) / rect.width) * 320;
              const ratio = Math.max(0, Math.min(1, (svgX - 24) / 272));
              const rawVal = min + ratio * span;
              const snapped = Math.round((rawVal - min) / step) * step + min;
              const clamped = Math.max(min, Math.min(max, Number(snapped.toFixed(2))));
              onInteract();
              setCheckedResult(null);
              setAxisVal(clamped);
              onRecordAction?.(frame, {
                actionType: 'touch_step',
                paramKey: 'axisValue',
                label: `Мітка на осі: ${clamped}`,
                value: clamped,
                paramSnapshot: { axisValue: clamped },
              });
            };
            const ticks = Math.min(12, Math.max(2, Math.round(span / step)));
            const handleX = toX(axisVal);

            return (
              <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1">
                <svg
                  ref={axisSvgRef}
                  viewBox="0 0 320 96"
                  className="w-full max-w-[440px] mx-auto block h-auto touch-none select-none cursor-pointer"
                  role="slider"
                  aria-label="Сенсорна числова вісь"
                  aria-valuemin={min}
                  aria-valuemax={max}
                  aria-valuenow={axisVal}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    draggingAxisRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    snapFromClientX(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (!draggingAxisRef.current) return;
                    snapFromClientX(e.clientX);
                  }}
                  onPointerUp={(e) => {
                    draggingAxisRef.current = false;
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                  }}
                >
                  <line x1="16" y1="54" x2="306" y2="54" stroke="var(--text)" strokeWidth="2.5" />
                  <polygon points="306,54 298,49 298,59" fill="var(--text)" />
                  {Array.from({ length: ticks + 1 }).map((_, idx) => {
                    const v = min + (idx * span) / ticks;
                    const x = toX(v);
                    return (
                      <g key={idx}>
                        <line x1={x} y1="48" x2={x} y2="60" stroke="var(--text-muted)" strokeWidth="1.6" />
                        <text x={x} y="78" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-muted)">
                          {Number(v.toFixed(1))}
                        </text>
                      </g>
                    );
                  })}
                  {/* Draggable marker with big invisible touch ring */}
                  <circle cx={handleX} cy="54" r="22" fill="transparent" />
                  <circle
                    cx={handleX}
                    cy="54"
                    r="10"
                    fill="var(--accent)"
                    stroke="var(--surface)"
                    strokeWidth="2.5"
                  />
                  <rect
                    x={Math.max(8, Math.min(280, handleX - 18))}
                    y="12"
                    width="36"
                    height="22"
                    rx="6"
                    fill="var(--hl-bg)"
                    stroke="var(--accent)"
                    strokeWidth="1.5"
                  />
                  <text
                    x={Math.max(26, Math.min(298, handleX))}
                    y="27"
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="900"
                    fill="var(--hl-text)"
                  >
                    {axisVal}
                  </text>
                </svg>
              </div>
            );
          })()}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              👆 Торкнись або перетягни мітку на осі (обрано: {axisVal})
            </span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[42px]"
              onClick={() => {
                onInteract();
                submitEvaluation(axisVal === touch.axisData!.target, undefined, {
                  submittedRaw: axisVal,
                  expectedAnswer: touch.axisData!.target,
                });
              }}
            >
              ✓ Перевірити точку
            </Button>
          </div>
        </div>
      )}

      {/* Mode 7: Pair Canvas (SVG connecting lines between left & right columns) */}
      {touch.mode === 'pair_canvas' && touch.pairData && (
        <div className="space-y-2.5">
          <div className="surface-subtle rounded-[var(--radius-md)] p-2.5">
            <div className="grid grid-cols-[1fr_56px_1fr] items-stretch gap-1.5 min-w-0">
              <div className="flex flex-col justify-between gap-2 min-w-0">
                {touch.pairData.pairs.map((p, lIdx) => {
                  const isPicked = activeLeftPairIdx === lIdx;
                  const isMatched = pairMatches[lIdx] !== undefined;
                  return (
                    <Button
                      key={p.id}
                      type="button"
                      size="sm"
                      variant={isPicked ? 'primary' : isMatched ? 'accent' : 'outline'}
                      onClick={() => {
                        onInteract();
                        setCheckedResult(null);
                        setActiveLeftPairIdx(lIdx);
                      }}
                      className="min-h-[42px] h-auto py-1.5 justify-start text-left text-xs sm:text-sm font-bold px-2.5"
                    >
                      <span className="whitespace-normal break-words leading-snug text-left">{p.left}</span>
                    </Button>
                  );
                })}
              </div>

              <svg
                viewBox={`0 0 56 ${Math.max(120, touch.pairData.pairs.length * 50)}`}
                className="w-full h-full select-none"
                aria-hidden="true"
              >
                {Object.entries(pairMatches).map(([lKey, rRow]) => {
                  const lIdx = Number(lKey);
                  const total = touch.pairData!.pairs.length;
                  const svgH = Math.max(120, total * 50);
                  const yStep = svgH / total;
                  const y1 = yStep * lIdx + yStep / 2;
                  const y2 = yStep * rRow + yStep / 2;
                  return (
                    <path
                      key={lKey}
                      d={`M 2 ${y1} C 24 ${y1}, 32 ${y2}, 54 ${y2}`}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              <div className="flex flex-col justify-between gap-2 min-w-0">
                {rightOrderIndices.map((origIdx, rRow) => {
                  const p = touch.pairData!.pairs[origIdx];
                  const isLinked = Object.values(pairMatches).includes(rRow);
                  return (
                    <Button
                      key={p.id}
                      type="button"
                      size="sm"
                      variant={isLinked ? 'accent' : 'outline'}
                      onClick={() => {
                        onInteract();
                        if (activeLeftPairIdx === null) return;
                        setPairMatches((prev) => {
                          const next = { ...prev, [activeLeftPairIdx]: rRow };
                          onRecordAction?.(frame, {
                            actionType: 'touch_step',
                            label: `${touch.pairData!.pairs[activeLeftPairIdx].left} → ${p.right}`,
                          });
                          return next;
                        });
                        setActiveLeftPairIdx(null);
                        setCheckedResult(null);
                      }}
                      className="min-h-[42px] h-auto py-1.5 justify-start text-left text-xs sm:text-sm font-semibold px-2.5"
                    >
                      <span className="whitespace-normal break-words leading-snug text-left">{p.right}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPairMatches({});
                setActiveLeftPairIdx(null);
                setCheckedResult(null);
              }}
              className="min-h-[40px]"
            >
              Скинути пари
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={Object.keys(pairMatches).length < touch.pairData.pairs.length}
              onClick={() => {
                onInteract();
                const allOk = touch.pairData!.pairs.every((_, lIdx) => {
                  const rRow = pairMatches[lIdx];
                  return rRow !== undefined && rightOrderIndices[rRow] === lIdx;
                });
                submitEvaluation(allOk, undefined, {
                  submittedRaw: Object.keys(pairMatches).length,
                  expectedAnswer: touch.pairData!.pairs.length,
                });
              }}
              className="min-h-[42px]"
            >
              ✓ Перевірити пари
            </Button>
          </div>
        </div>
      )}

      {checkedResult && (
        <div
          role="status"
          aria-live="polite"
          className={`status-panel text-[15px] leading-snug ${
            checkedResult.passed ? 'status-panel--success' : 'status-panel--warning'
          }`}
        >
          <div className="font-extrabold mb-1">
            {checkedResult.passed ? '✓ Влучно!' : '◐ Спробуй ще раз:'}
          </div>
          <RichBlockText text={checkedResult.msg || touch.explanation} interactiveWidgets={true} />
        </div>
      )}
    </div>
  );
};
