import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { EnginePaletteMode } from '../../../core/contracts/engine.contract';

interface PaletteToggleButtonProps {
  paletteMode: EnginePaletteMode;
  isExternalGame: boolean;
  onToggle: () => void;
}

export const PaletteToggleButton: React.FC<PaletteToggleButtonProps> = ({
  paletteMode,
  isExternalGame,
  onToggle,
}) => {
  const isFocused = paletteMode === 'native_game';
  const label = isExternalGame
    ? isFocused
      ? '🎮 Палітра гри'
      : '🎨 Палітра комбайна'
    : isFocused
    ? '🎯 Фокус-підсвітка'
    : '🎨 Системна тема';

  const title = isExternalGame
    ? 'Перемкнути кольорову гаму гри між палітрою комбайна та власною палітрою гри'
    : 'Перемкнути оформлення блока між системною темою та м’якою фокус-підсвіткою';

  return (
    <Button
      type="button"
      size="sm"
      variant={isFocused ? 'accent' : 'outline'}
      aria-pressed={isFocused}
      onClick={onToggle}
      title={title}
    >
      {label}
    </Button>
  );
};
