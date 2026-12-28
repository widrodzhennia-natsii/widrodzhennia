import { EngineRegistry } from '../../engines/registry';
import {
  isExternalGameIntent,
  isInteractiveTaskBlockType,
} from '../../features/story-player/blocks/blockCapabilities';
import { isBlockOverloadedForAutoMicro } from '../pedagogy/microFeedExtractor';
import { ContentValidator, ValidationIssue } from './content-validator';
import { StoryBlock } from '../contracts/campaign.contract';
import { verifyGenerativeBlock } from '../vars/generativeVerifier';
import { isExternalCanvasGameAvailable } from './bundledCanvasGamesIndex';

export type ContractIssueSeverity = 'error' | 'warning';

export interface ContractValidationIssue extends ValidationIssue {
  severity: ContractIssueSeverity;
  code: string;
  blockIndex?: number;
}

export interface FormulaTraceEntry {
  blockIndex: number;
  blockId: string;
  title?: string;
  lines: string[];
}

export interface ScenarioContractResult {
  isValid: boolean;
  errors: ContractValidationIssue[];
  warnings: ContractValidationIssue[];
  issues: ContractValidationIssue[];
  formulaTraces?: FormulaTraceEntry[];
}

export interface ScenarioContractInput {
  blocks: unknown[];
  title?: string;
  subjectId?: string;
  gradeId?: string;
  extraEngineIds?: string[];
}

type UnknownRecord = Record<string, unknown>;

function getEffectiveEngineConfig(block: UnknownRecord): UnknownRecord {
  const cfg = block.config && typeof block.config === 'object' ? (block.config as UnknownRecord) : {};
  const engCfg =
    block.engineConfig && typeof block.engineConfig === 'object'
      ? (block.engineConfig as UnknownRecord)
      : {};
  return { ...cfg, ...engCfg };
}

function hasAnyHint(block: UnknownRecord): boolean {
  if (typeof block.hint === 'string' && block.hint.trim().length > 0) return true;
  if (Array.isArray(block.hints) && block.hints.length > 0) return true;
  if (typeof block.copilotAdvice === 'string' && block.copilotAdvice.trim().length > 0) return true;
  if (typeof block.copilotHint === 'string' && block.copilotHint.trim().length > 0) return true;
  return false;
}

function hasDiagnosticTraps(block: UnknownRecord): boolean {
  if (Array.isArray(block.diagnosticTraps) && block.diagnosticTraps.length > 0) return true;
  if (Array.isArray(block.distractorSpecs) && block.distractorSpecs.length > 0) return true;
  if (
    block.type === 'block_recognition_quiz' &&
    Array.isArray(block.options) &&
    block.options.some((opt: unknown) => {
      if (!opt || typeof opt !== 'object') return false;
      const o = opt as UnknownRecord;
      return Boolean(o.misconceptionTag || o.diagnosticFeedback || o.feedbackFail);
    })
  ) {
    return true;
  }
  return false;
}

function hasEngineConfigKeyOrAlias(
  engineId: string,
  requiredKey: string,
  cfg: UnknownRecord
): boolean {
  const isPresent = (val: unknown) => val !== undefined && val !== null && val !== '';
  if (isPresent(cfg[requiredKey])) return true;

  switch (engineId) {
    case 'number-line-scales':
      if (requiredKey === 'targetValue' && cfg.scaleType === 'clock') {
        return isPresent(cfg.targetHour) && isPresent(cfg.targetMinute);
      }
      return false;
    case 'ballistic-trajectory':
    case 'geometry-cannon':
      if (requiredKey === 'targetDistanceMeters') {
        return (
          isPresent(cfg.targetDistance) ||
          isPresent(cfg.distanceMeters) ||
          (Array.isArray(cfg.targets) && cfg.targets.length > 0)
        );
      }
      return false;
    case 'pixel-embroidery-grid':
      if (requiredKey === 'size') {
        return isPresent(cfg.rows) && isPresent(cfg.cols);
      }
      return false;
    case 'column-arithmetic':
      if (requiredKey === 'left') return isPresent(cfg.a);
      if (requiredKey === 'right') return isPresent(cfg.b);
      if (requiredKey === 'operation') return isPresent(cfg.operator);
      return false;
    case 'circuit-flashlight':
      if (requiredKey === 'sourceVoltage') return isPresent(cfg.voltageV);
      if (requiredKey === 'maxSafeCurrentMa') return isPresent(cfg.targetCurrentMaxMa);
      return false;
    case 'logic-gates-tracer':
      if (requiredKey === 'gateType') return isPresent(cfg.mode);
      if (requiredKey === 'targetOutput') return isPresent(cfg.targetGateOutput) || cfg.mode === 'code_trace';
      return false;
    default:
      return false;
  }
}

