import React, { useState, useEffect } from 'react';
import { Button } from '../ui/Button';
import { RichBlockText } from '../ui/RichBlockText';

interface FormulaPiece {
  id: string;
  label: string;
  order: number;
}

interface CatchFormulaMiniGameProps {
  steps?: string[];
  onUnlockHint: () => void;
  playSuccessSound?: () => void;
}

const DEFAULT_CALM_STEPS = [
  '1. Уважно прочитати умову та вихідні дані',
  '2. Виконати покроковий розрахунок у чернетці',
  '3. Звірити одиниці вимірювання та підсумок',
];

export const CatchFormulaMiniGame: React.FC<CatchFormulaMiniGameProps> = ({
  steps,
  onUnlockHint,
  playSuccessSound,
}) => {
  const buildPieces = (srcSteps?: string[]): FormulaPiece[] => {
    const activeSteps = srcSteps && srcSteps.length >= 2 ? srcSteps : DEFAULT_CALM_STEPS;
    return activeSteps.map((label, idx) => ({
      id: `piece_${idx + 1}`,
      label,
      order: idx + 1,
    }));
  };

  const [pieces, setPieces] = useState<FormulaPiece[]>(() => buildPieces(steps));
  const [placedPieces, setPlacedPieces] = useState<FormulaPiece[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [wrongPieceId, setWrongPieceId] = useState<string | null>(null);
  const [wrongNotice, setWrongNotice] = useState<string | null>(null);

  useEffect(() => {
    setPieces(buildPieces(steps));
    setPlacedPieces([]);
    setIsCompleted(false);
    setWrongPieceId(null);
    setWrongNotice(null);
  }, [steps]);

  const totalCount = (steps && steps.length >= 2 ? steps.length : DEFAULT_CALM_STEPS.length);

  const handleSelectPiece = (piece: FormulaPiece) => {
    if (isCompleted) return;

    const nextOrder = placedPieces.length + 1;
    if (piece.order === nextOrder) {
      setWrongPieceId(null);
      setWrongNotice(null);
      const nextPlaced = [...placedPieces, piece];
      setPlacedPieces(nextPlaced);
      setPieces((prev) => prev.filter((p) => p.id !== piece.id));

      if (nextPlaced.length === totalCount) {
        setIsCompleted(true);
        playSuccessSound?.();
        setTimeout(() => {
          onUnlockHint();
        }, 550);
      }
    } else {
      setWrongPieceId(piece.id);
      setWrongNotice(`Спершу обери крок №${nextOrder} — спробуй ще раз, ти близько!`);
      window.setTimeout(() => {
        setWrongPieceId((curr) => (curr === piece.id ? null : curr));
      }, 650);
    }
  };

  return (
    <div className="space-y-3 p-4 bg-[var(--color-guidance-bg)] border border-[var(--color-guidance-border)] rounded-[var(--radius-sm)] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--color-guidance-text)]">
        <span>🧩 Спокійне впорядкування кроків</span>
        <span>Крок {placedPieces.length} з {totalCount}</span>
      </div>

      <p className="text-xs text-[var(--hl-text)] leading-relaxed">
        Натисніть на етапи розв&apos;язання по черзі, щоб спокійно налаштуватися та відкрити підказку:
      </p>

      <div className="flex flex-wrap items-center gap-2 min-h-[44px] p-2 bg-[var(--color-surface)] rounded-[var(--radius-sm)] border border-[var(--color-border)]">
        {placedPieces.length === 0 ? (
          <span className="text-xs text-[var(--color-muted)] italic">
            Оберіть перший крок нижче...
          </span>
        ) : (
          placedPieces.map((p) => (
            <span
              key={p.id}
              className="px-2.5 py-1 status-panel--success border rounded-[var(--radius-sm)] font-bold text-xs max-w-full break-words leading-snug"
            >
              ✓ <RichBlockText inline text={p.label} />
            </span>
          ))
        )}
      </div>

      {!isCompleted && (
        <div className="flex flex-col gap-2 pt-1">
          {pieces.map((piece) => {
            const isWrong = wrongPieceId === piece.id;
            return (
              <Button
                key={piece.id}
                variant="outline"
                size="sm"
                onClick={() => handleSelectPiece(piece)}
                className={`w-full !flex-nowrap !items-start justify-start h-auto py-2 px-3 gap-2 font-semibold text-left transition-colors ${
                  isWrong ? '!border-[var(--warn-border)] !bg-[var(--warn-bg)] !text-[var(--warn-text)]' : ''
                }`}
              >
                <span className="shrink-0 mt-0.5">{isWrong ? '↺' : '✨'}</span>
                <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug text-left">
                  <RichBlockText inline text={piece.label} />
                </span>
              </Button>
            );
          })}
        </div>
      )}

      {wrongNotice && !isCompleted && (
        <div className="status-panel status-panel--warning text-xs break-words leading-snug" role="status">
          {wrongNotice}
        </div>
      )}

      {isCompleted && (
        <div className="status-panel status-panel--success text-center">
          Послідовність зібрано! Підказка відкрита.
        </div>
      )}
    </div>
  );
};
