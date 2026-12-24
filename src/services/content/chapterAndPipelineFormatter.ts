import { StoryBlock } from '../../core/contracts/campaign.contract';
import { Chapter } from '../../curriculum/types';
import { ParsedYamlQuest } from '../yamlCurriculumParser';

const questChapterCache = new WeakMap<ParsedYamlQuest, Chapter>();

type AnchorFactBlock = Extract<StoryBlock, { type: 'block_anchor_fact' }>;
type TheoryRuleBlock = Extract<StoryBlock, { type: 'block_theory_rule' }>;
type DialogueBlock = Extract<StoryBlock, { type: 'block_dialogue' | 'dialogue' }>;
type QuizBlock = Extract<StoryBlock, { type: 'block_recognition_quiz' }>;
type NotebookBlock = Extract<StoryBlock, { type: 'block_notebook_task' }>;
type BossBlock = Extract<StoryBlock, { type: 'block_boss_challenge' }>;

export function formatQuestToChapter(quest: ParsedYamlQuest): Chapter {
  const cached = questChapterCache.get(quest);
  if (cached) return cached;

  const cleanTitle = quest.title || 'Навчальний епізод';

  let cleanDesc =
    quest.description &&
    !quest.description.includes('Урок імпортовано з') &&
    !quest.description.startsWith('Навчальний епізод із')
      ? quest.description
      : '';

  if (!cleanDesc || /^Навчальний урок \(\d+ етапів\)\.?$/i.test(cleanDesc.trim())) {
    cleanDesc = '';
    if (quest.topic) {
      cleanDesc = `Тема: ${quest.topic}. `;
    }
    const factBlock = quest.pipeline?.find(
      (b): b is AnchorFactBlock | TheoryRuleBlock =>
        b.type === 'block_anchor_fact' || b.type === 'block_theory_rule'
    );
    if (factBlock) {
      const textVal =
        factBlock.type === 'block_anchor_fact' ? factBlock.contentSummary : factBlock.ruleSummary;
      if (textVal) cleanDesc += textVal;
    } else {
      const dialogueBlock = quest.pipeline?.find(
        (b): b is DialogueBlock => b.type === 'block_dialogue' && Boolean(b.text)
      );
      if (dialogueBlock?.text) {
        cleanDesc += dialogueBlock.text;
      } else {
        const blockCount = quest.pipeline ? quest.pipeline.length : 0;
        cleanDesc += `Навчальний урок (${blockCount} етапів).`;
      }
    }
  }

  const quizBlock = quest.pipeline?.find(
    (b): b is QuizBlock => b.type === 'block_recognition_quiz'
  );
  const notebookBlock = quest.pipeline?.find(
    (b): b is NotebookBlock => b.type === 'block_notebook_task'
  );
  const bossBlock = quest.pipeline?.find(
    (b): b is BossBlock => b.type === 'block_boss_challenge'
  );
  const theoryBlock = quest.pipeline?.find(
    (b): b is TheoryRuleBlock => b.type === 'block_theory_rule'
  );

  const recognitionQuestion = quizBlock
    ? {
        id: quizBlock.id || `rec_${quest.id}`,
        question: quizBlock.question || 'Перевірка розуміння матеріалу:',
        options:
          quizBlock.options?.map((o) => (typeof o === 'string' ? o : o.text)) || ['Так', 'Ні'],
        correctIndex: quizBlock.correctIndex ?? 0,
        explanation: quizBlock.explanation || quizBlock.feedbackSuccess || 'Вірно!',
      }
    : {
        id: `rec_${quest.id}`,
        question: 'Перевірка розуміння матеріалу:',
        options: ['Варіант А', 'Варіант Б'],
        correctIndex: 0,
        explanation: 'Вірно!',
      };

  const notebookTask = notebookBlock
    ? {
        id: notebookBlock.id || `manual_${quest.id}`,
        title: notebookBlock.title || 'Практичне завдання',
        contextStory: cleanDesc,
        notebookPrompt: notebookBlock.notebookPrompt || 'Виконайте розрахунок:',
        question: 'Результат:',
        correctAnswer: notebookBlock.expectedValue ?? notebookBlock.correctAnswer ?? '',
        hint: notebookBlock.hint || 'Скористайтеся матеріалами уроку.',
        hints: notebookBlock.hints,
        reward: notebookBlock.reward || { wood: 25, stone: 10, energy: 15 },
      }
    : {
        id: `manual_${quest.id}`,
        title: 'Практичне завдання',
        contextStory: cleanDesc,
        notebookPrompt: 'Виконайте завдання уроку:',
        question: 'Результат:',
        correctAnswer: '',
        hint: 'Скористайтеся теоретичним правилом уроку.',
        reward: { wood: 25, stone: 10, energy: 15 },
      };

  const rawTarget = bossBlock?.engineConfig?.targetNumber;
  const normalizedTarget =
    typeof rawTarget === 'string' || typeof rawTarget === 'number' ? rawTarget : undefined;
  const bossChallenge = bossBlock
    ? {
        id: bossBlock.id || `challenge_${quest.id}`,
        title: bossBlock.title || 'Підсумкове завдання',
        contextStory: bossBlock.contextStory || 'Самостійне виконання вправи',
        notebookPrompt: bossBlock.instruction || bossBlock.notebookPrompt || 'Виконайте завдання:',
        question: 'Результат:',
        correctAnswer: bossBlock.expected ?? normalizedTarget ?? bossBlock.correctAnswer ?? '',
        hint: bossBlock.hint || 'Перевірте власні обчислення.',
        hints: bossBlock.hints,
        reward: bossBlock.reward || { wood: 40, stone: 20, energy: 25 },
      }
    : {
        id: `challenge_${quest.id}`,
        title: 'Підсумкове завдання',
        contextStory: 'Самостійне виконання вправи',
        notebookPrompt: 'Виконайте підсумкове завдання:',
        question: 'Результат:',
        correctAnswer: '',
        hint: 'Перевірте обчислення.',
        reward: { wood: 40, stone: 20, energy: 25 },
      };

  const theoryConcept = theoryBlock
    ? {
        title: theoryBlock.title || '📖 Опорний конспект',
        ruleSummary: theoryBlock.ruleSummary || '',
        formulaText: theoryBlock.formulaText,
        stepByStepBreakdown: theoryBlock.stepByStepBreakdown || [],
      }
    : undefined;

  const formatted: Chapter = {
    id: quest.id,
    title: cleanTitle,
    description: cleanDesc,
    islandStageName: quest.islandStageName || undefined,
    estimatedMinutes: quest.estimatedMinutes,
    gradeBand: quest.gradeBand,
    teacherHook: quest.teacherHook,
    familyMission: quest.familyMission,
    lifeDomainHint: quest.lifeDomainHint,
    subjectId: quest.subjectId,
    gradeId: quest.gradeId,
    mapTopology: quest.mapTopology,
    microAnchors: quest.microAnchors,
    keepsakes: quest.keepsakes,
    authorLabel: quest.authorLabel,
    attribution: quest.attribution,
    lesson: {
      id: quest.id,
      title: cleanTitle,
      islandStageName: quest.islandStageName || undefined,
      description: cleanDesc,
      storyText: cleanDesc,
      conceptTitle: cleanTitle,
      conceptBreakdown: {
        number1: 0,
        tens1: 0,
        ones1: 0,
        number2: 0,
        tens2: 0,
        ones2: 0,
        sumTens: 0,
        sumOnes: 0,
        totalSum: 0,
      },
      theoryConcept,
      recognitionQuestion,
      multipleChoiceTasks: [],
      notebookManualTasks: [notebookTask],
      independentChallengeTask: bossChallenge,
    },
  };

  questChapterCache.set(quest, formatted);
  return formatted;
}
