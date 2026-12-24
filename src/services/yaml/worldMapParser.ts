import { WorldMapSchema } from '../../curriculum/types';
import { asRecord } from './yamlFieldExtractors';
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

export function normalizeWorldMapObject(rawDoc: unknown, fallbackTitle: string): WorldMapSchema {
  const doc = asRecord(rawDoc);
  const mapTitle = String(doc?.mapTitle || doc?.title || fallbackTitle || 'Сюжетна мапа курсу');
  const nodes: WorldMapSchema['nodes'] = [];

  const topology = asRecord(doc?.mapTopology);
  if (topology && Array.isArray(topology.spine)) {
    const spineList = topology.spine;
    const itemsPerRow = 3;
    const startX = 160;
    const colSpacing = 260;
    let currentRowY = 135;

    for (let rowIdx = 0; rowIdx < Math.ceil(spineList.length / itemsPerRow); rowIdx++) {
      const rowSlice = spineList.slice(rowIdx * itemsPerRow, (rowIdx + 1) * itemsPerRow);
      const isEvenRow = rowIdx % 2 === 0;

      let rowHasUpperBranch = false;
      let rowHasLowerBranch = false;
      rowSlice.forEach((rawNode: unknown) => {
        const sNode = asRecord(rawNode);
        if (sNode && Array.isArray(sNode.branches) && sNode.branches.length > 0) {
          rowHasUpperBranch = true;
          if (sNode.branches.length > 1) rowHasLowerBranch = true;
        }
      });

      if (rowHasUpperBranch && rowIdx === 0) {
        currentRowY = Math.max(currentRowY, 175);
      }

      rowSlice.forEach((rawNode: unknown, colIdx: number) => {
        const sNode = asRecord(rawNode) || {};
        const globalIdx = rowIdx * itemsPerRow + colIdx;
        const actualCol = isEvenRow ? colIdx : itemsPerRow - 1 - colIdx;
        const x = Math.round(startX + actualCol * colSpacing);
        const y = Math.round(currentRowY);

        const rawId = String(sNode.id || `spine_node_${globalIdx + 1}`);
        const prevSpine = globalIdx > 0 ? asRecord(spineList[globalIdx - 1]) : null;
        const prevSpineId = globalIdx > 0 ? String(prevSpine?.id || `spine_node_${globalIdx}`) : undefined;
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
          sNode.branches.forEach((rawBranch: unknown, bIdx: number) => {
            const bNode = asRecord(rawBranch) || {};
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
  } else if (doc && Array.isArray(doc.nodes)) {
    const rawNodes = doc.nodes;
    rawNodes.forEach((rawN: unknown, idx: number) => {
      const n = asRecord(rawN) || {};
      const prevNode = idx > 0 ? asRecord(rawNodes[idx - 1]) : null;
      const rawNodeType = n.type;
      const nodeType: WorldMapSchema['nodes'][number]['type'] =
        rawNodeType === 'exercise' ||
        rawNodeType === 'quest' ||
        rawNodeType === 'quest_episode' ||
        rawNodeType === 'region' ||
        rawNodeType === 'region_main'
          ? rawNodeType
          : 'quest_episode';
      const rawLane = n.lane;
      const lane: WorldMapSchema['nodes'][number]['lane'] =
        rawLane === 'spine' || rawLane === 'upper' || rawLane === 'lower' ? rawLane : 'spine';
      const questId =
        typeof (n.questId ?? n.quest) === 'string' ? String(n.questId ?? n.quest) : undefined;
      const regionId =
        typeof (n.regionId ?? n.region) === 'string' ? String(n.regionId ?? n.region) : undefined;
      nodes.push({
        id: String(n.id || `node_${idx + 1}`),
        title: String(n.title || n.label || `Вузол ${idx + 1}`),
        type: nodeType,
        x: typeof n.x === 'number' ? n.x : 160 + (idx % 3) * 260,
        y: typeof n.y === 'number' ? n.y : 105 + Math.floor(idx / 3) * 145,
        questId,
        regionId,
        parentId:
          typeof n.parentId === 'string'
            ? n.parentId
            : idx > 0
            ? String(prevNode?.id || `node_${idx}`)
            : undefined,
        lane,
        isUnlocked: n.isUnlocked !== undefined ? Boolean(n.isUnlocked) : true,
        isCompleted: Boolean(n.isCompleted),
      });
    });
  }

  return {
    mapTitle,
    grade:
      typeof (doc?.grade ?? doc?.gradeId) === 'string' || typeof (doc?.grade ?? doc?.gradeId) === 'number'
        ? (doc?.grade ?? doc?.gradeId) as string | number
        : undefined,
    subject: typeof (doc?.subject ?? doc?.subjectId) === 'string' ? String(doc?.subject ?? doc?.subjectId) : undefined,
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
  const colSpacing = 270;
  const rowStepY = 152;
  const startY = 96;

  let prevId: string | undefined;

  chapters.forEach((ch, idx) => {
    const rowIndex = Math.floor(idx / itemsPerRow);
    const colIndex = idx % itemsPerRow;
    const isEvenRow = rowIndex % 2 === 0;
    const actualCol = isEvenRow ? colIndex : itemsPerRow - 1 - colIndex;
    const nodeId = `node_${ch.id}`;

    nodes.push({
      id: nodeId,
      title: ch.title,
      type: idx === 0 || idx === chapters.length - 1 ? 'region_main' : 'quest_episode',
      x: Math.round(startX + actualCol * colSpacing),
      y: Math.round(startY + rowIndex * rowStepY),
      regionId: ch.id,
      questId: ch.id,
      parentId: prevId,
      lane: 'spine',
      isUnlocked: true,
      isCompleted: false,
    });

    prevId = nodeId;
  });

  resolveMapNodeCollisions(nodes);

  return { mapTitle, nodes };
}
