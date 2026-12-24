import { MicroComicEmote, MicroExportResolutionScale } from '../../../core/contracts/microFeed.contract';
import { ExportAspectRatio } from '../../../core/export/microCardCanvasRenderer';

export type ExportScopeMode = 'single' | 'combined' | 'separate' | 'custom_text';

export const ASPECT_OPTIONS: Array<{ id: ExportAspectRatio; label: string }> = [
  { id: '9:16', label: '9:16 (Сторіз / Reels)' },
  { id: '1:1', label: '1:1 (Квадрат)' },
  { id: '16:9', label: '16:9 (Широкий)' },
];

export const RESOLUTION_OPTIONS: Array<{ id: MicroExportResolutionScale; label: string }> = [
  { id: 'compact', label: 'Компактний (540p)' },
  { id: 'standard', label: 'Збалансований (720p)' },
  { id: 'hd', label: 'Високий (1080p Full HD)' },
];

export const SPEED_PRESETS: Array<{ ms: number; label: string }> = [
  { ms: 70, label: 'Повільно (70 мс)' },
  { ms: 50, label: 'Звичайно (50 мс)' },
  { ms: 35, label: 'Швидко (35 мс)' },
  { ms: 25, label: 'Експрес (25 мс)' },
];

export const AVATAR_PRESETS = ['🦉', '🤖', '📚', '📐', '🧪', '🧭'];

export const EMOTE_OPTIONS: Array<{ id: MicroComicEmote; label: string }> = [
  { id: 'idea', label: '💡 Ідея' },
  { id: 'joy', label: '✨ Радість' },
  { id: 'question', label: '❓ Питання' },
  { id: 'sweat', label: '💧 Зосереджено' },
];

export const DEFAULT_CUSTOM_TEXT =
  'Привіт! Це твій власний текстовий діалог для відео.\n\nКожен абзац (через порожній рядок) автоматично стає окремою реплікою з мурмотінням персонажа.';
