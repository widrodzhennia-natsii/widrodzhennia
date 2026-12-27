import {
  AnswerFieldSpec,
  AnswerMode,
  AnswerOrderMode,
  BlueprintCalculationStep,
  StoryBlock,
} from '../../core/contracts/campaign.contract';
import { Blueprint } from '../../core/contracts/blueprint.schema';
import { BlockSharedMeta } from './blockNarrativeMapper';
import { asRecord, extractTextField, UnknownRecord } from './yamlFieldExtractors';

interface RewardBundle {
  wood: number;
  stone: number;
  energy: number;
}
type TaskUnitPolicy = 'template_outside' | 'optional_strip' | 'required_inline';
type QuizOptionItem =
  | string
  | {
      text: string;
      isCorrect?: boolean;
      feedbackSuccess?: string;
      feedbackFail?: string;
      misconceptionTag?: string;
      diagnosticFeedback?: string;
    };

const SANDBOX_DIRECT_KEYS = [
  'targetNumber', 'targetValue', 'targetSum', 'initialTens', 'initialOnes',
  'initialValue', 'allowDecimals', 'leftConstant', 'unknownValue', 'unitLabel',
  'scaleType', 'min', 'max', 'step', 'unit', 'targetHour', 'targetMinute',
  'initialHour', 'initialMinute', 'hideDigital', 'baskets', 'items', 'steps', 'order',
  'startNumber', 'addend', 'targetNumerator', 'targetDenominator',
  'targetAngle', 'toleranceDegrees', 'correctAngle', 'correctPower',
  'tolerance', 'toleranceMeters', 'distanceMeters', 'targetDistanceMeters',
  'targetDistance', 'gravity', 'windSpeedMs', 'airDragCoeff', 'maxAttempts',
  'themePreset', 'launcherLabel', 'targetLabel', 'projectileSymbol', 'targetSymbol',
  'stages', 'targets', 'successMessage', 'failureMessage', 'undershootMessage',
  'overshootMessage', 'targetPoint', 'obstacles', 'itemType', 'mode', 'title',
  'scale', 'difficulty', 'targetNotes', 'beats', 'targetPattern', 'tempoBpm', 'noteDurationSec',
  'timeSignature', 'strictSequential', 'targetColor', 'availablePigments', 'targetHorizon',
  'targetVanishing', 'targetLightAngle', 'toleranceAngle',
];

