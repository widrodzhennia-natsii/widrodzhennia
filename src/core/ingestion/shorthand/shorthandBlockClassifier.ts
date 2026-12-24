import { StoryBlockZod } from '../../contracts/blocks.schema';
import { isTechnicalMetadataLine } from './shorthandPatterns';
import { appendProseOrBulletLine, tryParseBracketShorthandBlock } from './shorthandBlockWidgets';

const NON_SPEAKER_PREFIXES =
  /^(?:Теорія|Правило|Факт|Контекст|Історія|Довідка|Приклад|Увага|Важливо|Крок|Пояснення|Висновок|Завдання|Задача|Вправа|Практика|Питання|Тест|Підсумок|Формула|Примітка|Джерело|Назва|Тема|Урок|Опис|Мета|Результат|Діалог|Репліка)$/i;

export function parseShorthandBodyLines(params: {
  lines: string[];
  contentStartIdx: number;
  initialTitle: string;
  initialDescription: string;
  islandStageName: string;
}): {
  blocks: StoryBlockZod[];
  title: string;
  description: string;
} {
  const { lines, contentStartIdx, islandStageName } = params;
  let title = params.initialTitle;
  let description = params.initialDescription;
  const blocks: StoryBlockZod[] = [];

  let lineIndex = contentStartIdx;
  while (lineIndex < lines.length) {
    const line = lines[lineIndex].trim();

    if (!line || line === '---' || isTechnicalMetadataLine(line)) {
      lineIndex++;
      continue;
    }

    if (line.startsWith('//') || /^\/(?![/*]).+\/$/.test(line)) {
      lineIndex++;
      continue;
    }

    if (line.startsWith('/*')) {
      if (!line.includes('*/')) {
        while (lineIndex < lines.length && !lines[lineIndex].includes('*/')) {
          lineIndex++;
        }
      }
      lineIndex++;
      continue;
    }

    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      let endFenceIdx = lineIndex + 1;
      while (endFenceIdx < lines.length && !lines[endFenceIdx].trim().startsWith('```')) {
        codeLines.push(lines[endFenceIdx]);
        endFenceIdx++;
      }
      const codeContent = codeLines.join('\n').trim();
      lineIndex = endFenceIdx < lines.length ? endFenceIdx + 1 : endFenceIdx;

      if (codeContent) {
        const prevBlock = blocks[blocks.length - 1] as unknown as Record<string, unknown> | undefined;
        if (
          prevBlock &&
          (prevBlock.type === 'block_theory_rule' ||
            prevBlock.type === 'block_anchor_fact' ||
            prevBlock.type === 'block_notebook_task') &&
          !prevBlock.codeSnippet
        ) {
          prevBlock.codeSnippet = codeContent;
          if (lang) prevBlock.codeLanguage = lang;
        } else {
          blocks.push({
            id: `code_${Date.now()}_${lineIndex}`,
            type: 'block_theory_rule',
            title: lang ? `Приклад коду (${lang.toUpperCase()})` : 'Приклад коду та тегів',
            ruleSummary: 'Проаналізуйте наведений фрагмент:',
            codeSnippet: codeContent,
            codeLanguage: lang || undefined,
            stepByStepBreakdown: [],
          });
        }
      }
      continue;
    }

    if (line.startsWith('# ')) {
      const headingText = line.replace(/^#\s*/, '').trim();
      if (!title) {
        title = headingText;
      } else {
        blocks.push({
          id: `section_${Date.now()}_${lineIndex}`,
          type: 'block_theory_rule',
          title: headingText,
          ruleSummary: headingText,
          stepByStepBreakdown: [],
        });
      }
      lineIndex++;
      continue;
    }

    if (line.startsWith('## ')) {
      const subText = line.replace(/^##\s*/, '').trim();
      if (!description) {
        description = subText;
      } else {
        blocks.push({
          id: `sub_${Date.now()}_${lineIndex}`,
          type: 'block_anchor_fact',
          headline: subText,
          contentSummary: subText,
          locationLabel: islandStageName || 'Розділ уроку',
        });
      }
      lineIndex++;
      continue;
    }

    const uFactMatch = line.match(/^(?:Факт|Контекст|Історичний контекст|Довідка)\s*:\s*(.+)$/i);
    if (line.startsWith('> ') || /^\[(?:факт|контекст|fact)\s*:/i.test(line) || uFactMatch) {
      const text = uFactMatch
        ? uFactMatch[1].trim()
        : line.startsWith('> ')
        ? line.replace(/^>\s*/, '').trim()
        : line.replace(/^\[(?:факт|контекст|fact)\s*:\s*/i, '').replace(/\]$/, '').trim();
      blocks.push({
        id: `fact_${Date.now()}_${lineIndex}`,
        type: 'block_anchor_fact',
        headline: text.length > 48 ? text.slice(0, 48) + '...' : text,
        contentSummary: text,
        locationLabel: islandStageName || 'Контекст уроку',
      });
      lineIndex++;
      continue;
    }

    const dialogueMatch = line.match(/^@([^\s\[:]+)(?:\s*\[(idea|sweat|question|joy)\])?:\s*(.+)$/i);
    if (dialogueMatch) {
      type DialogueEmote = Extract<StoryBlockZod, { type: 'block_dialogue' }>['emote'];
      blocks.push({
        id: `dlg_${Date.now()}_${lineIndex}`,
        type: 'block_dialogue',
        speaker: dialogueMatch[1],
        avatar: '👤',
        emote: (dialogueMatch[2] ? dialogueMatch[2].toLowerCase() : 'idea') as DialogueEmote,
        text: dialogueMatch[3],
      });
      lineIndex++;
      continue;
    }

    const speakerLineMatch = line.match(/^([А-ЯІЇЄҐA-Z][а-яіїєґa-zA-Z'’-]{1,22}):\s+(.+)$/);
    if (speakerLineMatch && !NON_SPEAKER_PREFIXES.test(speakerLineMatch[1])) {
      blocks.push({
        id: `dlg_${Date.now()}_${lineIndex}`,
        type: 'block_dialogue',
        speaker: speakerLineMatch[1].trim(),
        avatar: '👤',
        emote: 'idea',
        text: speakerLineMatch[2].trim(),
      });
      lineIndex++;
      continue;
    }

    const explicitDialogueMatch = line.match(/^(?:Діалог|Репліка)\s*:\s*(.+)$/i);
    if (explicitDialogueMatch) {
      blocks.push({
        id: `dlg_${Date.now()}_${lineIndex}`,
        type: 'block_dialogue',
        speaker: 'Наставник',
        avatar: '👤',
        emote: 'idea',
        text: explicitDialogueMatch[1].trim(),
      });
      lineIndex++;
      continue;
    }

    const bracketRuleMatch = line.match(/^\[(?:теорія|правило|rule|theory)\s*:\s*([^\]]+)\]$/i);
    const ruleMatch = line.match(/^(?:=|Теорія:|Теорія\s|Правило:|Правило\s|Визначення:|Поняття:|!!!)\s*(.+)$/i);
    if (bracketRuleMatch || ruleMatch) {
      const ruleText = (bracketRuleMatch ? bracketRuleMatch[1] : ruleMatch![1]).trim();
      blocks.push({
        id: `rule_${Date.now()}_${lineIndex}`,
        type: 'block_theory_rule',
        title: 'Опорне правило',
        ruleSummary: ruleText,
        stepByStepBreakdown: [],
      });
      lineIndex++;
      continue;
    }

    const formulaLineMatch = line.match(/^(?:Формула|Formula)\s*:\s*(.+)$/i);
    if (formulaLineMatch) {
      const fText = formulaLineMatch[1].trim();
      const prevBlock = blocks[blocks.length - 1] as unknown as Record<string, unknown> | undefined;
      if (prevBlock && (prevBlock.type === 'block_theory_rule' || prevBlock.type === 'block_anchor_fact')) {
        prevBlock.formulaText = fText;
      } else {
        blocks.push({
          id: `formula_${Date.now()}_${lineIndex}`,
          type: 'block_theory_rule',
          title: 'Ключова формула',
          ruleSummary: `Формула: ${fText}`,
          formulaText: fText,
          stepByStepBreakdown: [],
        });
      }
      lineIndex++;
      continue;
    }

    const taskLineMatch = line.match(/^(?:Завдання|Задача|Вправа|Практика)\s*:\s*(.+)$/i);
    if (taskLineMatch) {
      blocks.push({
        id: `notebook_${Date.now()}_${lineIndex}`,
        type: 'block_notebook_task',
        title: 'Практичне завдання',
        notebookPrompt: taskLineMatch[1].trim(),
        reward: { wood: 25, stone: 10, energy: 15 },
      });
      lineIndex++;
      continue;
    }

    if (line.startsWith('? ')) {
      const questionText = line.replace(/^\?\s*/, '').trim();
      const options: string[] = [];
      let correctIndex = 0;
      let explanation = 'Чудово! Розрахунок вірний.';

      let peekIdx = lineIndex + 1;
      while (peekIdx < lines.length) {
        const peekLine = lines[peekIdx].trim();
        if (peekLine.startsWith('+ ')) {
          const optText = peekLine.replace(/^\+\s*/, '').trim();
          const expMatch = optText.match(/^(.*?)\s*\((.*?)\)$/);
          if (expMatch) {
            options.push(expMatch[1]);
            explanation = expMatch[2];
          } else {
            options.push(optText);
          }
          correctIndex = options.length - 1;
          peekIdx++;
        } else if (peekLine.startsWith('- ')) {
          options.push(peekLine.replace(/^-\s*/, '').trim().replace(/\s*\(.*?\)$/, ''));
          peekIdx++;
        } else {
          break;
        }
      }

      if (options.length === 0) options.push('Варіант А', 'Варіант Б');

      blocks.push({
        id: `quiz_${Date.now()}_${lineIndex}`,
        type: 'block_recognition_quiz',
        question: questionText,
        options,
        correctIndex,
        explanation,
      });

      lineIndex = peekIdx;
      continue;
    }

    const bracketBlock = tryParseBracketShorthandBlock(line, lineIndex);
    if (bracketBlock) {
      blocks.push(bracketBlock);
      lineIndex++;
      continue;
    }

    appendProseOrBulletLine(line, lineIndex, blocks, islandStageName);
    lineIndex++;
  }

  return { blocks, title, description };
}