export class ScenarioContractValidator {
  public static validateLessonContract(input: ScenarioContractInput): ScenarioContractResult {
    const blocks = Array.isArray(input.blocks) ? input.blocks : [];
    const errors: ContractValidationIssue[] = [];
    const warnings: ContractValidationIssue[] = [];

    if (blocks.length === 0) {
      errors.push({
        severity: 'error',
        code: 'EMPTY_BLOCKS',
        path: input.title ? `Урок «${input.title}»: blocks` : 'blocks',
        message: 'Урок не містить жодного етапу (blocks порожній).',
        suggestion: 'Додайте щонайменше 1 блок теорії або завдання.',
      });
      return {
        isValid: false,
        errors,
        warnings,
        issues: [...errors, ...warnings],
      };
    }

    // 1. Zod schema & block_text_marking parity checks -> Critical errors
    const baseValidation = ContentValidator.validateBlocks(blocks);
    for (const iss of baseValidation.issues) {
      errors.push({
        ...iss,
        severity: 'error',
        code: 'SCHEMA_OR_PARITY',
      });
    }

    const blockIds = new Set<string>(
      blocks
        .map((b) => (b && typeof b === 'object' ? (b as UnknownRecord).id : undefined))
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim())
    );

    let practiceCount = 0;
    let hasScaffoldOrExtension = false;
    let hasSyntheticVariability = false;
    const formulaTraces: FormulaTraceEntry[] = [];

