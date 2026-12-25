import { z } from 'zod';
import { BlockSchema, StoryBlockZod } from '../contracts/blocks.schema';
import { CampaignManifestSchema, CampaignManifest } from '../contracts/campaign.schema';

export interface ValidationIssue {
  path: string;
  message: string;
  suggestion?: string;
}

export interface ValidationResult<T> {
  isValid: boolean;
  data?: T;
  issues: ValidationIssue[];
}

const PROMPT_ROLE_HINTS: Array<{ pattern: RegExp; role: string; label: string }> = [
  { pattern: /підмет/i, role: 'subj', label: 'Підмет (subj)' },
  { pattern: /присуд/i, role: 'pred', label: 'Присудок (pred)' },
  { pattern: /означен/i, role: 'attr', label: 'Означення (attr)' },
  { pattern: /додат/i, role: 'obj', label: 'Додаток (obj)' },
  { pattern: /обставин/i, role: 'adv', label: 'Обставина (adv)' },
  { pattern: /орфограм/i, role: 'ortho', label: 'Орфограма (ortho)' },
  { pattern: /префікс/i, role: 'prefix', label: 'Префікс (prefix)' },
  { pattern: /корін|корен/i, role: 'root', label: 'Корінь (root)' },
  { pattern: /суфікс/i, role: 'suffix', label: 'Суфікс (suffix)' },
  { pattern: /закінчен/i, role: 'ending', label: 'Закінчення (ending)' },
  { pattern: /ключов/i, role: 'key_term', label: 'Ключове слово (key_term)' },
];

export function validateTextMarkingParity(block: Record<string, unknown>, blockIndex: number): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!block || block.type !== 'block_text_marking') return issues;

  const tools = new Set<string>(Array.isArray(block.availableTools) ? block.availableTools.map(String) : []);
  const sentence = String(block.sentence || '');
  const prompt = String(block.prompt || '');

  // 1. Roles extracted from inline reference markers `[[role:word]]` and `[[morpheme_parts:prefix:...|root:...]]`
  const refRoles = new Set<string>();
  const markerRegex = /\[\[([a-zA-Z_][a-zA-Z0-9_]*):((?:(?!\]\]).)+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = markerRegex.exec(sentence)) !== null) {
    const rawRole = m[1].trim().toLowerCase();
    const body = m[2];
    if (rawRole === 'morpheme_parts' || rawRole === 'morpheme_word') {
      const parts = body
        .split('|')
        .map((p) => p.trim())
        .filter(Boolean);
      parts.forEach((part) => {
        const cIdx = part.indexOf(':');
        const partRole = cIdx > 0 ? part.slice(0, cIdx).trim().toLowerCase() : 'root';
        if (partRole) refRoles.add(partRole);
      });
    } else {
      refRoles.add(rawRole);
    }
  }

  if (Array.isArray(block.targetTokens)) {
    block.targetTokens.forEach((tk: unknown) => {
      if (tk && typeof tk === 'object') {
        const role = (tk as { role?: unknown }).role;
        if (role) refRoles.add(String(role).trim().toLowerCase());
      }
    });
  }

  refRoles.forEach((role) => {
    if (!tools.has(role)) {
      issues.push({
        path: `Блок #${blockIndex + 1} (block_text_marking): availableTools`,
        message: `В еталоні використано роль «${role}», якої немає в availableTools.`,
        suggestion: `Додайте "${role}" до масиву availableTools.`,
      });
    }
  });

  // 2. Roles mentioned in Ukrainian prompt text
  PROMPT_ROLE_HINTS.forEach(({ pattern, role, label }) => {
    if (pattern.test(prompt) && !tools.has(role)) {
      issues.push({
        path: `Блок #${blockIndex + 1} (block_text_marking): prompt ↔ availableTools`,
        message: `В умові завдання згадується ${label}, але інструмент «${role}» відсутній у availableTools.`,
        suggestion: `Додайте "${role}" у availableTools або уточніть умову.`,
      });
    }
  });

  if (refRoles.size === 0) {
    issues.push({
      path: `Блок #${blockIndex + 1} (block_text_marking): sentence`,
      message: 'У реченні не задано жодного еталонного тегу виду [[subj:слово]] або targetTokens.',
      suggestion: 'Огорніть потрібні слова у [[subj:...]], [[pred:...]] тощо.',
    });
  }

  return issues;
}

