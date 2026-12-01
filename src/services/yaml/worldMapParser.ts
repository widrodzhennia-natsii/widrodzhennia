import { WorldMapSchema } from '../../curriculum/types';
import { safeLoadYaml } from './yamlSyntaxSanitizer';

export function resolveMapNodeCollisions(nodes: WorldMapSchema['nodes']): void {
  const minDx = 210;
  const minDy = 82;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (Math.abs(a.x - b.x) < minDx && Math.abs(a.y - b.y) < minDy) {
        b.y = Math.round(a.y + minDy);
      }
    }
  }
}

export function normalizeWorldMapObject(doc: any, fallbackTitle: string): WorldMapSchema {
  const mapTitle = String(doc?.mapTitle || doc?.title || fallbackTitle || 'Сюжетна мапа курсу');
  const nodes: WorldMapSchema['nodes'] = [];

  if (doc?.mapTopology?.spine && Array.isArray(doc.mapTopology.spine)) {
    const spineList = doc.mapTopology.spine;
    const itemsPerRow = 3;
    const startX = 160;
    const colSpacing = 260;
    let currentRowY = 135;

    for (let rowIdx = 0; rowIdx < Math.ceil(spineList.length / itemsPerRow); rowIdx++) {
      const rowSlice = spineList.slice(rowIdx * itemsPerRow, (rowIdx + 1) * itemsPerRow);
      const isEvenRow = rowIdx % 2 === 0;

      let rowHasUpperBranch = false;
      let rowHasLowerBranch = false;
      rowSlice.forEach((sNode: any) => {
        if (Array.isArray(sNode.branches) && sNode.branches.length > 0) {
          rowHasUpperBranch = true;
          if (sNode.branches.length > 1) rowHasLowerBranch = true;
        }
      });

      if (rowHasUpperBranch && rowIdx === 0) {
        currentRowY = Math.max(currentRowY, 175);
      }

      rowSlice.forEach((sNode: any, colIdx: number) => {
        const globalIdx = rowIdx * itemsPerRow + colIdx;
        const actualCol = isEvenRow ? colIdx : itemsPerRow - 1 - colIdx;
        const x = Math.round(startX + actualCol * colSpacing);
        const y = Math.round(currentRowY);

        const rawId = String(sNode.id || `spine_node_${globalIdx + 1}`);
        const prevSpineId = globalIdx > 0 ? String(spineList[globalIdx - 1]?.id || `spine_node_${globalIdx}`) : undefined;
        const lessonFile = sNode.lessonFile ? String(sNode.lessonFile) : '';
        const qId = lessonFile
          ? lessonFile.replace(/^.*[/\\]/, '').replace(/\.[^/.]+$/, '') || rawId
          : String(sNode.questId || rawId);

        nodes.push({
          id: rawId,
          title: String(sNode.title || `Епізод ${globalIdx + 1}`),
          type: sNode.milestone || globalIdx === 0 ? 'region_main' : 'quest_episode',
          x,
          y,
          questId: qId,
          regionId: qId,
          parentId: prevSpineId,
          lane: 'spine',
          isUnlocked: true,
          isCompleted: false,
        });

        if (Array.isArray(sNode.branches)) {
          sNode.branches.forEach((bNode: any, bIdx: number) => {
            const bFile = bNode.lessonFile ? String(bNode.lessonFile) : '';
            const bQuestId = bFile
              ? bFile.replace(/^.*[/\\]/, '').replace(/\.[^/.]+$/, '')
              : String(bNode.questId || bNode.id || `branch_${globalIdx}_${bIdx}`);
            const isUpper = bIdx % 2 === 0;
            const laneShiftIdx = Math.floor(bIdx / 2);
            const bx = Math.round(x + laneShiftIdx * 210);
            const by = Math.round(y + (isUpper ? -105 : 105));

            nodes.push({
              id: String(bNode.id || `branch_node_${globalIdx}_${bIdx}`),
              title: String(bNode.title || `Відгалуження ${bIdx + 1}`),
              type: 'quest_episode',
              x: bx,
              y: by,
              questId: bQuestId,
              regionId: bQuestId,
              parentId: rawId,
              lane: isUpper ? 'upper' : 'lower',
              isUnlocked: true,
              isCompleted: false,
            });
          });
        }
      });

      currentRowY += rowHasUpperBranch && rowHasLowerBranch ? 245 : rowHasUpperBranch || rowHasLowerBranch ? 195 : 145;
    }

    resolveMapNodeCollisions(nodes);
  } else if (Array.isArray(doc?.nodes)) {
    doc.nodes.forEach((n: any, idx: number) => {
      nodes.push({
        id: String(n.id || `node_${idx + 1}`),
        title: String(n.title || n.label || `Вузол ${idx + 1}`),
        type: (n.type || 'quest_episode') as any,
        x: typeof n.x === 'number' ? n.x : 160 + (idx % 3) * 260,
        y: typeof n.y === 'number' ? n.y : 105 + Math.floor(idx / 3) * 145,
        questId: n.questId || n.quest,
        regionId: n.regionId || n.region,
        parentId: n.parentId || (idx > 0 ? String(doc.nodes[idx - 1]?.id || `node_${idx}`) : undefined),
        lane: n.lane || 'spine',
        isUnlocked: n.isUnlocked !== undefined ? Boolean(n.isUnlocked) : true,
        isCompleted: Boolean(n.isCompleted),
      });
    });
  }

  return {
    mapTitle,
    grade: doc?.grade || doc?.gradeId,
    subject: doc?.subject || doc?.subjectId,
    nodes,
  };
}

