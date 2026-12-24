import type { DialogueTemplate, VerbEntry, VocabPairSpec } from './types';

export const DEFAULT_VOCAB_PAIRS: VocabPairSpec[] = [
  { id: 'v1', word: 'backpack', translation: 'рюкзак', cue: '🎒' },
  { id: 'v2', word: 'timetable', translation: 'розклад уроків', cue: '📅' },
  { id: 'v3', word: 'library', translation: 'бібліотека', cue: '📚' },
  { id: 'v4', word: 'experiment', translation: 'дослід', cue: '🧪' },
];

export const DEFAULT_DIALOGUES: DialogueTemplate[] = [
  {
    id: 'present_q',
    label: 'Питання (Present Simple)',
    promptQuestion: 'Partner: "Tell me about your morning routine!"',
    translationUa: 'О котрій годині зазвичай починаються твої уроки?',
    sentenceType: 'question',
    targetTokens: ['What', 'time', 'do', 'your', 'lessons', 'usually', 'start', '?'],
    shuffledTokens: ['usually', 'lessons', 'do', 'What', '?', 'start', 'your', 'time'],
  },
  {
    id: 'third_person_neg',
    label: 'Заперечення (He / She)',
    promptQuestion: 'Partner: "Does your brother drink coffee every day?"',
    translationUa: 'Ні, він не п’є каву вранці.',
    sentenceType: 'negative',
    targetTokens: ['No,', 'he', 'does', 'not', 'drink', 'coffee', 'in', 'the', 'morning', '.'],
    shuffledTokens: ['coffee', 'not', 'he', 'morning', 'does', 'No,', 'drink', 'the', 'in', '.'],
  },
  {
    id: 'past_s',
    label: 'Минулий час (Past Simple)',
    promptQuestion: 'Partner: "Where did your team go yesterday?"',
    translationUa: 'Ми вчора ходили до наукового музею.',
    sentenceType: 'statement',
    targetTokens: ['We', 'went', 'to', 'the', 'science', 'museum', 'yesterday', '.'],
    shuffledTokens: ['museum', 'We', 'yesterday', 'to', 'went', 'science', '.', 'the'],
  },
];

export const VERB_MAP: Record<'study' | 'go' | 'play' | 'build', VerbEntry> = {
  study: {
    base: 'study',
    thirdPerson: 'studies',
    past: 'studied',
    complement: 'astronomy',
    uaHint: 'вивчати астрономію',
  },
  go: {
    base: 'go',
    thirdPerson: 'goes',
    past: 'went',
    complement: 'to the library',
    uaHint: 'ходити до бібліотеки',
  },
  play: {
    base: 'play',
    thirdPerson: 'plays',
    past: 'played',
    complement: 'chess',
    uaHint: 'грати в шахи',
  },
  build: {
    base: 'build',
    thirdPerson: 'builds',
    past: 'built',
    complement: 'robots',
    uaHint: 'складати роботів',
  },
};

export const SUBJECTS = ['I', 'You', 'He', 'She', 'We', 'They'];
