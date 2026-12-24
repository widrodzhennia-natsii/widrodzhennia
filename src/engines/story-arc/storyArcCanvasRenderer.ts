import {
  drawDualCodedMarker,
  DualMarkerShape,
  readThemeColors,
} from '../../utils/themeColors';
import { PLOT_STAGES, RELATION_META } from './presets';
import type {
  PlotStageId,
  RelationTypeId,
  StageMeta,
  StoryArcMode,
  StoryCharacterNode,
  StoryCharacterRelation,
} from './types';

export interface StageCoord {
  stage: StageMeta;
  x: number;
  y: number;
}

export interface CharCoord {
  char: StoryCharacterNode;
  x: number;
  y: number;
}

export function computeStageCoords(w = 520, h = 250): StageCoord[] {
  const padX = 56;
  const spanX = w - padX * 2;
  return PLOT_STAGES.map((stage, idx) => ({
    stage,
    x: padX + (idx / (PLOT_STAGES.length - 1)) * spanX,
    y: h - 48 - stage.tensionY * (h - 92),
  }));
}

export function computeCharCoords(characters: StoryCharacterNode[], w = 520, h = 250): CharCoord[] {
  const cx = w / 2;
  const cy = h / 2 + 4;
  const rx = 165;
  const ry = 76;
  return characters.map((char, idx) => {
    const angle = -Math.PI / 2 + (idx / Math.max(1, characters.length)) * Math.PI * 2;
    return {
      char,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });
}

export interface DrawStoryArcCanvasParams {
  canvas: HTMLCanvasElement;
  activeMode: StoryArcMode;
  stageCoords: StageCoord[];
  charCoords: CharCoord[];
  stageAssignments: Partial<Record<PlotStageId, string>>;
  selectedStage: PlotStageId;
  relations: StoryCharacterRelation[];
  relationChoices: Record<string, RelationTypeId>;
  selectedRelationId: string;
}

export function drawStoryArcCanvas({
  canvas,
  activeMode,
  stageCoords,
  charCoords,
  stageAssignments,
  selectedStage,
  relations,
  relationChoices,
  selectedRelationId,
}: DrawStoryArcCanvasParams): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = readThemeColors();
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, w, h);

  if (activeMode === 'plot_arc') {
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 4]);
    [0.25, 0.55, 0.9].forEach((lvl) => {
      const gy = h - 48 - lvl * (h - 92);
      ctx.beginPath();
      ctx.moveTo(28, gy);
      ctx.lineTo(w - 28, gy);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    ctx.fillStyle = palette.textMuted;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Пік напруги', 14, 24);
    ctx.fillText('Спокій / підсумок', 14, h - 44);

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    stageCoords.forEach((pt, idx) => {
      if (idx === 0) {
        ctx.moveTo(pt.x, pt.y);
      } else {
        const prev = stageCoords[idx - 1];
        const midX = (prev.x + pt.x) / 2;
        ctx.bezierCurveTo(midX, prev.y, midX, pt.y, pt.x, pt.y);
      }
    });
    ctx.stroke();

    stageCoords.forEach(({ stage, x, y }) => {
      const assignedId = stageAssignments[stage.id];
      const isAssigned = Boolean(assignedId);
      const isSelected = selectedStage === stage.id;

      if (isSelected) {
        ctx.strokeStyle = palette.primaryDark;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.stroke();
      }

      const fillCol = isAssigned ? palette.okBg : palette.surfaceAlt;
      const strokeCol = isAssigned ? palette.okBorder : isSelected ? palette.accent : palette.border;

      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      drawDualCodedMarker(
        ctx,
        stage.shape,
        x,
        y,
        5.5,
        isAssigned ? palette.okText : palette.accent,
        palette.surface,
        1.2
      );

      ctx.fillStyle = isSelected ? palette.primaryDark : palette.text;
      ctx.font = isSelected ? 'bold 11px sans-serif' : '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stage.shortLabel, x, h - 18);
      if (isAssigned) {
        ctx.fillStyle = palette.okText;
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('✓ обрано', x, y - 19);
      }
    });
    return;
  }

  relations.forEach((rel) => {
    const a = charCoords.find((c) => c.char.id === rel.fromId);
    const b = charCoords.find((c) => c.char.id === rel.toId);
    if (!a || !b) return;

    const userType = relationChoices[rel.id];
    const isSelected = selectedRelationId === rel.id;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;

    ctx.save();
    if (!userType) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isSelected ? palette.accent : palette.borderHover;
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (userType === 'conflict') {
      ctx.setLineDash([7, 4]);
      ctx.strokeStyle = palette.errBorder;
      ctx.lineWidth = isSelected ? 3.5 : 2.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (userType === 'family') {
      ctx.strokeStyle = palette.okBorder;
      ctx.lineWidth = isSelected ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = userType === 'mentor' ? palette.hlBorder : palette.accent;
      ctx.lineWidth = isSelected ? 3.5 : 2.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();

    const markerShape: DualMarkerShape = userType ? RELATION_META[userType].shape : 'circle';
    const markerColor = userType
      ? userType === 'conflict'
        ? palette.errText
        : userType === 'family'
        ? palette.okText
        : palette.accent
      : palette.textMuted;

    ctx.fillStyle = palette.surface;
    ctx.beginPath();
    ctx.arc(mx, my, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isSelected ? palette.primaryDark : palette.border;
    ctx.lineWidth = isSelected ? 2 : 1.2;
    ctx.stroke();

    drawDualCodedMarker(ctx, markerShape, mx, my, 4.8, markerColor, palette.surface, 1.1);
  });

  charCoords.forEach(({ char, x, y }) => {
    const boxW = Math.min(148, Math.max(96, char.name.length * 7.8 + 18));
    const boxH = 38;
    ctx.fillStyle = palette.surfaceAlt;
    ctx.strokeStyle = palette.primaryDark;
    ctx.lineWidth = 1.8;

    const rx = x - boxW / 2;
    const ry = y - boxH / 2;
    ctx.fillRect(rx, ry, boxW, boxH);
    ctx.strokeRect(rx, ry, boxW, boxH);

    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(char.name, x, y - 2);

    ctx.fillStyle = palette.textMuted;
    ctx.font = '10px sans-serif';
    ctx.fillText(char.role.slice(0, 22), x, y + 12);
  });
}
