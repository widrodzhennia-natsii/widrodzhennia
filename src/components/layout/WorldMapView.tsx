import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useSessionStore } from '../../core/state/useSessionStore';
import { WorldMapNode } from '../../curriculum/types';
import { ChapterMasteryRecommendation } from '../../core/pedagogy/chapterMasterySummary';
import { resolveChapterVerificationMarker } from '../../core/curriculum/attributionHelper';

interface WorldMapViewProps {
  selectedGradeId?: string;
  selectedSubjectId?: string;
  currentChapterIndex: number;
  startedQuestIds: string[];
  completedQuestIds: string[];
  chapterRecommendations?: Record<string, ChapterMasteryRecommendation>;
  onBackToBookshelf: () => void;
  onSelectChapter: (index: number) => void;
  onOpenYamlImporter: () => void;
}

interface PositionedMapNode {
  raw: WorldMapNode;
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  isRowStart: boolean;
  isRowEnd: boolean;
}

const NODE_RADIUS = 20;

const TOPIC_ICON_PATTERNS: Array<{ re: RegExp; icon: string }> = [
  { re: /кут|транспортир|геометр|площ|периметр|трикут|квадрат|многогран|тіл|коло|відрізок/i, icon: '📐' },
  { re: /дріб|дроби|відсотк|частк|ділен/i, icon: '🍰' },
  { re: /координат|графік|діаграм|статистик|таблиц|дані/i, icon: '📊' },
  { re: /рівнян|формул|алгебр|матриц|визначник|змінн/i, icon: '🧮' },
  { re: /десятк|шкал|вимірюв|час|годин|календар|грош|маса|довжин/i, icon: '📏' },
  { re: /числ|множ|додаван|відніман|операц|обчислен|натуральн/i, icon: '🔢' },
  { re: /істор|козац|джерел|епох|карт|хронолог/i, icon: '📜' },
  { re: /фізик|сил|електрик|оптик|світл|рух|енерг|густин/i, icon: '⚡' },
  { re: /біолог|екосистем|рослин|тварин|вод|природ|місяц|земл/i, icon: '🌱' },
  { re: /мов|синтакс|морфем|фонет|слово|правопис|текст/i, icon: '✒️' },
  { re: /інформат|алгоритм|код|логік|цикл|кібер|даних/i, icon: '💻' },
  { re: /мистецт|колір|ритм|музик|орнамент|симетр/i, icon: '🎨' },
];

const FALLBACK_TOPIC_ICONS = ['📘', '🧭', '🧩', '💡', '🎯', '🔍'];

function pickTopicIcon(title: string, idx: number): string {
  for (const entry of TOPIC_ICON_PATTERNS) {
    if (entry.re.test(title)) return entry.icon;
  }
  return FALLBACK_TOPIC_ICONS[idx % FALLBACK_TOPIC_ICONS.length];
}

/**
 * Builds clean non-overlapping connectors between serpentine row nodes:
 * - Same-row links run strictly between circle centers (never behind labels).
 * - Row-to-row turns route gently around the outer margin so vertical lines never hide behind text banners.
 */