    blocks.forEach((rawBlock, idx) => {
      if (!rawBlock || typeof rawBlock !== 'object') return;
      const blk = rawBlock as UnknownRecord;
      const bType = String(blk.type || 'unknown');
      const blockPathPrefix = `Блок #${idx + 1} (${bType})`;

      const extraEngineIdSet = new Set(
        (input.extraEngineIds || []).map((id) => String(id || '').trim().toLowerCase()).filter(Boolean)
      );

      // 2. Engine contract validation (unknown engineId or missing requiredConfigKeys)
      if (typeof blk.engineId === 'string' && blk.engineId.trim().length > 0) {
        const engId = blk.engineId.trim();
        const engIdLower = engId.toLowerCase();
        const adapter = EngineRegistry.getEngine(engId);
        const isKnownExternalGame =
          extraEngineIdSet.has(engIdLower) ||
          isExternalCanvasGameAvailable(engIdLower, input.subjectId);
        const isDeclaredExternalOrOptional = isExternalGameIntent(blk);
        if (!adapter && !isKnownExternalGame) {
          if (isDeclaredExternalOrOptional) {
            warnings.push({
              severity: 'warning',
              code: 'PENDING_EXTERNAL_GAME',
              blockIndex: idx,
              path: `${blockPathPrefix}: engineId`,
              message: `Зовнішня гра «${engId}» ще не додана в папку games/ (очікується games/${engId}/index.html). У навчанні крок тихо пропускатиметься без помилок.`,
              suggestion: `Імпорт дозволено: коли додасте файл гри у games/${engId}/index.html (або окремим .zip), вона активується автоматично.`,
            });
          } else {
            errors.push({
              severity: 'error',
              code: 'UNKNOWN_ENGINE_ID',
              blockIndex: idx,
              path: `${blockPathPrefix}: engineId`,
              message: `Невідомий інтерактивний рушій «${engId}».`,
              suggestion:
                'Оберіть зареєстрований engineId із EngineRegistry, додайте гру в games/ або позначте блок як зовнішню гру (blockRoleTag: "sandbox_game", optional: true).',
            });
          }
        } else if (adapter?.meta?.requiredConfigKeys && adapter.meta.requiredConfigKeys.length > 0) {
          const cfg = getEffectiveEngineConfig(blk);
          const missingKeys = adapter.meta.requiredConfigKeys.filter(
            (key) => !hasEngineConfigKeyOrAlias(engId, key, cfg)
          );
          if (missingKeys.length > 0) {
            errors.push({
              severity: 'error',
              code: 'MISSING_ENGINE_CONFIG_KEYS',
              blockIndex: idx,
              path: `${blockPathPrefix}: engineConfig`,
              message: `Для рушія «${engId}» бракує обов’язкових параметрів: ${missingKeys.join(', ')}.`,
              suggestion: `Додайте ${missingKeys.join(', ')} в engineConfig або застосуйте шаблон конфігу.`,
            });
          }
        }

        if (bType === 'block_interactive_sandbox' && engIdLower === 'sandbox-game-bridge') {
          const cfg = getEffectiveEngineConfig(blk);
          if (Array.isArray(cfg.rounds)) {
            cfg.rounds.forEach((rawRound, rIdx) => {
              const r = rawRound && typeof rawRound === 'object' ? (rawRound as UnknownRecord) : null;
              const opts = r && Array.isArray(r.options) ? r.options : [];
              const cIdx = r ? r.correctIndex : undefined;
              const validIdx =
                typeof cIdx === 'number' &&
                Number.isInteger(cIdx) &&
                cIdx >= 0 &&
                cIdx < opts.length;
              if (!r || opts.length < 2 || !validIdx) {
                errors.push({
                  severity: 'error',
                  code: 'INVALID_SANDBOX_BRIDGE_ROUND',
                  blockIndex: idx,
                  path: `${blockPathPrefix}: rounds[${rIdx}]`,
                  message: `У раунді #${rIdx + 1} для sandbox-game-bridge некоректні options або correctIndex поза межами масиву.`,
                  suggestion: 'Задайте щонайменше 2 варіанти в options[] та цілий correctIndex від 0 до options.length - 1.',
                });
              }
            });
          }
        }
      }

      // 3. Broken theoryRefId -> Critical error
      if (typeof blk.theoryRefId === 'string' && blk.theoryRefId.trim().length > 0) {
        const refId = blk.theoryRefId.trim();
        if (!blockIds.has(refId)) {
          errors.push({
            severity: 'error',
            code: 'BROKEN_THEORY_REF',
            blockIndex: idx,
            path: `${blockPathPrefix}: theoryRefId`,
            message: `Бите посилання theoryRefId: блок з id «${refId}» не знайдено у цьому уроці.`,
            suggestion: 'Вкажіть дійсний id наявного блока теорії/факту або приберіть зайве посилання.',
          });
        }
      }
      if (bType === 'block_recognition_quiz' && Array.isArray(blk.options)) {
        blk.options.forEach((opt: unknown, oIdx: number) => {
          const optRec = opt && typeof opt === 'object' ? (opt as UnknownRecord) : null;
          if (optRec && typeof optRec.theoryRefId === 'string' && optRec.theoryRefId.trim()) {
            const optRef = optRec.theoryRefId.trim();
            if (!blockIds.has(optRef)) {
              errors.push({
                severity: 'error',
                code: 'BROKEN_THEORY_REF',
                blockIndex: idx,
                path: `${blockPathPrefix}: options[${oIdx}].theoryRefId`,
                message: `Бите посилання theoryRefId у варіанті відповіді: «${optRef}» не існує в уроці.`,
                suggestion: 'Перевірте id блока теорії для переходу при помилці.',
              });
            }
          }
        });
      }

      // 4. Practice task answer / check criteria integrity -> Critical error
      if (bType === 'block_recognition_quiz') {
        const opts = Array.isArray(blk.options) ? blk.options : [];
        const hasEmptyOption = opts.some((opt: unknown) => {
          const text =
            typeof opt === 'string'
              ? opt
              : opt && typeof opt === 'object'
              ? (opt as UnknownRecord).text
              : undefined;
          return !String(text || '').trim();
        });
        const hasOptionCorrect = opts.some(
          (opt: unknown) => opt && typeof opt === 'object' && (opt as UnknownRecord).isCorrect === true
        );
        const hasIdx =
          typeof blk.correctIndex === 'number' &&
          Number.isInteger(blk.correctIndex) &&
          blk.correctIndex >= 0 &&
          blk.correctIndex < opts.length;
        const hasIndices =
          Array.isArray(blk.correctIndices) &&
          blk.correctIndices.length > 0 &&
          blk.correctIndices.every(
            (i: unknown) => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < opts.length
          );

        const distractorCount = Array.isArray(blk.distractorSpecs) ? blk.distractorSpecs.length : 0;
        const synthCount = blk.domainGenerator ? 3 : 0;
        if (
          opts.length + distractorCount + synthCount < 2 ||
          hasEmptyOption ||
          (!hasOptionCorrect && !hasIdx && !hasIndices)
        ) {
          errors.push({
            severity: 'error',
            code: 'INVALID_QUIZ_CRITERIA',
            blockIndex: idx,
            path: `${blockPathPrefix}: options / correctIndex`,
            message: 'Тест не має щонайменше 2 заповнених варіантів або правильної відповіді.',
            suggestion: 'Додайте >= 2 непорожніх варіанти й задайте correctIndex або isCorrect: true.',
          });
        }
      } else if (bType === 'block_notebook_task') {
        const genSpecs =
          blk.generatorSpecs && typeof blk.generatorSpecs === 'object'
            ? (blk.generatorSpecs as UnknownRecord)
            : null;
        const hasAnswer =
          (blk.correctAnswer !== undefined && String(blk.correctAnswer).trim() !== '') ||
          (blk.expectedValue !== undefined && String(blk.expectedValue).trim() !== '') ||
          (Array.isArray(blk.answerFields) && blk.answerFields.length > 0) ||
          Boolean(blk.vars && typeof blk.vars === 'object' && Object.keys(blk.vars).length > 0) ||
          Boolean(genSpecs?.answerFormula) ||
          Boolean(blk.domainGenerator) ||
          (Array.isArray(blk.calculationSteps) && blk.calculationSteps.length > 0);
        if (!hasAnswer) {
          errors.push({
            severity: 'error',
            code: 'MISSING_TASK_ANSWER',
            blockIndex: idx,
            path: `${blockPathPrefix}: correctAnswer`,
            message: 'Письмова/числова вправа не містить еталону перевірки (correctAnswer або vars/steps).',
            suggestion: 'Вкажіть correctAnswer, expectedValue, answerFields, vars або calculationSteps.',
          });
        }
      } else if (bType === 'block_boss_challenge') {
        const hasCheck =
          Boolean(typeof blk.engineId === 'string' && blk.engineId.trim()) ||
          (blk.correctAnswer !== undefined && String(blk.correctAnswer).trim() !== '') ||
          (blk.expected !== undefined && String(blk.expected).trim() !== '') ||
          (Array.isArray(blk.answerFields) && blk.answerFields.length > 0) ||
          Boolean(blk.validation) ||
          Boolean(blk.vars && Object.keys(blk.vars).length > 0) ||
          (Array.isArray(blk.calculationSteps) && blk.calculationSteps.length > 0);
        if (!hasCheck) {
          errors.push({
            severity: 'error',
            code: 'MISSING_BOSS_CRITERIA',
            blockIndex: idx,
            path: `${blockPathPrefix}: correctAnswer / engineId`,
            message: 'Підсумковий блок не містить ні критерію відповіді, ні рушія перевірки.',
            suggestion: 'Задайте engineId, answerFields або correctAnswer.',
          });
        }
      } else if (bType === 'block_cloze_fill') {
        const tpl = String(blk.templateText || '');
        if (!/\[\[(?:gap:)?[^\]]+\]\]/.test(tpl)) {
          errors.push({
            severity: 'error',
            code: 'MISSING_CLOZE_GAP',
            blockIndex: idx,
            path: `${blockPathPrefix}: templateText`,
            message: 'У блоці з пропусками відсутній жоден маркер [[gap:відповідь]].',
            suggestion: 'Позначте пропуск у реченні через [[gap:слово]].',
          });
        }
      }

      // 5. Pedagogical quality warnings (NEVER block import)
      const isPractice = isInteractiveTaskBlockType(bType);
      if (isPractice) {
        practiceCount += 1;

        if (blk.difficultyTier === 'scaffold' || blk.difficultyTier === 'extension') {
          hasScaffoldOrExtension = true;
        }
        if (
          (blk.vars && Object.keys(blk.vars).length > 0) ||
          blk.difficultyProfiles ||
          (Array.isArray(blk.taskPool) && blk.taskPool.length > 1) ||
          blk.domainGenerator ||
          blk.generatorSpecs
        ) {
          hasSyntheticVariability = true;
        }

        if (!blk.conceptId || !String(blk.conceptId).trim()) {
          warnings.push({
            severity: 'warning',
            code: 'MISSING_CONCEPT_ID',
            blockIndex: idx,
            path: `${blockPathPrefix}: conceptId`,
            message: 'Відсутній conceptId — карта майстерності та ZPD менш точно відстежуватимуть поняття.',
            suggestion: 'Додайте концепт, наприклад conceptId: "math.fractions.add".',
          });
        }

        if (!hasAnyHint(blk) && !hasDiagnosticTraps(blk)) {
          warnings.push({
            severity: 'warning',
            code: 'MISSING_HINT_OR_TRAP',
            blockIndex: idx,
            path: `${blockPathPrefix}: hint / diagnosticTraps`,
            message: 'У вправі немає ані підказки (hint), ані діагностичних пасток (diagnosticTraps).',
            suggestion: 'Додайте коротку підказку або типову оману для м’якого зворотного зв’язку.',
          });
        }

        if (
          bType === 'block_notebook_task' ||
          bType === 'block_boss_challenge' ||
          bType === 'block_logic_review'
        ) {
          const rawExpected = String(
            blk.correctAnswer ?? blk.expectedValue ?? blk.expected ?? blk.followUpAnswer ?? ''
          ).trim();
          const hasDynamicVarTemplate = /\{\{[^}]+\}\}/.test(rawExpected);
          const hasExplicitAnswerMeta =
            Boolean(blk.answerMode) ||
            (Array.isArray(blk.answerFields) && blk.answerFields.length > 0) ||
            Boolean(blk.answerFormatHint);
          if (rawExpected && !hasDynamicVarTemplate && !hasExplicitAnswerMeta) {
            if (/;|\s+(?:і|та)\s+|^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/i.test(rawExpected)) {
              warnings.push({
                severity: 'warning',
                code: 'AMBIGUOUS_MULTI_ANSWER_FORMAT',
                blockIndex: idx,
                path: `${blockPathPrefix}: answerMode / answerFields`,
                message: 'Очікувана відповідь містить кілька значень, але не задано answerMode, answerFields або answerFormatHint.',
                suggestion: 'Додайте answerMode: "multi_field", answerFields[] або answerFormatHint (напр., «Два числа через кому: 30, 60»).',
              });
            } else if (/=/.test(rawExpected)) {
              warnings.push({
                severity: 'warning',
                code: 'UNSPECIFIED_EQUATION_FORMAT',
                blockIndex: idx,
                path: `${blockPathPrefix}: answerMode`,
                message: 'Очікувана відповідь містить знак «=» (рівняння), але не вказано answerMode: "equation" або answerFormatHint.',
                suggestion: 'Додайте answerMode: "equation" та expressionCheck або answerFormatHint.',
              });
            }
          }
          if (
            rawExpected &&
            !hasDynamicVarTemplate &&
            rawExpected.includes('°') &&
            !blk.unitPolicy &&
            !blk.unit &&
            !blk.answerUnit &&
            !blk.answerFormatHint
          ) {
            warnings.push({
              severity: 'warning',
              code: 'UNSPECIFIED_UNIT_POLICY',
              blockIndex: idx,
              path: `${blockPathPrefix}: unitPolicy`,
              message: 'Очікувана відповідь містить символ «°», але не задано unitPolicy чи answerUnit.',
              suggestion: 'Уточніть unitPolicy ("template_outside" | "optional_strip" | "required_inline") та answerUnit: "°".',
            });
          }
        }
      }

