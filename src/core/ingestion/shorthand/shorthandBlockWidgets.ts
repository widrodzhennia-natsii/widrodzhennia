import { StoryBlockZod } from '../../contracts/blocks.schema';
import { isTechnicalMetadataLine, unwrapYamlProseLine } from './shorthandPatterns';

export function tryParseBracketShorthandBlock(
  line: string,
  lineIndex: number
): StoryBlockZod | null {
  if (line.startsWith('[Зошит:') || line.startsWith('[зошит:')) {
    const content = line.replace(/^\[зошит:\s*/i, '').replace(/\]$/, '');
    const parts = content.split('|').map((p) => p.trim());
    const questionPrompt = parts[0] || 'Виконайте обчислення у чернетці';
    let scaffoldTemplate = '';
    let inputFieldKey = 'result';
    let expectedValue: string | number = '';
    let unit = '';
    let hintText = '';

    parts.slice(1).forEach((p) => {
      const colonIdx = p.indexOf(':');
      if (colonIdx === -1) return;
      const k = p.slice(0, colonIdx).trim().toLowerCase();
      const v = p.slice(colonIdx + 1).trim();
      if (k === 'шаблон') scaffoldTemplate = v;
      if (k === 'ключ') inputFieldKey = v;
      if (k === 'відповідь' || k === 'expected') expectedValue = v;
      if (k === 'од' || k === 'unit') unit = v;
      if (k === 'підказка' || k === 'hint') hintText = v;
    });

    return {
      id: `notebook_${Date.now()}_${lineIndex}`,
      type: 'block_notebook_task',
      title: 'Практичне завдання',
      notebookPrompt: questionPrompt,
      scaffoldTemplate: scaffoldTemplate || undefined,
      inputFieldKey,
      expectedValue: expectedValue || undefined,
      unit: unit || undefined,
      correctAnswer: expectedValue || undefined,
      hint: hintText || undefined,
      reward: { wood: 25, stone: 10, energy: 15 },
    };
  }

  if (/^\[розмітка\s*:/i.test(line)) {
    const content = line.replace(/^\[розмітка:\s*/i, '').replace(/\]$/, '');
    const parts = content.split('|').map((p) => p.trim());
    const promptText = parts[0] || 'Позначте члени речення або ключові слова.';
    let sentence = '';
    let tools: string[] = [];

    parts.slice(1).forEach((p) => {
      const cIdx = p.indexOf(':');
      if (cIdx === -1) return;
      const k = p.slice(0, cIdx).trim().toLowerCase();
      const v = p.slice(cIdx + 1).trim();
      if (k === 'речення' || k === 'sentence' || k === 'текст') sentence = v;
      if (k === 'інструменти' || k === 'tools') {
        tools = v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    });

    return {
      id: `marking_${Date.now()}_${lineIndex}`,
      type: 'block_text_marking',
      title: 'Розбір тексту',
      prompt: promptText,
      sentence: sentence || promptText,
      availableTools: tools.length > 0 ? tools : ['subj', 'pred'],
      toleranceMode: 'exact',
      reward: { wood: 20, stone: 10, energy: 15 },
    };
  }

  if (line.startsWith('[Рушій:') || line.startsWith('[рушій:')) {
    const content = line.replace(/^\[рушій:\s*/i, '').replace(/\]$/, '');
    const parts = content.split('|').map((p) => p.trim());
    const engineId = parts[0] || 'balance-physics';
    const engineConfig: Record<string, unknown> = {};

    parts.slice(1).forEach((p) => {
      const colonIdx = p.indexOf(':');
      if (colonIdx === -1) return;
      const k = p.slice(0, colonIdx).trim();
      const v = p.slice(colonIdx + 1).trim();
      const numVal = Number(v);
      const parsedVal = v !== '' && !isNaN(numVal) ? numVal : v;
      if (k === 'ціль' || k === 'target') {
        engineConfig.targetValue = parsedVal;
        engineConfig.targetSum = parsedVal;
        engineConfig.distanceMeters = parsedVal;
      } else {
        engineConfig[k] = parsedVal;
      }
    });

    return {
      id: `sandbox_${Date.now()}_${lineIndex}`,
      type: 'block_interactive_sandbox',
      engineId,
      instruction: String(engineConfig.instruction || 'Виконайте моделювання у симуляторі'),
      config: engineConfig,
      engineConfig,
    };
  }

  if (line.startsWith('[Пауза:') || line.startsWith('[пауза:')) {
    const content = line.replace(/^\[пауза:\s*/i, '').replace(/\]$/, '');
    const parts = content.split('|').map((p) => p.trim());
    const act = parts[0] || 'double_sigh';
    const dur = Number(parts[1]) || 30;
    type SomaticBlock = Extract<StoryBlockZod, { type: 'block_somatic_pause' }>;

    return {
      id: `pause_${Date.now()}_${lineIndex}`,
      type: 'block_somatic_pause',
      activity: act as SomaticBlock['activity'],
      activityId: act as SomaticBlock['activityId'],
      durationSec: dur,
    };
  }

  return null;
}

export function appendProseOrBulletLine(
  line: string,
  lineIndex: number,
  blocks: StoryBlockZod[],
  islandStageName: string
): void {
  const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
  if (bulletMatch) {
    const bulletText = bulletMatch[1].trim().replace(/^["']|["']$/g, '');
    const prevBlock = blocks[blocks.length - 1];
    if (
      bulletText &&
      !isTechnicalMetadataLine(bulletText) &&
      prevBlock &&
      (prevBlock.type === 'block_theory_rule' || prevBlock.type === 'block_anchor_fact')
    ) {
      const rec = prevBlock as unknown as Record<string, unknown>;
      const existing = Array.isArray(rec.stepByStepBreakdown)
        ? (rec.stepByStepBreakdown as string[])
        : [];
      rec.stepByStepBreakdown = [...existing, bulletText];
      return;
    }
  }

  if (!line || line.startsWith('#')) return;
  const unwrapped = unwrapYamlProseLine(line);
  if (!unwrapped.text || isTechnicalMetadataLine(unwrapped.text)) return;

  const prevBlock = blocks[blocks.length - 1];
  const prevRec = prevBlock as unknown as Record<string, unknown> | undefined;
  if (unwrapped.field === 'formulatext' || unwrapped.field === 'formula') {
    if (prevRec && (prevRec.type === 'block_theory_rule' || prevRec.type === 'block_anchor_fact')) {
      prevRec.formulaText = unwrapped.text;
    } else {
      blocks.push({
        id: `formula_${lineIndex}`,
        type: 'block_theory_rule',
        title: 'Ключова формула',
        ruleSummary: `Формула: ${unwrapped.text}`,
        formulaText: unwrapped.text,
        stepByStepBreakdown: [],
      });
    }
  } else if (
    unwrapped.field === 'contentsummary' ||
    unwrapped.field === 'facttext' ||
    unwrapped.field === 'fact' ||
    unwrapped.field === 'context' ||
    unwrapped.field === 'headline'
  ) {
    blocks.push({
      id: `fact_fallback_${lineIndex}`,
      type: 'block_anchor_fact',
      headline: 'Контекст уроку',
      contentSummary: unwrapped.text,
      locationLabel: islandStageName || 'Контекст уроку',
    });
  } else if (
    unwrapped.field === 'rulesummary' ||
    unwrapped.field === 'summary' ||
    unwrapped.field === 'theory' ||
    unwrapped.field === 'theorytext' ||
    unwrapped.field === 'rule' ||
    unwrapped.field === 'concept' ||
    unwrapped.field === 'definition' ||
    unwrapped.field === 'explanation' ||
    unwrapped.field === 'example'
  ) {
    blocks.push({
      id: `rule_fallback_${lineIndex}`,
      type: 'block_theory_rule',
      title: 'Опорне правило',
      ruleSummary: unwrapped.text,
      stepByStepBreakdown: [],
    });
  } else if (
    !unwrapped.field &&
    prevBlock &&
    (prevBlock.type === 'block_theory_rule' || prevBlock.type === 'block_anchor_fact')
  ) {
    if (prevBlock.type === 'block_theory_rule') {
      prevBlock.ruleSummary =
        prevBlock.ruleSummary && prevBlock.ruleSummary !== prevBlock.title
          ? `${prevBlock.ruleSummary}\n${unwrapped.text}`
          : unwrapped.text;
    } else {
      prevBlock.contentSummary =
        prevBlock.contentSummary && prevBlock.contentSummary !== prevBlock.headline
          ? `${prevBlock.contentSummary}\n${unwrapped.text}`
          : unwrapped.text;
    }
  } else {
    blocks.push({
      id: `dlg_fallback_${lineIndex}`,
      type: 'block_dialogue',
      speaker: 'Наставник',
      avatar: '👤',
      emote: 'idea',
      text: unwrapped.text,
    });
  }
}
