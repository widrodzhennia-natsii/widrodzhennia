import React, { useMemo } from 'react';
import type {
  AnswerFieldSpec,
  AnswerMode,
  AnswerOrderMode,
  ExpressionCheckSpec,
  UnitPolicy,
} from '../../../core/contracts/campaign.contract';
import {
  AnswerEvaluationResult,
  evaluateAnswerWithFormat,
  evaluateMultiFieldAnswers,
} from '../../../core/math/answerFormatEvaluator';
import { Button } from '../../../components/ui/Button';
import { MathExpressionInput } from '../../../components/learning/MathExpressionInput';
import { mapFieldKindToKeypadProfile } from '../../../components/learning/keypadProfiles';

interface StructuredAnswerInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  expected?: string | number;
  answerFields?: AnswerFieldSpec[];
  answerMode?: AnswerMode;
  answerFormatHint?: string;
  inputPlaceholder?: string;
  unit?: string;
  answerUnit?: string | string[];
  unitPolicy?: UnitPolicy;
  answerOrder?: AnswerOrderMode;
  answerTolerance?: number;
  expressionCheck?: ExpressionCheckSpec;
  submitLabel?: string;
  disabled?: boolean;
  onEvaluated: (result: AnswerEvaluationResult, rawSummary: string) => void;
}

function parseFieldMap(raw: string): Record<string, string> {
  if (!raw || !raw.trim().startsWith('{')) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' || typeof v === 'number') {
        out[k] = String(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function buildDefaultPlaceholder(
  answerMode?: AnswerMode,
  unitPolicy?: UnitPolicy,
  unitLabel?: string
): string {
  if (answerMode === 'equation') {
    return 'Складіть рівняння (напр., 2x + 5 = 17)...';
  }
  if (answerMode === 'expression') {
    return 'Запишіть формулу чи вираз (напр., 2 * (a + b))...';
  }
  if (unitPolicy === 'required_inline' && unitLabel) {
    return `Введіть відповідь разом із «${unitLabel}» (напр., 60${unitLabel})...`;
  }
  return 'Введіть відповідь або вираз (напр., 1/2, 2 3/4, 0.5)...';
}

export const StructuredAnswerInput: React.FC<StructuredAnswerInputProps> = ({
  value,
  onChange,
  expected,
  answerFields,
  answerMode,
  answerFormatHint,
  inputPlaceholder,
  unit,
  answerUnit,
  unitPolicy,
  answerOrder,
  answerTolerance,
  expressionCheck,
  submitLabel = 'Перевірити',
  disabled = false,
  onEvaluated,
}) => {
  const hasMultiFields = Array.isArray(answerFields) && answerFields.length > 0;
  const fieldValues = useMemo(
    () => (hasMultiFields ? parseFieldMap(value) : {}),
    [hasMultiFields, value]
  );

  const primaryUnit = Array.isArray(answerUnit) ? answerUnit[0] : answerUnit ?? unit;

  const handleSubmit = () => {
    if (disabled) return;
    if (hasMultiFields && answerFields) {
      const result = evaluateMultiFieldAnswers(fieldValues, answerFields, {
        unit,
        answerUnit,
        unitPolicy,
        answerOrder,
        answerTolerance,
        expressionCheck,
      });
      const summary = answerFields
        .map((f) => {
          const val = (fieldValues[f.id] || '').trim();
          return f.label ? `${f.label}: ${val}` : val;
        })
        .filter(Boolean)
        .join('; ');
      onEvaluated(result, summary);
      return;
    }

    const result = evaluateAnswerWithFormat(value, expected, {
      answerMode,
      unit,
      answerUnit,
      unitPolicy,
      answerOrder,
      answerTolerance,
      expressionCheck,
    });
    onEvaluated(result, value.trim());
  };

  if (hasMultiFields && answerFields) {
    return (
      <div className="space-y-3 w-full min-w-0">
        {answerFormatHint && (
          <div className="text-xs font-semibold text-[var(--text-muted)]">
            {answerFormatHint}
          </div>
        )}
        <div className="combined-block-grid gap-3 min-w-0 max-w-full">
          {answerFields.map((field, fIdx) => {
            const fieldMode: AnswerMode =
              field.kind === 'equation'
                ? 'equation'
                : field.kind === 'expression'
                ? 'expression'
                : 'value';
            const effectiveUnitPolicy = field.unitPolicy ?? unitPolicy ?? 'template_outside';
            const fieldUnit = field.unit ?? primaryUnit;
            const fieldPlaceholder =
              field.placeholder ||
              inputPlaceholder ||
              buildDefaultPlaceholder(fieldMode, effectiveUnitPolicy, fieldUnit);
            const fieldAria = [
              field.label || `Поле ${fIdx + 1}`,
              answerFormatHint,
              effectiveUnitPolicy === 'required_inline' && fieldUnit
                ? `Вкажіть ${fieldUnit} у відповіді`
                : fieldUnit
                ? `Одиниця: ${fieldUnit}`
                : '',
            ]
              .filter(Boolean)
              .join('. ');

            return (
              <div
                key={field.id}
                className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5 min-w-0 max-w-full"
              >
                {field.label && (
                  <label className="block text-xs font-bold text-[var(--text)]">
                    {field.label}
                  </label>
                )}
                <MathExpressionInput
                  value={fieldValues[field.id] ?? ''}
                  onChange={(nextFieldVal) => {
                    const nextMap = { ...fieldValues, [field.id]: nextFieldVal };
                    onChange(JSON.stringify(nextMap));
                  }}
                  onEnter={handleSubmit}
                  placeholder={fieldPlaceholder}
                  unit={fieldUnit}
                  unitPolicy={effectiveUnitPolicy}
                  answerMode={fieldMode}
                  keypadProfile={mapFieldKindToKeypadProfile(field.kind)}
                  expressionCheck={expressionCheck}
                  ariaLabel={fieldAria}
                  disabled={disabled}
                />
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 max-w-full">
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={disabled}
            className="text-xs font-bold px-6 min-h-[44px]"
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    );
  }

  const effectivePlaceholder =
    inputPlaceholder || buildDefaultPlaceholder(answerMode, unitPolicy, primaryUnit);

  return (
    <MathExpressionInput
      value={value}
      onChange={onChange}
      onEnter={handleSubmit}
      unit={unit}
      answerUnit={answerUnit}
      unitPolicy={unitPolicy}
      answerMode={answerMode}
      answerFormatHint={answerFormatHint}
      expressionCheck={expressionCheck}
      placeholder={effectivePlaceholder}
      disabled={disabled}
      submitSlot={
        <Button
          variant="primary"
          onClick={handleSubmit}
          disabled={disabled}
          className="text-xs font-bold px-6 shrink-0 min-h-[44px]"
        >
          {submitLabel}
        </Button>
      }
    />
  );
};