      if (isBlockOverloadedForAutoMicro(blk)) {
        warnings.push({
          severity: 'warning',
          code: 'OVERLOADED_THEORY_BLOCK',
          blockIndex: idx,
          path: `${blockPathPrefix}: microSummary`,
          message: 'Великий теоретичний блок (> 250 символів або кілька схем) без microSummary чи microEligible: false.',
          suggestion: 'Додайте стислий microSummary (1–2 тези) або встановіть microEligible: false.',
        });
      }
      // 5b. Generative formula & answer trace verification
      const genCheck = verifyGenerativeBlock(blk, { blockPathPrefix });
      if (genCheck.hasGenerativeSpec) {
        genCheck.errors.forEach((ge) => {
          errors.push({
            severity: 'error',
            code: ge.code,
            blockIndex: idx,
            path: ge.path,
            message: ge.message,
            suggestion: ge.suggestion,
          });
        });
        genCheck.warnings.forEach((gw) => {
          warnings.push({
            severity: 'warning',
            code: gw.code,
            blockIndex: idx,
            path: gw.path,
            message: gw.message,
            suggestion: gw.suggestion,
          });
        });
        if (genCheck.formulaTraceLines.length > 0) {
          formulaTraces.push({
            blockIndex: idx,
            blockId: String(blk.id || `block_${idx + 1}`),
            title: typeof blk.title === 'string' ? blk.title : undefined,
            lines: genCheck.formulaTraceLines,
          });
        }
      }
    });

    if (practiceCount > 0 && !hasScaffoldOrExtension && !hasSyntheticVariability) {
      warnings.push({
        severity: 'warning',
        code: 'NO_DIFFERENTIATION',
        path: input.title ? `Урок «${input.title}»: диференціація` : 'lesson: differentiation',
        message: 'У розділі немає жодного кроку scaffold/extension та не задані vars/taskPool для авто-синтезу рівнів.',
        suggestion: 'Позначте одну вправу як scaffold/extension або додайте параметричні vars.',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      issues: [...errors, ...warnings],
      formulaTraces: formulaTraces.length > 0 ? formulaTraces : undefined,
    };
  }
}