function buildSerpentineConnectorPath(
  from: PositionedMapNode,
  to: PositionedMapNode,
  outerLeftX: number,
  outerRightX: number
): string {
  if (from.row === to.row) {
    const dir = to.x >= from.x ? 1 : -1;
    const x1 = from.x + dir * (NODE_RADIUS + 2);
    const x2 = to.x - dir * (NODE_RADIUS + 2);
    return `M ${x1} ${from.y} L ${x2} ${to.y}`;
  }

  // Orthogonal/rounded outer U-turn for adjacent serpentine rows
  const isTurnOnRight = from.row % 2 === 0;
  const sideMarginX = isTurnOnRight ? outerRightX : outerLeftX;
  const dir = isTurnOnRight ? 1 : -1;
  const startX = from.x + dir * (NODE_RADIUS + 2);
  const endX = to.x + dir * (NODE_RADIUS + 2);
  const r = 18;
  const verticalSpan = Math.max(0, to.y - from.y);
  const cornerR = Math.min(r, Math.floor(verticalSpan / 2));

  // If nodes sit on different columns unexpectedly, fall back to a clean smooth curve below label area
  if (Math.abs(to.row - from.row) > 1 || Math.abs(from.x - to.x) > 40) {
    const midY = from.y + Math.round((to.y - from.y) * 0.56);
    return `M ${from.x} ${from.y + NODE_RADIUS + 2} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y - NODE_RADIUS - 2}`;
  }

  return [
    `M ${startX} ${from.y}`,
    `L ${sideMarginX - dir * cornerR} ${from.y}`,
    `Q ${sideMarginX} ${from.y}, ${sideMarginX} ${from.y + cornerR}`,
    `L ${sideMarginX} ${to.y - cornerR}`,
    `Q ${sideMarginX} ${to.y}, ${sideMarginX - dir * cornerR} ${to.y}`,
    `L ${endX} ${to.y}`,
  ].join(' ');
}

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  selectedGradeId,
  selectedSubjectId,
  currentChapterIndex,
  startedQuestIds,
  completedQuestIds,
  chapterRecommendations,
  onSelectChapter,
  onOpenYamlImporter,
}) => {
  const { selectedSubjectId: storeSubjectId, isMapExpanded, setMapExpanded } = useSessionStore(
    useShallow((s) => ({
      selectedSubjectId: s.selectedSubjectId,
      isMapExpanded: s.isMapExpanded,
      setMapExpanded: s.setMapExpanded,
    }))
  );
  const activeSubjectId = selectedSubjectId || storeSubjectId;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(360);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateDims = () => {
      const w = el.clientWidth;
      if (w > 0) setViewportWidth(w);
    };

    updateDims();
    const rafId = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(updateDims) : 0;

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateDims());
      ro.observe(el);
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }

    window.addEventListener('resize', updateDims);
    return () => window.removeEventListener('resize', updateDims);
  }, []);

  const subject = ContentLoaderService.getSubjectById(activeSubjectId, selectedGradeId);
  const chapters = ContentLoaderService.getChaptersForSubject(activeSubjectId, selectedGradeId);
  const mapData = ContentLoaderService.getWorldMapSchemaForSubject(activeSubjectId, selectedGradeId);

  const layout = useMemo(() => {
    const rawNodes = mapData.nodes;
    const n = rawNodes.length;
    if (n === 0) {
      return {
        nodes: [] as PositionedMapNode[],
        canvasWidth: viewportWidth,
        canvasHeight: 240,
        labelWidth: 160,
        outerLeftX: 20,
        outerRightX: viewportWidth - 20,
        cols: 1,
      };
    }

    // Responsive column count with guaranteed horizontal room so labels never collide
    const cols =
      viewportWidth < 430
        ? 1
        : viewportWidth < 700
        ? 2
        : viewportWidth < 1040
        ? 3
        : n >= 8
        ? 4
        : Math.min(3, n);

    const turnMargin = cols === 1 ? 24 : viewportWidth < 520 ? 30 : 42;
    const sidePad = cols === 1 ? 24 : turnMargin + 16;
    const usableW = Math.max(200, viewportWidth - sidePad * 2);
    const cellW = usableW / cols;
    const labelWidth = Math.max(
      116,
      Math.min(isMapExpanded ? 230 : 200, Math.floor(cols === 1 ? viewportWidth - 64 : cellW - 22))
    );

    const topPad = 48;
    const bottomPad = 42;
    // Always preserve enough vertical room for full readable titles (compact uses tighter spacing + scroll)
    const rowStepY =
      cols === 1
        ? isMapExpanded
          ? 122
          : 102
        : isMapExpanded
        ? 156
        : 126;

    const totalRows = Math.ceil(n / cols);
    const nodes: PositionedMapNode[] = rawNodes.map((raw, idx) => {
      const row = Math.floor(idx / cols);
      const colInRow = idx % cols;
      const isEvenRow = row % 2 === 0;
      const visualCol = isEvenRow ? colInRow : cols - 1 - colInRow;
      const x =
        cols === 1
          ? 30
          : Math.round(sidePad + visualCol * cellW + cellW / 2);
      const y = Math.round(topPad + row * rowStepY);
      const rowEndCol = Math.min(cols, n - row * cols) - 1;

      return {
        raw,
        index: idx,
        row,
        col: visualCol,
        x,
        y,
        isRowStart: colInRow === 0,
        isRowEnd: colInRow === rowEndCol,
      };
    });

    const outerLeftX = Math.max(14, Math.round(turnMargin - 12));
    const outerRightX = Math.min(viewportWidth - 14, Math.round(viewportWidth - turnMargin + 12));
    const canvasHeight = Math.max(
      isMapExpanded ? 260 : 220,
      topPad + Math.max(0, totalRows - 1) * rowStepY + (isMapExpanded ? 112 : 92) + bottomPad
    );

    return {
      nodes,
      canvasWidth: viewportWidth,
      canvasHeight,
      labelWidth,
      outerLeftX,
      outerRightX,
      cols,
    };
  }, [mapData.nodes, viewportWidth, isMapExpanded]);

  if (chapters.length === 0 || mapData.nodes.length === 0) {
    return (
      <Card title={`🗺️ Мапа курсу: ${subject?.name || 'Навчальний предмет'}`}>
        <div className="p-8 text-center bg-[var(--bg)] border-2 border-dashed border-[var(--border)] rounded-[var(--radius-md)] space-y-3 my-2">
          <span className="text-4xl block">📜</span>
          <h3 className="font-extrabold text-base text-[var(--primary-dark)]">
            У предметі «{subject?.name || activeSubjectId}» ще немає уроків
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
            Учителі та батьки можуть додати уроки в захищеній Майстерні уроків:
          </p>
          <Button variant="accent" onClick={onOpenYamlImporter} className="font-bold text-xs">
            🔐 Відкрити у Майстерні уроків
          </Button>
        </div>
      </Card>
    );
  }

  const clampedCurrentIdx = Math.min(currentChapterIndex, Math.max(0, layout.nodes.length - 1));
  const resolveChapterIdx = (node: WorldMapNode, fallbackIdx: number): number => {
    const targetQuestId = node.questId || node.regionId || node.id;
    let resolvedIdx = -1;
    if (targetQuestId) {
      resolvedIdx = chapters.findIndex(
        (c) =>
          c.id === targetQuestId ||
          c.lesson?.id === targetQuestId ||
          c.id.includes(targetQuestId) ||
          targetQuestId.includes(c.id)
      );
    }
    return resolvedIdx === -1 ? Math.min(fallbackIdx, Math.max(0, chapters.length - 1)) : resolvedIdx;
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      <Card title={`🗺️ ${mapData.mapTitle || 'Сюжетна мапа предмета'}`}>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-2.5">
          <p className="text-xs text-[var(--text-muted)] leading-relaxed font-medium">
            {layout.nodes.length} тем у маршруті. Натисніть на будь-який номер, щоб відкрити урок.
            <span className="hidden sm:inline"> Суцільна лінія — розпочато чи пройдено, пунктир — далі.</span>
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMapExpanded(!isMapExpanded)}
            className="text-xs font-bold shrink-0"
          >
            {isMapExpanded ? '🔍 Компактно' : '🔍 Детальніше'}
          </Button>
        </div>

        <div
          ref={containerRef}
          className="w-full overflow-x-hidden overflow-y-auto border border-[var(--border)] rounded-[var(--radius-md)] my-1"
          style={{
            background: 'var(--color-map-bg)',
            maxHeight: isMapExpanded ? undefined : '58dvh',
          }}
        >
          <div className="relative w-full min-w-0" style={{ height: `${layout.canvasHeight}px` }}>
            <svg
              viewBox={`0 0 ${layout.canvasWidth} ${layout.canvasHeight}`}
              className="absolute inset-0 w-full h-full max-w-full block pointer-events-none z-0"
            >
              <defs>
                <pattern id="mapSoftDots" width="22" height="22" patternUnits="userSpaceOnUse">
                  <circle cx="11" cy="11" r="1.1" fill="var(--border)" fillOpacity="0.55" />
                </pattern>
              </defs>
              <rect width={layout.canvasWidth} height={layout.canvasHeight} fill="url(#mapSoftDots)" />

              {layout.nodes.map((item, idx) => {
                if (idx === 0) return null;
                const prev = layout.nodes[idx - 1];
                const chIdx = resolveChapterIdx(item.raw, idx);
                const chapterRef = chapters[chIdx]?.id || item.raw.questId || item.raw.id;
                const isActivePath =
                  completedQuestIds.includes(chapterRef) || startedQuestIds.includes(chapterRef);

                const pathD =
                  layout.cols === 1
                    ? `M ${prev.x} ${prev.y + NODE_RADIUS + 2} L ${item.x} ${item.y - NODE_RADIUS - 2}`
                    : buildSerpentineConnectorPath(prev, item, layout.outerLeftX, layout.outerRightX);

                return (
                  <path
                    key={`route_${prev.raw.id}_${item.raw.id}_${idx}`}
                    d={pathD}
                    fill="none"
                    stroke={isActivePath ? 'var(--ok-border)' : 'var(--border-hover)'}
                    strokeWidth={isActivePath ? 3 : 2.2}
                    strokeDasharray={isActivePath ? undefined : '6 5'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}
            </svg>

            {layout.nodes.map((item, idx) => {
              const node = item.raw;
              const resolvedIdx = resolveChapterIdx(node, idx);
              const chapterId = chapters[resolvedIdx]?.id || node.questId || node.id;
              const resolvedChapter = chapters[resolvedIdx];
              const chVerif = resolvedChapter
                ? resolveChapterVerificationMarker(resolvedChapter, subject)
                : undefined;
              const isCompleted =
                completedQuestIds.includes(chapterId) ||
                Boolean(node.isCompleted && completedQuestIds.length > 0);
              const isStarted = startedQuestIds.includes(chapterId);
              const isCurrent = idx === clampedCurrentIdx;
              const topicIcon = pickTopicIcon(node.title || '', idx);
              const rec = chapterRecommendations?.[chapterId];

              const isSingleCol = layout.cols === 1;

              return (
                <button
                  type="button"
                  key={node.id || idx}
                  style={
                    isSingleCol
                      ? {
                          left: '10px',
                          top: `${item.y - NODE_RADIUS}px`,
                          width: `${Math.max(180, layout.canvasWidth - 24)}px`,
                        }
                      : {
                          left: `${item.x}px`,
                          top: `${item.y - NODE_RADIUS}px`,
                          width: `${layout.labelWidth}px`,
                        }
                  }
                  className={`absolute z-10 cursor-pointer bg-transparent border-0 p-0 group focus:outline-none ${
                    isSingleCol
                      ? 'flex flex-row items-center gap-3 text-left'
                      : '-translate-x-1/2 flex flex-col items-center text-center'
                  }`}
                  onClick={() => onSelectChapter(resolvedIdx)}
                  title={`${idx + 1}. ${node.title}`}
                >
                  <div
                    className="flex items-center justify-center rounded-full font-extrabold border-2 transition-transform group-hover:scale-105 shrink-0"
                    style={{
                      width: `${NODE_RADIUS * 2}px`,
                      height: `${NODE_RADIUS * 2}px`,
                      fontSize: '0.82rem',
                      backgroundColor: isCompleted
                        ? 'var(--ok-bg)'
                        : isCurrent || isStarted
                        ? 'var(--accent)'
                        : 'var(--surface)',
                      color: isCompleted
                        ? 'var(--ok-text)'
                        : isCurrent || isStarted
                        ? 'var(--accent-text)'
                        : 'var(--text)',
                      borderColor: isCompleted
                        ? 'var(--ok-border)'
                        : isCurrent
                        ? 'var(--hl-border)'
                        : isStarted
                        ? 'var(--accent)'
                        : 'var(--border-hover)',
                      boxShadow: isCurrent ? '0 0 0 4px var(--hl-bg)' : 'var(--shadow-sm)',
                    }}
                  >
                    {isCompleted ? '✓' : idx + 1}
                  </div>

                  <div className={isSingleCol ? 'flex-1 min-w-0 flex flex-col items-start gap-0.5' : 'w-full flex flex-col items-center'}>
                    <span
                      className={`${isSingleCol ? 'w-full text-left' : 'mt-1.5 w-full text-center'} ${
                        isCurrent || isStarted ? 'map-node-label-major' : 'map-node-label'
                      } ${isMapExpanded ? '' : 'line-clamp-2'}`}
                      style={
                        isCompleted
                          ? {
                              borderColor: 'var(--ok-border)',
                              color: 'var(--ok-text)',
                              backgroundColor: 'var(--ok-bg)',
                            }
                          : undefined
                      }
                    >
                      <span className="mr-1" aria-hidden="true">
                        {topicIcon}
                      </span>
                      {node.title}
                    </span>

                    {isCurrent && !isCompleted && (
                      <span
                        className="mt-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--hl-text)',
                          backgroundColor: 'var(--hl-bg)',
                          borderColor: 'var(--hl-border)',
                        }}
                      >
                        🧭 Поточна тема
                      </span>
                    )}

                    {rec === 'review' && (
                      <span
                        className="mt-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-warning-text)',
                          backgroundColor: 'var(--color-warning-bg)',
                          borderColor: 'var(--color-warning-border)',
                        }}
                      >
                        🎯 Повторити
                      </span>
                    )}

                    {rec === 'confident' && (
                      <span
                        className="mt-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-[var(--radius-sm)] border"
                        style={{
                          color: 'var(--color-success-text)',
                          backgroundColor: 'var(--color-success-bg)',
                          borderColor: 'var(--color-success-border)',
                        }}
                      >
                        ⚡ Прискорити
                      </span>
                    )}

                    {chVerif && (chVerif.isExplicit || chVerif.meta.isWarning) && (
                      <span
                        className="mt-0.5 text-[10px] font-bold leading-tight"
                        style={{
                          color: chVerif.meta.isWarning
                            ? 'var(--color-warning-text)'
                            : 'var(--color-success-text)',
                        }}
                      >
                        {chVerif.meta.icon} {chVerif.meta.shortLabel}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Card>
    </div>
  );
};