export function parseWorldMapContent(rawText: string, fallbackTitle: string = 'Сюжетна мапа курсу'): WorldMapSchema {
  if (!rawText || !rawText.trim()) {
    return { mapTitle: fallbackTitle, nodes: [] };
  }
  const doc = safeLoadYaml(rawText);
  if (doc && typeof doc === 'object') {
    const normalized = normalizeWorldMapObject(doc, fallbackTitle);
    if (normalized.nodes.length > 0) {
      return normalized;
    }
  }
  return { mapTitle: fallbackTitle, nodes: [] };
}

export function generateNonOverlappingMapLayout(
  chapters: Array<{ id: string; title: string }>,
  mapTitle: string = 'Сюжетна мапа курсу'
): WorldMapSchema {
  const nodes: WorldMapSchema['nodes'] = [];
  const itemsPerRow = 3;
  const startX = 160;
  const colSpacing = 260;
  const rowStepY = 148;
  const startY = 100;

  let prevId: string | undefined;

  chapters.forEach((ch, idx) => {
    const rowIndex = Math.floor(idx / itemsPerRow);
    const colIndex = idx % itemsPerRow;
    const isEvenRow = rowIndex % 2 === 0;
    const actualCol = isEvenRow ? colIndex : itemsPerRow - 1 - colIndex;

    const laneOffsets: Array<{ dy: number; lane: 'upper' | 'spine' | 'lower' }> = [
      { dy: 0, lane: 'spine' },
      { dy: -28, lane: 'upper' },
      { dy: 28, lane: 'lower' },
    ];
    const lanePick = laneOffsets[colIndex % 3];
    const nodeId = `node_${ch.id}`;

    nodes.push({
      id: nodeId,
      title: ch.title,
      type: idx % 3 === 0 ? 'region_main' : 'quest_episode',
      x: Math.round(startX + actualCol * colSpacing),
      y: Math.round(startY + rowIndex * rowStepY + lanePick.dy),
      regionId: ch.id,
      questId: ch.id,
      parentId: prevId,
      lane: lanePick.lane,
      isUnlocked: true,
      isCompleted: false,
    });

    prevId = nodeId;
  });

  resolveMapNodeCollisions(nodes);

  return { mapTitle, nodes };
}