/**
 * Reference Combine v3 Smoke Polygon Lesson:
 * exercises every canonical role tag (`theory`, `practice_task`, `engine_module`, `sandbox_game`),
 * parametric `vars` + `difficultyProfiles`, `microEligible` / `microSummary`, `theoryRefId`, and humanities cloze.
 */
export function buildCombineSmokeLesson(): {
  id: string;
  title: string;
  subjectId: string;
  gradeId: string;
  estimatedMinutes: number;
  teacherHook: string;
  familyMission: string;
  blocks: StoryBlock[];
} {
  return {
    id: 'combine-v3-smoke-polygon',
    title: 'Еталонний полігон комбайна: Площа, Рух і Мовні опори',
    subjectId: 'math',
    gradeId: 'grade-05',
    estimatedMinutes: 15,
    teacherHook: 'Порівняйте, як однакова схема мислення працює і в геометрії, і в мові.',
    familyMission: 'Виміряйте площу прямокутного столу вдома та запишіть формулу.',
    blocks: [
      {
        id: 'smoke_anchor_1',
        type: 'block_anchor_fact',
        blockRoleTag: 'theory',
        microEligible: true,
        headline: 'Площа як сітка плиток',
        contentSummary: 'Прямокутник шириною a і довжиною b вміщує рівно a · b одиничних квадратів.',
        microSummary: 'Площа прямокутника S = a · b — кількість одиничних плиток у сітці.',
        associativeHook: 'Уяви підлогу, встелену квадратними плитками в ряди!',
        locationLabel: 'Образ-якір',
        conceptId: 'math.rect_area',
        conceptLabel: 'Площа прямокутника',
      } as StoryBlock,
      {
        id: 'smoke_theory_rect',
        type: 'block_theory_rule',
        blockRoleTag: 'theory',
        microEligible: true,
        title: 'Формула площі прямокутника',
        ruleSummary: 'Щоб знайти площу прямокутника, помножте його довжину на ширину в однакових одиницях.',
        microSummary: 'S = a · b (довжина × ширина в однакових одиницях).',
        associativeHook: 'Довжина × Ширина = Площа.',
        formulaText: '$S = a \\cdot b$',
        stepByStepBreakdown: ['Перевірте однакові одиниці виміру.', 'Помножте a на b.'],
        conceptId: 'math.rect_area',
        conceptLabel: 'Площа прямокутника',
      } as StoryBlock,
      {
        id: 'smoke_practice_vars',
        type: 'block_notebook_task',
        blockRoleTag: 'practice_task',
        title: 'Розрахунок площі ділянки',
        notebookPrompt: 'Довжина майданчика {{a}} м, ширина {{b}} м. Знайдіть площу S у м².',
        correctAnswer: '{{ans}}',
        unit: 'м²',
        hint: 'Помножте довжину на ширину за формулою S = a · b.',
        theoryRefId: 'smoke_theory_rect',
        conceptId: 'math.rect_area',
        conceptLabel: 'Площа прямокутника',
        difficultyTier: 'core',
        vars: {
          a: 'randInt(4, 8)',
          b: 'randInt(3, 6)',
          ans: 'a * b',
        },
        difficultyProfiles: {
          scaffold: {
            vars: { a: 'pick(4, 5)', b: 'pick(2, 3)', ans: 'a * b' },
          },
          extension: {
            vars: { a: 'randInt(11, 15)', b: 'randInt(7, 9)', ans: 'a * b' },
          },
        },
        diagnosticTraps: [
          {
            matchAnswer: '{{= (a + b) * 2}}',
            misconceptionTag: 'perimeter_instead_of_area',
            diagnosticFeedback: 'Ви знайшли периметр замість площі. Для площі потрібно перемножити сторони.',
          },
        ],
        reward: { wood: 25, stone: 10, energy: 15 },
      } as StoryBlock,
      {
        id: 'smoke_humanities_cloze',
        type: 'block_cloze_fill',
        blockRoleTag: 'practice_task',
        title: 'Словникова точність формулювання',
        prompt: 'Доповніть правило правильним терміном:',
        templateText: 'Величина частини площини всередині замкненої фігури називається [[gap:площею]].',
        wordBank: ['площею'],
        distractors: ['периметром', 'масою'],
        inputMode: 'hybrid',
        hint: 'Периметр вимірює контур, а внутрішній простір — інша величина.',
        theoryRefId: 'smoke_theory_rect',
        conceptId: 'math.rect_area.term',
        difficultyTier: 'scaffold',
        taskPool: [
          {
            templateText: 'Величина частини площини всередині замкненої фігури називається [[gap:площею]].',
            distractors: ['периметром', 'масою'],
          },
          {
            templateText: 'Одиницею площі зі стороною 1 метр є квадратний [[gap:метр]].',
            distractors: ['сантиметр', 'літр'],
          },
        ],
      } as StoryBlock,
      {
        id: 'smoke_engine_motion',
        type: 'block_interactive_sandbox',
        blockRoleTag: 'engine_module',
        title: 'Симулятор зустрічного руху',
        engineId: 'motion-kinematics-lab',
        instruction: 'Доберіть швидкість, щоб об’єкти зустрілися в заданому часі.',
        theoryRefId: 'smoke_theory_rect',
        conceptId: 'math.kinematics.meeting',
        difficultyTier: 'core',
        copilotAdvice: 'Швидкість зближення дорівнює сумі швидкостей.',
        config: {
          mode: 'meeting',
          distanceKm: 120,
          speedA: 40,
          targetTimeH: 2,
          tolerance: 2,
        },
        engineConfig: {
          mode: 'meeting',
          distanceKm: 120,
          speedA: 40,
          targetTimeH: 2,
          tolerance: 2,
        },
      } as StoryBlock,
      {
        id: 'smoke_sandbox_game',
        type: 'block_interactive_sandbox',
        blockRoleTag: 'sandbox_game',
        sandboxPalette: 'combine_theme',
        title: 'Міні-гра швидкої перевірки',
        engineId: 'sandbox-game-bridge',
        instruction: 'Розподіліть величини на периметр і площу у щадній палітрі.',
        theoryRefId: 'smoke_theory_rect',
        conceptId: 'math.rect_area.game',
        difficultyTier: 'extension',
        copilotAdvice: 'Порівнюйте одиниці: см — довжина, см² — площа.',
        config: {
          title: 'Сортувальник вимірів',
          topicPayload: {
            topicTitle: 'Площа vs Периметр',
            items: [
              { id: 'i1', text: '24 м²', group: 'area' },
              { id: 'i2', text: '20 м', group: 'perimeter' },
            ],
          },
        },
        engineConfig: {
          title: 'Сортувальник вимірів',
          topicPayload: {
            topicTitle: 'Площа vs Периметр',
            items: [
              { id: 'i1', text: '24 м²', group: 'area' },
              { id: 'i2', text: '20 м', group: 'perimeter' },
            ],
          },
        },
      } as StoryBlock,
    ],
  };
}
