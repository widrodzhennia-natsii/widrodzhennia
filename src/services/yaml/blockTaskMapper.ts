import { StoryBlock } from '../../core/contracts/campaign.contract';
import { BlockSharedMeta } from './blockNarrativeMapper';
import { extractTextField } from './yamlFieldExtractors';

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

export function mapTaskOrInteractiveBlock(
  blockType: string,
  raw: any,
  meta: BlockSharedMeta
): StoryBlock | null {
  const { blockId, hints, copilotAdvice, codeSnippet, codeLanguage } = meta;

  if (blockType === 'block_interactive_sandbox') {
    const mergedConfig: Record<string, any> = {
      ...(typeof raw.params === 'object' && raw.params ? raw.params : {}),
      ...(typeof raw.settings === 'object' && raw.settings ? raw.settings : {}),
      ...(typeof raw.props === 'object' && raw.props ? raw.props : {}),
      ...(typeof raw.config === 'object' && raw.config ? raw.config : {}),
      ...(typeof raw.engineConfig === 'object' && raw.engineConfig ? raw.engineConfig : {}),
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

    const reactionZones = Array.isArray(raw.reactionZones) ? raw.reactionZones : undefined;
    if (reactionZones && !mergedConfig.reactionZones) {
      mergedConfig.reactionZones = reactionZones;
    }

    return {
      type: 'block_interactive_sandbox',
      id: blockId,
      title: raw.title,
      engineId: String(raw.engineId || raw.engine || raw.simulator || 'balance-physics'),
      instruction:
        extractTextField(raw.instruction ?? raw.prompt ?? raw.text ?? mergedConfig.instruction) ||
        'Експериментуйте у симуляторі!',
      config: mergedConfig,
      engineConfig: mergedConfig,
      reactionZones,
      hints,
      copilotAdvice,
    };
  }

  if (blockType === 'block_recognition_quiz') {
    const rawOptions = Array.isArray(raw.options || raw.choices || raw.answers || raw.variants)
      ? raw.options || raw.choices || raw.answers || raw.variants
      : [];
    const parsedOpts: Array<
      | string
      | {
          text: string;
          isCorrect?: boolean;
          feedbackSuccess?: string;
          feedbackFail?: string;
          misconceptionTag?: string;
          diagnosticFeedback?: string;
        }
    > = [];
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
    let feedbackExplanation = raw.explanation || raw.feedbackSuccess || '';

    rawOptions.forEach((opt: any, oIdx: number) => {
      if (typeof opt === 'string' || typeof opt === 'number') {
        parsedOpts.push(String(opt));
      } else if (opt && typeof opt === 'object') {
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
      feedbackSuccess: raw.feedbackSuccess,
      feedbackFail: raw.feedbackFail,
      codeSnippet,
      codeLanguage,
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
    return {
      type: 'block_notebook_task',
      id: blockId,
      title: String(raw.title || raw.headline || 'Практичне завдання'),
      notebookPrompt: promptVal || 'Виконайте обчислення та введіть відповідь.',
      scaffoldTemplate: raw.scaffoldTemplate || raw.template,
      inputFieldKey: raw.inputFieldKey,
      expectedValue: raw.expectedValue,
      unit: raw.unit,
      correctAnswer: ans !== undefined ? ans : '',
      answerTolerance:
        raw.answerTolerance !== undefined && Number.isFinite(Number(raw.answerTolerance))
          ? Math.max(0, Number(raw.answerTolerance))
          : undefined,
      hint: raw.hint || (hints && hints[0]?.explanation) || undefined,
      hints,
      blueprintId: raw.blueprintId || raw.blueprintRef,
      blueprint: raw.blueprint,
      geometry: raw.geometry,
      blueprintMode: raw.blueprintMode,
      targetField: raw.targetField,
      calculationSteps: Array.isArray(raw.calculationSteps) ? raw.calculationSteps : undefined,
      codeSnippet,
      codeLanguage,
      copilotAdvice,
      reward: raw.reward || { wood: 25, stone: 10, energy: 15 },
    };
  }

  if (blockType === 'block_boss_challenge') {
    const mergedEngineCfg = {
      ...(typeof raw.params === 'object' && raw.params ? raw.params : {}),
      ...(typeof raw.config === 'object' && raw.config ? raw.config : {}),
      ...(typeof raw.engineConfig === 'object' && raw.engineConfig ? raw.engineConfig : {}),
    };
    const ans = raw.correctAnswer ?? raw.expected ?? raw.answer ?? raw.validation?.expected;
    const promptVal = extractTextField(
      raw.notebookPrompt ?? raw.notebook_prompt ?? raw.instruction ?? raw.prompt ?? raw.question ?? raw.task ?? raw.text ?? raw.body
    );
    const reactionZones = Array.isArray(raw.reactionZones) ? raw.reactionZones : undefined;
    if (reactionZones && !mergedEngineCfg.reactionZones) {
      mergedEngineCfg.reactionZones = reactionZones;
    }
    return {
      type: 'block_boss_challenge',
      id: blockId,
      title: String(raw.title || raw.headline || 'Підсумкове практичне завдання'),
      contextStory: extractTextField(raw.contextStory ?? raw.description ?? raw.story) || undefined,
      notebookPrompt: promptVal || 'Виконайте розрахунок або дію у симуляторі',
      instruction: raw.instruction,
      engineId: raw.engineId || raw.engine || raw.simulator,
      engineConfig: mergedEngineCfg,
      validation: raw.validation,
      expected: raw.expected,
      unit: raw.unit,
      correctAnswer: ans,
      answerTolerance:
        raw.answerTolerance !== undefined && Number.isFinite(Number(raw.answerTolerance))
          ? Math.max(0, Number(raw.answerTolerance))
          : undefined,
      hint: raw.hint || (hints && hints[0]?.explanation) || undefined,
      hints,
      blueprintId: raw.blueprintId || raw.blueprintRef,
      blueprint: raw.blueprint,
      geometry: raw.geometry,
      blueprintMode: raw.blueprintMode,
      targetField: raw.targetField,
      calculationSteps: Array.isArray(raw.calculationSteps) ? raw.calculationSteps : undefined,
      codeSnippet,
      codeLanguage,
      copilotAdvice,
      reactionZones,
      reward: raw.reward || { wood: 40, stone: 20, energy: 25 },
    };
  }

  if (blockType === 'block_text_marking') {
    const sentenceVal = extractTextField(raw.sentence ?? raw.text ?? raw.content) || 'Речення для розбору.';
    const promptVal =
      extractTextField(raw.prompt ?? raw.instruction ?? raw.question) ||
      'Позначте потрібні елементи у реченні.';
    const tools = Array.isArray(raw.availableTools)
      ? raw.availableTools.map((t: any) => String(t).trim()).filter(Boolean)
      : ['subj', 'pred'];
    return {
      type: 'block_text_marking',
      id: blockId,
      title: raw.title ? String(raw.title) : 'Аналітичний розбір тексту',
      prompt: promptVal,
      sentence: sentenceVal,
      availableTools: tools.length > 0 ? tools : ['subj', 'pred'],
      toleranceMode: raw.toleranceMode === 'partial' ? 'partial' : 'exact',
      targetTokens: Array.isArray(raw.targetTokens) ? raw.targetTokens : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: raw.reward || { wood: 20, stone: 10, energy: 15 },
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

    const normalizePlainObjectOrUndefined = (val: unknown): Record<string, any> | undefined => {
      if (!val || typeof val !== 'object' || Array.isArray(val)) return undefined;
      return val as Record<string, any>;
    };

    let verdictOptions:
      | Array<{ id: 'already_solved' | 'error_found' | 'missing_data'; label: string }>
      | undefined;
    if (Array.isArray(raw.verdictOptions)) {
      const seenIds = new Set<string>();
      const cleaned = raw.verdictOptions
        .map((opt: any) => {
          if (!opt || typeof opt !== 'object') return null;
          const id = normalizeVerdictId(opt.id ?? opt.value ?? opt.verdict);
          const label = extractTextField(opt.label ?? opt.text ?? opt.title);
          if (!id || !label || seenIds.has(id)) return null;
          seenIds.add(id);
          return { id, label };
        })
        .filter(Boolean) as Array<{
        id: 'already_solved' | 'error_found' | 'missing_data';
        label: string;
      }>;
      if (cleaned.length >= 2) {
        verdictOptions = cleaned;
      }
    }

    const rawReward = normalizePlainObjectOrUndefined(raw.reward);
    const reward = rawReward
      ? {
          wood: Number.isFinite(Number(rawReward.wood)) ? Number(rawReward.wood) : 25,
          stone: Number.isFinite(Number(rawReward.stone)) ? Number(rawReward.stone) : 15,
          energy: Number.isFinite(Number(rawReward.energy)) ? Number(rawReward.energy) : 15,
        }
      : { wood: 25, stone: 15, energy: 15 };

    return {
      type: 'block_logic_review',
      id: blockId,
      title: String(raw.title || 'Логічна оцінка та перевірка даних'),
      scenarioPrompt,
      claimedLabel: raw.claimedLabel ? String(raw.claimedLabel) : undefined,
      claimedValue: normalizeScalarOrUndefined(raw.claimedValue),
      blueprintId: raw.blueprintId || raw.blueprintRef || undefined,
      blueprint: normalizePlainObjectOrUndefined(raw.blueprint),
      geometry: normalizePlainObjectOrUndefined(raw.geometry),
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
      reward,
    };
  }

  if (blockType === 'block_cloze_fill') {
    let templateText =
      extractTextField(raw.templateText ?? raw.template ?? raw.text ?? raw.content) ||
      'Оберіть пропущене [[gap:слово]] у тексті.';
    // Support legacy `___` + `gaps` array by converting sequentially to [[gap:...]]
    if (!templateText.includes('[[gap:') && Array.isArray(raw.gaps) && raw.gaps.length > 0) {
      let gapIdx = 0;
      templateText = templateText.replace(/_{3,}/g, () => {
        const val = raw.gaps[gapIdx++];
        return val !== undefined ? `[[gap:${String(val)}]]` : '[[gap:відповідь]]';
      });
    }
    const wordBank = Array.isArray(raw.wordBank)
      ? raw.wordBank.map((w: any) => String(w).trim()).filter(Boolean)
      : undefined;
    const distractors = Array.isArray(raw.distractors)
      ? raw.distractors.map((w: any) => String(w).trim()).filter(Boolean)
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
      reward: raw.reward || { wood: 25, stone: 10, energy: 15 },
    };
  }

  if (blockType === 'block_matching_pairs') {
    const rawPairs = Array.isArray(raw.pairs) ? raw.pairs : [];
    const pairs = rawPairs
      .map((p: any, pIdx: number) => {
        if (!p || typeof p !== 'object') return null;
        const left = String(p.left ?? p.term ?? p.key ?? p.a ?? '').trim();
        const right = String(p.right ?? p.definition ?? p.match ?? p.value ?? p.b ?? '').trim();
        if (!left || !right) return null;
        return { id: p.id ? String(p.id) : `pair_${pIdx}`, left, right };
      })
      .filter((p: { id: string; left: string; right: string } | null): p is { id: string; left: string; right: string } => Boolean(p));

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
        ? raw.distractorRight.map((d: any) => String(d).trim()).filter(Boolean)
        : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: raw.reward || { wood: 25, stone: 15, energy: 15 },
    };
  }

  if (blockType === 'block_ordering_sequence') {
    const rawItems = Array.isArray(raw.items || raw.sequence || raw.steps)
      ? raw.items || raw.sequence || raw.steps
      : [];
    const items = rawItems.map((it: any) => String(it).trim()).filter(Boolean);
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
      reward: raw.reward || { wood: 25, stone: 15, energy: 15 },
    };
  }

  if (blockType === 'block_bias_detector') {
    const biasOptions = Array.isArray(raw.biasOptions || raw.tagOptions)
      ? (raw.biasOptions || raw.tagOptions).map((x: any) => String(x).trim()).filter(Boolean)
      : ['Обрізана вісь Y', 'Мала вибірка', 'Підміна поняття', 'Кореляція ≠ причина'];
    const expectedBiases = Array.isArray(raw.expectedBiases || raw.expectedTags)
      ? (raw.expectedBiases || raw.expectedTags).map((x: any) => String(x).trim()).filter(Boolean)
      : [biasOptions[0]];
    const values = Array.isArray(raw.values) ? raw.values.map(Number).filter(Number.isFinite) : undefined;
    const seriesLabels = Array.isArray(raw.seriesLabels)
      ? raw.seriesLabels.map((x: any) => String(x))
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
      reward: raw.reward || { wood: 30, stone: 15, energy: 15 },
    };
  }

  if (blockType === 'block_branching_decision') {
    const rawChoices = Array.isArray(raw.choices || raw.options) ? raw.choices || raw.options : [];
    const parsedChoices = rawChoices
      .map((c: any, cIdx: number) => {
        if (!c || typeof c !== 'object') return null;
        return {
          id: String(c.id || `choice_${cIdx + 1}`),
          label: String(c.label || c.text || `Варіант ${cIdx + 1}`),
          nextStepId: c.nextStepId ? String(c.nextStepId) : undefined,
          outcomeText: String(c.outcomeText || c.outcome || c.feedback || 'Рішення зафіксовано.'),
          isOptimal: typeof c.isOptimal === 'boolean' ? c.isOptimal : undefined,
          effects: c.effects && typeof c.effects === 'object' ? c.effects : undefined,
        };
      })
      .filter((c: any): c is NonNullable<typeof c> => Boolean(c));

    const safeChoices =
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
      initialMetrics: raw.initialMetrics && typeof raw.initialMetrics === 'object' ? raw.initialMetrics : undefined,
      metricLabels: raw.metricLabels && typeof raw.metricLabels === 'object' ? raw.metricLabels : undefined,
      choices: safeChoices,
      isEnding: Boolean(raw.isEnding),
      summaryTitle: raw.summaryTitle ? String(raw.summaryTitle) : undefined,
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      hint: raw.hint ? String(raw.hint) : undefined,
      hints,
      copilotAdvice,
      reward: raw.reward || { wood: 30, stone: 15, energy: 20 },
    };
  }

  return null;
}