export class ContentValidator {
  /**
   * Validate single block or array of blocks through Zod + domain parity rules
   */
  public static validateBlocks(blocks: unknown[]): ValidationResult<StoryBlockZod[]> {
    const validBlocks: StoryBlockZod[] = [];
    const issues: ValidationIssue[] = [];

    blocks.forEach((block, index) => {
      const blockRec = block && typeof block === 'object' ? (block as Record<string, unknown>) : null;
      const result = BlockSchema.safeParse(block);
      if (result.success) {
        validBlocks.push(result.data as StoryBlockZod);
        if (blockRec?.type === 'block_text_marking') {
          issues.push(...validateTextMarkingParity(blockRec, index));
        }
      } else {
        result.error.issues.forEach((issue) => {
          const fieldPath = issue.path.join('.');
          const ukrMessage = this.formatUkrMessage(issue, block);
          const blockType = typeof blockRec?.type === 'string' && blockRec.type ? blockRec.type : 'невідомий';
          const blockLabel = `Блок #${index + 1} (${blockType})`;
          issues.push({
            path: fieldPath ? `${blockLabel}: ${fieldPath}` : blockLabel,
            message: ukrMessage,
            suggestion: this.getSuggestion(issue),
          });
        });
      }
    });

    return {
      isValid: issues.length === 0,
      data: validBlocks,
      issues,
    };
  }

  /**
   * Validate campaign manifest
   */
  public static validateCampaign(manifest: unknown): ValidationResult<CampaignManifest> {
    const result = CampaignManifestSchema.safeParse(manifest);
    if (result.success) {
      return { isValid: true, data: result.data, issues: [] };
    }

    const issues: ValidationIssue[] = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: this.formatUkrMessage(issue, manifest),
      suggestion: this.getSuggestion(issue),
    }));

    return { isValid: false, issues };
  }

  private static resolveReceivedType(rootInput: unknown, issuePath: readonly PropertyKey[]): string {
    let current: unknown = rootInput;
    for (const seg of issuePath) {
      if (current === null || current === undefined) return String(current);
      if (typeof current !== 'object') return typeof current;
      current = (current as Record<PropertyKey, unknown>)[seg];
    }
    if (current === null) return 'null';
    if (Array.isArray(current)) return 'array';
    return typeof current;
  }

  private static formatUkrMessage(issue: z.ZodIssue, rootInput?: unknown): string {
    const extra = issue as z.ZodIssue & {
      expected?: unknown;
      received?: unknown;
      minimum?: unknown;
      values?: unknown[];
    };
    switch (issue.code) {
      case 'invalid_type': {
        const received =
          extra.received !== undefined
            ? String(extra.received)
            : rootInput !== undefined
            ? this.resolveReceivedType(rootInput, issue.path)
            : 'некоректне значення';
        return `Очікувався тип "${String(extra.expected ?? 'unknown')}", отримано "${received}".`;
      }
      case 'too_small':
        return `Значення надто коротке або менше за мінімальне (мін. ${String(extra.minimum ?? 0)}).`;
      case 'invalid_value':
        return Array.isArray(extra.values) && extra.values.length > 0
          ? `Неприпустиме значення. Дозволено: ${extra.values.join(', ')}.`
          : issue.message || 'Неприпустиме значення поля.';
      case 'invalid_union':
        return 'Невідомий або некоректний тип блоку (перевірте поле type).';
      default:
        return issue.message || 'Помилка структури поля.';
    }
  }

  private static getSuggestion(issue: z.ZodIssue): string {
    const pathStr = issue.path.join('.');
    if (pathStr.includes('calculationSteps')) {
      return 'Кожен елемент calculationSteps має бути об’єктом { fieldKey, label, prompt, correctAnswer, unit?, hint? } на рівні блоку.';
    }
    if (pathStr.includes('speaker')) return 'Перевірте наявність ім’я персонажа (наприклад, "Наставник").';
    if (pathStr.includes('emote')) return 'Дозволені емоції: idea, sweat, question, joy.';
    if (pathStr.includes('durationSec')) return 'Тривалість має бути позитивним числом у секундах.';
    if (pathStr.includes('availableTools')) return 'Вкажіть щонайменше 1 інструмент розмітки (subj, pred, ortho тощо).';
    return 'Звірте назву тегів із описом стандарту Zod-схем.';
  }
}