function asOptStr(val: unknown): string | undefined {
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

function asReward(val: unknown, fallback: RewardBundle): RewardBundle {
  const rec = asRecord(val);
  if (!rec) return fallback;
  return {
    wood: typeof rec.wood === 'number' && Number.isFinite(rec.wood) ? rec.wood : fallback.wood,
    stone: typeof rec.stone === 'number' && Number.isFinite(rec.stone) ? rec.stone : fallback.stone,
    energy: typeof rec.energy === 'number' && Number.isFinite(rec.energy) ? rec.energy : fallback.energy,
  };
}

function asScalarAnswer(val: unknown): string | number | undefined {
  if (typeof val === 'string' || typeof val === 'number') return val;
  return undefined;
}

function extractCalculationSteps(
  raw: UnknownRecord,
  bpRec: UnknownRecord | null
): { steps?: BlueprintCalculationStep[]; fallbackHint?: string } {
  const source = Array.isArray(raw.calculationSteps)
    ? raw.calculationSteps
    : Array.isArray(bpRec?.calculationSteps)
    ? bpRec.calculationSteps
    : null;
  if (!source || source.length === 0) return {};

  const steps: BlueprintCalculationStep[] = [];
  const proseNotes: string[] = [];

  source.forEach((entry: unknown, idx: number) => {
    if (typeof entry === 'string') {
      const trimmed = entry.trim();
      if (trimmed) proseNotes.push(trimmed);
      return;
    }
    const rec = asRecord(entry);
    if (!rec) return;
    const promptVal = asOptStr(rec.prompt ?? rec.question ?? rec.instruction);
    const answerVal = asScalarAnswer(rec.correctAnswer ?? rec.expected ?? rec.answer);
    const labelVal = asOptStr(rec.label ?? rec.title ?? rec.name) || `Крок ${idx + 1}`;
    const fieldKeyVal = asOptStr(rec.fieldKey ?? rec.key ?? rec.id) || `step_${idx + 1}`;

    if (!promptVal || answerVal === undefined || (typeof answerVal === 'string' && !answerVal.trim())) {
      if (promptVal) proseNotes.push(promptVal);
      else if (labelVal && labelVal !== `Крок ${idx + 1}`) proseNotes.push(labelVal);
      return;
    }

    const mode =
      rec.answerMode === 'value' ||
      rec.answerMode === 'multi_field' ||
      rec.answerMode === 'expression' ||
      rec.answerMode === 'equation'
        ? (rec.answerMode as AnswerMode)
        : undefined;
    const unitPol =
      rec.unitPolicy === 'template_outside' ||
      rec.unitPolicy === 'optional_strip' ||
      rec.unitPolicy === 'required_inline'
        ? (rec.unitPolicy as TaskUnitPolicy)
        : undefined;

    steps.push({
      id: asOptStr(rec.id),
      fieldKey: fieldKeyVal,
      label: labelVal,
      prompt: promptVal,
      correctAnswer: answerVal,
      unit: asOptStr(rec.unit),
      unitPolicy: unitPol,
      inputPlaceholder: asOptStr(rec.inputPlaceholder),
      answerMode: mode,
      answerFormatHint: asOptStr(rec.answerFormatHint),
      expressionCheck: (asRecord(rec.expressionCheck) ?? undefined) as BlueprintCalculationStep['expressionCheck'],
      hint: asOptStr(rec.hint),
    });
  });

  return {
    steps: steps.length > 0 ? steps : undefined,
    fallbackHint: proseNotes.length > 0 ? proseNotes.join(' ') : undefined,
  };
}

function extractAnswerFormatMeta(raw: UnknownRecord) {
  const answerFields = Array.isArray(raw.answerFields)
    ? raw.answerFields
        .map((rawField: unknown, idx: number): AnswerFieldSpec | null => {
          const f = asRecord(rawField);
          if (!f) return null;
          const expectedRaw = f.expected ?? f.correctAnswer ?? f.value;
          const expected = asScalarAnswer(expectedRaw);
          if (expected === undefined || String(expected).trim() === '') {
            return null;
          }
          const unitPolicy: TaskUnitPolicy | undefined =
            f.unitPolicy === 'template_outside' ||
            f.unitPolicy === 'optional_strip' ||
            f.unitPolicy === 'required_inline'
              ? f.unitPolicy
              : undefined;
          const kind: AnswerFieldSpec['kind'] =
            f.kind === 'number' ||
            f.kind === 'decimal' ||
            f.kind === 'fraction' ||
            f.kind === 'expression' ||
            f.kind === 'equation' ||
            f.kind === 'text'
              ? f.kind
              : undefined;
          return {
            id: String(f.id || `field_${idx + 1}`),
            label: f.label ? String(f.label) : undefined,
            placeholder: f.placeholder ? String(f.placeholder) : undefined,
            unit: f.unit ? String(f.unit) : undefined,
            unitPolicy,
            expected,
            kind,
          };
        })
        .filter((f): f is AnswerFieldSpec => f !== null)
    : undefined;

  const answerMode: AnswerMode | undefined =
    raw.answerMode === 'value' ||
    raw.answerMode === 'multi_field' ||
    raw.answerMode === 'expression' ||
    raw.answerMode === 'equation'
      ? raw.answerMode
      : undefined;

  const unitPolicy: TaskUnitPolicy | undefined =
    raw.unitPolicy === 'template_outside' ||
    raw.unitPolicy === 'optional_strip' ||
    raw.unitPolicy === 'required_inline'
      ? raw.unitPolicy
      : undefined;

  const answerOrder: AnswerOrderMode | undefined =
    raw.answerOrder === 'ordered' || raw.answerOrder === 'unordered'
      ? raw.answerOrder
      : undefined;

  const answerUnit = Array.isArray(raw.answerUnit)
    ? raw.answerUnit.map((u: unknown) => String(u).trim()).filter(Boolean)
    : typeof raw.answerUnit === 'string' && raw.answerUnit.trim()
    ? raw.answerUnit.trim()
    : undefined;

  const exprCheckRaw = asRecord(raw.expressionCheck);
  const expressionCheck = exprCheckRaw
    ? {
        variables: Array.isArray(exprCheckRaw.variables)
          ? exprCheckRaw.variables.map((v: unknown) => String(v).trim()).filter(Boolean)
          : undefined,
        allowEquivalentForms:
          typeof exprCheckRaw.allowEquivalentForms === 'boolean'
            ? exprCheckRaw.allowEquivalentForms
            : undefined,
        requireVariables:
          typeof exprCheckRaw.requireVariables === 'boolean'
            ? exprCheckRaw.requireVariables
            : undefined,
      }
    : undefined;

  return {
    ...(answerMode ? { answerMode } : {}),
    ...(typeof raw.answerFormatHint === 'string' && raw.answerFormatHint.trim()
      ? { answerFormatHint: raw.answerFormatHint.trim() }
      : {}),
    ...(typeof raw.inputPlaceholder === 'string' && raw.inputPlaceholder.trim()
      ? { inputPlaceholder: raw.inputPlaceholder.trim() }
      : {}),
    ...(answerUnit !== undefined ? { answerUnit } : {}),
    ...(unitPolicy ? { unitPolicy } : {}),
    ...(answerFields && answerFields.length > 0 ? { answerFields } : {}),
    ...(answerOrder ? { answerOrder } : {}),
    ...(expressionCheck ? { expressionCheck } : {}),
  };
}

export function mapTaskOrInteractiveBlock(
  blockType: string,
  raw: UnknownRecord,
  meta: BlockSharedMeta
): StoryBlock | null {
  const { blockId, hints, copilotAdvice, codeSnippet, codeLanguage } = meta;
  const answerFormatMeta = extractAnswerFormatMeta(raw);

  if (blockType === 'block_interactive_sandbox') {
    const mergedConfig: UnknownRecord = {
      ...(asRecord(raw.params) || {}),
      ...(asRecord(raw.settings) || {}),
      ...(asRecord(raw.props) || {}),
      ...(asRecord(raw.config) || {}),
      ...(asRecord(raw.engineConfig) || {}),
    };
    for (const k of SANDBOX_DIRECT_KEYS) {
      if (raw[k] !== undefined && mergedConfig[k] === undefined) {
        mergedConfig[k] = raw[k];
      }
    }
    if (mergedConfig.targetValue !== undefined && mergedConfig.targetSum === undefined) {
      mergedConfig.targetSum = mergedConfig.targetValue;
    }
    if (mergedConfig.targetNumber !== undefined && mergedConfig.targetSum === undefined) {
      mergedConfig.targetSum = mergedConfig.targetNumber;
    }

    type SandboxBlock = Extract<StoryBlock, { type: 'block_interactive_sandbox' | 'sandbox' }>;
    const reactionZones = Array.isArray(raw.reactionZones)
      ? (raw.reactionZones as SandboxBlock['reactionZones'])
      : undefined;
    if (reactionZones && !mergedConfig.reactionZones) {
      mergedConfig.reactionZones = reactionZones;
    }

    const storyContext = (asRecord(raw.storyContext) ||
      asRecord(mergedConfig.storyContext)) as SandboxBlock['storyContext'] | undefined;
    const rawTasks = (Array.isArray(raw.tasks)
      ? raw.tasks
      : Array.isArray(raw.levels)
      ? raw.levels
      : Array.isArray(mergedConfig.tasks)
      ? mergedConfig.tasks
      : undefined) as SandboxBlock['tasks'];
    const completionMode: SandboxBlock['completionMode'] =
      raw.completionMode === 'auto_advance' || raw.completionMode === 'freeze_confirm'
        ? raw.completionMode
        : mergedConfig.completionMode === 'auto_advance' || mergedConfig.completionMode === 'freeze_confirm'
        ? mergedConfig.completionMode
        : undefined;

    if (storyContext && !mergedConfig.storyContext) mergedConfig.storyContext = storyContext;
    if (rawTasks && !mergedConfig.tasks) mergedConfig.tasks = rawTasks;
    if (completionMode && !mergedConfig.completionMode) mergedConfig.completionMode = completionMode;

    return {
      type: 'block_interactive_sandbox',
      id: blockId,
      title: asOptStr(raw.title),
      engineId: String(raw.engineId || raw.engine || raw.simulator || 'balance-physics'),
      instruction:
        extractTextField(raw.instruction ?? raw.prompt ?? raw.text ?? mergedConfig.instruction) ||
        'Експериментуйте у симуляторі!',
      config: mergedConfig,
      engineConfig: mergedConfig,
      ...(storyContext ? { storyContext } : {}),
      ...(rawTasks ? { tasks: rawTasks } : {}),
      ...(completionMode ? { completionMode } : {}),
      reactionZones,
      hints,
      copilotAdvice,
    };
  }

  if (blockType === 'block_recognition_quiz') {
    const rawOptionsCandidate = raw.options ?? raw.choices ?? raw.answers ?? raw.variants;
    const rawOptions = Array.isArray(rawOptionsCandidate) ? rawOptionsCandidate : [];
    const parsedOpts: QuizOptionItem[] = [];
    const correctIndices: number[] = [];
    let correctIdx: number | null =
      raw.correctIndex !== undefined && raw.correctIndex !== null && raw.correctIndex !== ''
        ? Number(raw.correctIndex)
        : raw.answerIndex !== undefined && raw.answerIndex !== null && raw.answerIndex !== ''
        ? Number(raw.answerIndex)
        : null;
    if (correctIdx !== null && (!Number.isInteger(correctIdx) || correctIdx < 0)) {
      correctIdx = null;
    }
    let feedbackExplanation = String(raw.explanation || raw.feedbackSuccess || '');

    rawOptions.forEach((rawOpt: unknown, oIdx: number) => {
      if (typeof rawOpt === 'string' || typeof rawOpt === 'number') {
        parsedOpts.push(String(rawOpt));
      } else {
        const opt = asRecord(rawOpt);
        if (!opt) return;
        const textVal = String(opt.text || opt.label || opt.value || opt.title || `Варіант ${oIdx + 1}`);
        const isTrue = opt.isCorrect === true || opt.isCorrect === 'true' || opt.correct === true;
        if (
          opt.feedbackFail ||
          opt.feedbackSuccess ||
          opt.isCorrect !== undefined ||
          opt.misconceptionTag ||
          opt.diagnosticFeedback
        ) {
          parsedOpts.push({
            text: textVal,
            isCorrect: isTrue,
            feedbackSuccess: opt.feedbackSuccess ? String(opt.feedbackSuccess) : undefined,
            feedbackFail: opt.feedbackFail ? String(opt.feedbackFail) : undefined,
            misconceptionTag: opt.misconceptionTag ? String(opt.misconceptionTag) : undefined,
            diagnosticFeedback: opt.diagnosticFeedback ? String(opt.diagnosticFeedback) : undefined,
          });
        } else {
          parsedOpts.push(textVal);
        }
        if (isTrue) {
          if (correctIdx === null) correctIdx = oIdx;
          correctIndices.push(oIdx);
          if (opt.feedbackSuccess && !feedbackExplanation) feedbackExplanation = String(opt.feedbackSuccess);
        }
      }
    });

    const hasDynamicDistractors =
      (Array.isArray(raw.distractorSpecs) && raw.distractorSpecs.length > 0) ||
      Boolean(raw.domainGenerator);
    const finalOpts =
      parsedOpts.length >= 2
        ? parsedOpts
        : parsedOpts.length === 1
        ? hasDynamicDistractors
          ? parsedOpts
          : [...parsedOpts, 'Інший варіант']
        : ['Так', 'Ні'];

    let unresolvedQuizAnswer: string | number | undefined;
    if (correctIdx === null) {
      const expectedRaw = raw.correctAnswer ?? raw.answer ?? raw.correct ?? raw.expected;
      if (typeof expectedRaw === 'number' && expectedRaw >= 0 && expectedRaw < finalOpts.length) {
        correctIdx = expectedRaw;
      } else if (expectedRaw !== undefined && expectedRaw !== null) {
        const targetStr = String(expectedRaw).trim().toLowerCase();
        const matchedIdx = finalOpts.findIndex((o) => {
          const label = typeof o === 'string' ? o : o.text;
          return label.trim().toLowerCase() === targetStr;
        });
        if (matchedIdx !== -1) {
          correctIdx = matchedIdx;
        } else if (String(expectedRaw).trim() !== '') {
          unresolvedQuizAnswer =
            typeof expectedRaw === 'number' ? expectedRaw : String(expectedRaw);
        }
      }
    }

    const safeCorrectIdx =
      correctIdx !== null && correctIdx >= 0 && correctIdx < finalOpts.length ? correctIdx : 0;

    return {
      type: 'block_recognition_quiz',
      id: blockId,
      question:
        extractTextField(raw.question ?? raw.prompt ?? raw.title ?? raw.text) ||
        'Оберіть правильну відповідь:',
      options: finalOpts,
      correctIndex: safeCorrectIdx,
      ...(unresolvedQuizAnswer !== undefined ? { correctAnswer: unresolvedQuizAnswer } : {}),
      correctIndices:
        correctIndices.length > 1
          ? correctIndices
          : Array.isArray(raw.correctIndices)
          ? raw.correctIndices.map(Number)
          : undefined,
      multiSelect: Boolean(raw.multiSelect || correctIndices.length > 1),
      explanation: String(feedbackExplanation || 'Вірно! Розрахунок точний.'),
      feedbackSuccess: asOptStr(raw.feedbackSuccess),
      feedbackFail: asOptStr(raw.feedbackFail),
      codeSnippet,
      codeLanguage,
      blueprintId: asOptStr(raw.blueprintId ?? raw.blueprintRef),
      blueprint: asRecord(raw.blueprint) ?? undefined,
      geometry: asRecord(raw.geometry) ?? undefined,
      hints,
      copilotAdvice,
    };
  }

  if (blockType === 'block_notebook_task') {
    const ans = raw.correctAnswer ?? raw.expectedValue ?? raw.expected ?? raw.answer ?? raw.solution;
    const promptVal = extractTextField(
      raw.notebookPrompt ??
        raw.notebook_prompt ??
        raw.prompt ??
        raw.question ??
        raw.task ??
        raw.problem ??
        raw.instruction ??
        raw.description ??
        raw.text ??
        raw.body
    );
    const bpMode =
      raw.blueprintMode === 'progressive' ||
      raw.blueprintMode === 'reference' ||
      raw.blueprintMode === 'audit'
        ? raw.blueprintMode
        : undefined;
    const bpRec = asRecord(raw.blueprint);
    const calcExtracted = extractCalculationSteps(raw, bpRec);
    return {
      type: 'block_notebook_task',
      id: blockId,
      title: String(raw.title || raw.headline || 'Практичне завдання'),
      notebookPrompt: promptVal || 'Виконайте обчислення та введіть відповідь.',
      scaffoldTemplate: asOptStr(raw.scaffoldTemplate ?? raw.template),
      inputFieldKey: asOptStr(raw.inputFieldKey),
      expectedValue: asScalarAnswer(raw.expectedValue),
      unit: asOptStr(raw.unit),
      correctAnswer: asScalarAnswer(ans) ?? '',
      answerTolerance:
        raw.answerTolerance !== undefined && Number.isFinite(Number(raw.answerTolerance))
          ? Math.max(0, Number(raw.answerTolerance))
          : undefined,
      hint: asOptStr(raw.hint) || (hints && hints[0]?.explanation) || calcExtracted.fallbackHint || undefined,
      hints,
      blueprintId: asOptStr(raw.blueprintId ?? raw.blueprintRef),
      blueprint: (bpRec ?? undefined) as Blueprint | undefined,
      geometry: asRecord(raw.geometry) ?? undefined,
      blueprintMode: bpMode,
      targetField: asOptStr(raw.targetField),
      calculationSteps: calcExtracted.steps,
      codeSnippet,
      codeLanguage,
      copilotAdvice,
      ...answerFormatMeta,
      reward: asReward(raw.reward, { wood: 25, stone: 10, energy: 15 }),
    };
  }

  if (blockType === 'block_boss_challenge') {
    const mergedEngineCfg: UnknownRecord = {
      ...(asRecord(raw.params) || {}),
      ...(asRecord(raw.config) || {}),
      ...(asRecord(raw.engineConfig) || {}),
    };
    const validationObj = asRecord(raw.validation);
    const ans = raw.correctAnswer ?? raw.expected ?? raw.answer ?? validationObj?.expected;
    const promptVal = extractTextField(
      raw.notebookPrompt ?? raw.notebook_prompt ?? raw.instruction ?? raw.prompt ?? raw.question ?? raw.task ?? raw.text ?? raw.body
    );
    type BossBlock = Extract<StoryBlock, { type: 'block_boss_challenge' }>;
    const reactionZones = Array.isArray(raw.reactionZones)
      ? (raw.reactionZones as BossBlock['reactionZones'])
      : undefined;
    if (reactionZones && !mergedEngineCfg.reactionZones) {
      mergedEngineCfg.reactionZones = reactionZones;
    }
    const bpMode =
      raw.blueprintMode === 'progressive' ||
      raw.blueprintMode === 'reference' ||
      raw.blueprintMode === 'audit'
        ? raw.blueprintMode
        : undefined;
    const bossBpRec = asRecord(raw.blueprint);
    const bossCalcExtracted = extractCalculationSteps(raw, bossBpRec);
    return {
      type: 'block_boss_challenge',
      id: blockId,
      title: String(raw.title || raw.headline || 'Підсумкове практичне завдання'),
      contextStory: extractTextField(raw.contextStory ?? raw.description ?? raw.story) || undefined,
      notebookPrompt: promptVal || 'Виконайте розрахунок або дію у симуляторі',
      instruction: asOptStr(raw.instruction),
      engineId: asOptStr(raw.engineId ?? raw.engine ?? raw.simulator),
      engineConfig: mergedEngineCfg,
      validation: (validationObj ?? undefined) as BossBlock['validation'],
      expected: asScalarAnswer(raw.expected),
      unit: asOptStr(raw.unit),
      correctAnswer: asScalarAnswer(ans),
      answerTolerance:
        raw.answerTolerance !== undefined && Number.isFinite(Number(raw.answerTolerance))
          ? Math.max(0, Number(raw.answerTolerance))
          : undefined,
      hint:
        asOptStr(raw.hint) ||
        (hints && hints[0]?.explanation) ||
        bossCalcExtracted.fallbackHint ||
        undefined,
      hints,
      blueprintId: asOptStr(raw.blueprintId ?? raw.blueprintRef),
      blueprint: (bossBpRec ?? undefined) as Blueprint | undefined,
      geometry: asRecord(raw.geometry) ?? undefined,
      blueprintMode: bpMode,
      targetField: asOptStr(raw.targetField),
      calculationSteps: bossCalcExtracted.steps,
      codeSnippet,
      codeLanguage,
      copilotAdvice,
      reactionZones,
      ...answerFormatMeta,
      reward: asReward(raw.reward, { wood: 40, stone: 20, energy: 25 }),
    };
  }

  if (blockType === 'block_text_marking') {
    type TextMarkingBlock = Extract<StoryBlock, { type: 'block_text_marking' }>;
    const sentenceVal = extractTextField(raw.sentence ?? raw.text ?? raw.content) || 'Речення для розбору.';
    const promptVal =
      extractTextField(raw.prompt ?? raw.instruction ?? raw.question) ||
      'Позначте потрібні елементи у реченні.';
    const tools = Array.isArray(raw.availableTools)
      ? raw.availableTools.map((t: unknown) => String(t).trim()).filter(Boolean)
      : ['subj', 'pred'];
    return {
      type: 'block_text_marking',
      id: blockId,
      title: raw.title ? String(raw.title) : 'Аналітичний розбір тексту',
      prompt: promptVal,
      sentence: sentenceVal,
      availableTools: tools.length > 0 ? tools : ['subj', 'pred'],
      toleranceMode: raw.toleranceMode === 'partial' ? 'partial' : 'exact',
      targetTokens: Array.isArray(raw.targetTokens)
        ? (raw.targetTokens as TextMarkingBlock['targetTokens'])
        : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: asReward(raw.reward, { wood: 20, stone: 10, energy: 15 }),
    };
  }

  if (blockType === 'block_logic_review') {
    const scenarioPrompt =
      extractTextField(raw.scenarioPrompt ?? raw.prompt ?? raw.text ?? raw.question) ||
      'Перевірте креслення та твердження на коректність.';

    const normalizeVerdictId = (val: unknown): 'already_solved' | 'error_found' | 'missing_data' | null => {
      const s = String(val ?? '').trim().toLowerCase();
      if (s === 'already_solved' || s === 'solved' || s === 'correct' || s === 'valid' || s === 'ok') {
        return 'already_solved';
      }
      if (
        s === 'missing_data' ||
        s === 'insufficient_data' ||
        s === 'insufficient' ||
        s === 'not_enough_data' ||
        s === 'missing'
      ) {
        return 'missing_data';
      }
      if (
        s === 'error_found' ||
        s === 'error' ||
        s === 'wrong' ||
        s === 'invalid' ||
        s === 'mistake' ||
        s === 'incorrect'
      ) {
        return 'error_found';
      }
      return null;
    };

    const expectedVerdict = normalizeVerdictId(raw.expectedVerdict) || 'error_found';

    const normalizeScalarOrUndefined = (val: unknown): string | number | undefined => {
      if (val === null || val === undefined || val === '') return undefined;
      if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
      if (typeof val === 'string') return val.trim() ? val : undefined;
      return String(val);
    };

    let verdictOptions:
      | Array<{ id: 'already_solved' | 'error_found' | 'missing_data'; label: string }>
      | undefined;
    if (Array.isArray(raw.verdictOptions)) {
      const seenIds = new Set<string>();
      const cleaned = raw.verdictOptions
        .map((rawOpt: unknown) => {
          const opt = asRecord(rawOpt);
          if (!opt) return null;
          const id = normalizeVerdictId(opt.id ?? opt.value ?? opt.verdict);
          const label = extractTextField(opt.label ?? opt.text ?? opt.title);
          if (!id || !label || seenIds.has(id)) return null;
          seenIds.add(id);
          return { id, label };
        })
        .filter(
          (o): o is { id: 'already_solved' | 'error_found' | 'missing_data'; label: string } =>
            o !== null
        );
      if (cleaned.length >= 2) {
        verdictOptions = cleaned;
      }
    }

    const reward = asReward(raw.reward, { wood: 25, stone: 15, energy: 15 });

    return {
      type: 'block_logic_review',
      id: blockId,
      title: String(raw.title || 'Логічна оцінка та перевірка даних'),
      scenarioPrompt,
      claimedLabel: raw.claimedLabel ? String(raw.claimedLabel) : undefined,
      claimedValue: normalizeScalarOrUndefined(raw.claimedValue),
      blueprintId: asOptStr(raw.blueprintId ?? raw.blueprintRef),
      blueprint: (asRecord(raw.blueprint) ?? undefined) as Blueprint | undefined,
      geometry: asRecord(raw.geometry) ?? undefined,
      expectedVerdict,
      verdictOptions,
      followUpQuestion: raw.followUpQuestion ? String(raw.followUpQuestion) : undefined,
      followUpAnswer: normalizeScalarOrUndefined(raw.followUpAnswer ?? raw.correctAnswer),
      followUpUnit: raw.followUpUnit ? String(raw.followUpUnit) : raw.unit ? String(raw.unit) : undefined,
      explanation: String(
        raw.explanation || 'Перевірка елементів допомагає виявити невідповідність або підтвердити дані.'
      ),
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      ...answerFormatMeta,
      reward,
    };
  }

  if (blockType === 'block_cloze_fill') {
    let templateText =
      extractTextField(raw.templateText ?? raw.template ?? raw.text ?? raw.content) ||
      'Оберіть пропущене [[gap:слово]] у тексті.';
    if (!templateText.includes('[[gap:') && Array.isArray(raw.gaps) && raw.gaps.length > 0) {
      let gapIdx = 0;
      const gaps = raw.gaps;
      templateText = templateText.replace(/_{3,}/g, () => {
        const val = gaps[gapIdx++];
        return val !== undefined ? `[[gap:${String(val)}]]` : '[[gap:відповідь]]';
      });
    }
    const wordBank = Array.isArray(raw.wordBank)
      ? raw.wordBank.map((w: unknown) => String(w).trim()).filter(Boolean)
      : undefined;
    const distractors = Array.isArray(raw.distractors)
      ? raw.distractors.map((w: unknown) => String(w).trim()).filter(Boolean)
      : undefined;

    return {
      type: 'block_cloze_fill',
      id: blockId,
      title: String(raw.title || 'Заповнення пропусків у контексті'),
      prompt:
        extractTextField(raw.prompt ?? raw.instruction ?? raw.question) ||
        'Заповніть пропуски правильними словами або виразами.',
      templateText,
      wordBank,
      distractors,
      inputMode:
        raw.inputMode === 'bank' || raw.inputMode === 'typing' ? raw.inputMode : 'hybrid',
      codeSnippet,
      codeLanguage,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: asReward(raw.reward, { wood: 25, stone: 10, energy: 15 }),
    };
  }

  if (blockType === 'block_matching_pairs') {
    const rawPairs = Array.isArray(raw.pairs) ? raw.pairs : [];
    const pairs = rawPairs
      .map((rawPair: unknown, pIdx: number) => {
        const p = asRecord(rawPair);
        if (!p) return null;
        const left = String(p.left ?? p.term ?? p.key ?? p.a ?? '').trim();
        const right = String(p.right ?? p.definition ?? p.match ?? p.value ?? p.b ?? '').trim();
        if (!left || !right) return null;
        return { id: p.id ? String(p.id) : `pair_${pIdx}`, left, right };
      })
      .filter((p): p is { id: string; left: string; right: string } => p !== null);

    const safePairs =
      pairs.length >= 2
        ? pairs
        : [
            { id: 'pair_0', left: 'Елемент А', right: 'Відповідник А' },
            { id: 'pair_1', left: 'Елемент Б', right: 'Відповідник Б' },
          ];

    return {
      type: 'block_matching_pairs',
      id: blockId,
      title: String(raw.title || 'Встановлення відповідностей'),
      prompt:
        extractTextField(raw.prompt ?? raw.instruction ?? raw.question) ||
        'З’єднайте кожен елемент ліворуч із відповідною парою праворуч.',
      pairs: safePairs,
      distractorRight: Array.isArray(raw.distractorRight)
        ? raw.distractorRight.map((d: unknown) => String(d).trim()).filter(Boolean)
        : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: asReward(raw.reward, { wood: 25, stone: 15, energy: 15 }),
    };
  }

  if (blockType === 'block_ordering_sequence') {
    const rawItemsCandidate = raw.items ?? raw.sequence ?? raw.steps;
    const rawItems = Array.isArray(rawItemsCandidate) ? rawItemsCandidate : [];
    const items = rawItems.map((it: unknown) => String(it).trim()).filter(Boolean);
    const safeItems = items.length >= 2 ? items : ['Крок 1', 'Крок 2', 'Крок 3'];

    return {
      type: 'block_ordering_sequence',
      id: blockId,
      title: String(raw.title || 'Впорядкування послідовності'),
      prompt:
        extractTextField(raw.prompt ?? raw.instruction ?? raw.question) ||
        'Розставте елементи у правильному порядку.',
      items: safeItems,
      directionLabel: raw.directionLabel ? String(raw.directionLabel) : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: asReward(raw.reward, { wood: 25, stone: 15, energy: 15 }),
    };
  }

  if (blockType === 'block_bias_detector') {
    const rawBiasOpts = raw.biasOptions ?? raw.tagOptions;
    const biasOptions = Array.isArray(rawBiasOpts)
      ? rawBiasOpts.map((x: unknown) => String(x).trim()).filter(Boolean)
      : ['Обрізана вісь Y', 'Мала вибірка', 'Підміна поняття', 'Кореляція ≠ причина'];
    const rawExpectedBiases = raw.expectedBiases ?? raw.expectedTags;
    const expectedBiases = Array.isArray(rawExpectedBiases)
      ? rawExpectedBiases.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [biasOptions[0]];
    const values = Array.isArray(raw.values) ? raw.values.map(Number).filter(Number.isFinite) : undefined;
    const seriesLabels = Array.isArray(raw.seriesLabels)
      ? raw.seriesLabels.map((x: unknown) => String(x))
      : undefined;

    return {
      type: 'block_bias_detector',
      id: blockId,
      title: String(raw.title || 'Детектор маніпуляцій та критичне мислення'),
      headline: raw.headline ? String(raw.headline) : undefined,
      claimText:
        extractTextField(raw.claimText ?? raw.claim ?? raw.text ?? raw.prompt) ||
        'Проаналізуйте твердження і виявіть ознаки маніпуляції.',
      seriesLabels,
      values,
      truncatedMin: raw.truncatedMin !== undefined ? Number(raw.truncatedMin) : undefined,
      honestMin: raw.honestMin !== undefined ? Number(raw.honestMin) : undefined,
      maxVal: raw.maxVal !== undefined ? Number(raw.maxVal) : undefined,
      unit: raw.unit ? String(raw.unit) : undefined,
      sampleSize: raw.sampleSize !== undefined ? Number(raw.sampleSize) : undefined,
      biasOptions,
      expectedBiases,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: asReward(raw.reward, { wood: 30, stone: 15, energy: 15 }),
    };
  }

  if (blockType === 'block_branching_decision') {
    type BranchingBlock = Extract<StoryBlock, { type: 'block_branching_decision' }>;
    const rawChoicesCandidate = raw.choices ?? raw.options;
    const rawChoices = Array.isArray(rawChoicesCandidate) ? rawChoicesCandidate : [];
    const parsedChoices = rawChoices
      .map((rawChoice: unknown, cIdx: number) => {
        const c = asRecord(rawChoice);
        if (!c) return null;
        const effectsObj = asRecord(c.effects);
        return {
          id: String(c.id || `choice_${cIdx + 1}`),
          label: String(c.label || c.text || `Варіант ${cIdx + 1}`),
          nextStepId: c.nextStepId ? String(c.nextStepId) : undefined,
          outcomeText: String(c.outcomeText || c.outcome || c.feedback || 'Рішення зафіксовано.'),
          isOptimal: typeof c.isOptimal === 'boolean' ? c.isOptimal : undefined,
          effects: effectsObj ? (effectsObj as Record<string, number>) : undefined,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    const safeChoices: BranchingBlock['choices'] =
      parsedChoices.length >= 2
        ? parsedChoices
        : [
            {
              id: 'choice_1',
              label: 'Перевірити джерела та умови перед дією',
              outcomeText: 'Ви уважно оцінили ризики і уникли пастки.',
              isOptimal: true,
              effects: { trust: 10, safety: 15 },
            },
            {
              id: 'choice_2',
              label: 'Діяти миттєво без перевірки',
              outcomeText: 'Поспішне рішення знизило рівень безпеки.',
              isOptimal: false,
              effects: { safety: -20 },
            },
          ];

    return {
      type: 'block_branching_decision',
      id: blockId,
      title: String(raw.title || 'Розвилка рішень'),
      situationTag: raw.situationTag ? String(raw.situationTag) : undefined,
      scenarioPrompt:
        extractTextField(raw.scenarioPrompt ?? raw.prompt ?? raw.text ?? raw.question) ||
        'Оберіть дію у критичній ситуації.',
      initialMetrics: (asRecord(raw.initialMetrics) ?? undefined) as BranchingBlock['initialMetrics'],
      metricLabels: (asRecord(raw.metricLabels) ?? undefined) as BranchingBlock['metricLabels'],
      choices: safeChoices,
      isEnding: Boolean(raw.isEnding),
      summaryTitle: raw.summaryTitle ? String(raw.summaryTitle) : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: asReward(raw.reward, { wood: 30, stone: 15, energy: 20 }),
    };
  }

  return null;
}
