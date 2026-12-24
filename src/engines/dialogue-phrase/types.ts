export type DialogueBuilderMode = 'sentence_order' | 'tense_agreement' | 'vocab_match';
export type SentenceFormType = 'statement' | 'question' | 'negative';
export type GrammarTenseType = 'present_simple' | 'past_simple' | 'future_simple';

export interface VocabPairSpec {
  id: string;
  word: string;
  translation: string;
  cue?: string;
}

export interface DialoguePhraseConfig {
  mode?: DialogueBuilderMode | 'all';
  langCode?: string;
  promptQuestion?: string;
  translationUa?: string;
  tokens?: string[];
  targetTokens?: string[];
  targetSentence?: string;
  sentenceType?: SentenceFormType;
  initialSubject?: string;
  initialTense?: GrammarTenseType;
  initialForm?: SentenceFormType;
  verbKey?: 'study' | 'go' | 'play' | 'build';
  targetSubject?: string;
  targetTense?: GrammarTenseType;
  targetForm?: SentenceFormType;
  targetAgreementSentence?: string;
  vocabPairs?: VocabPairSpec[];
  instruction?: string;
}

export interface DialogueTemplate {
  id: string;
  label: string;
  promptQuestion: string;
  translationUa: string;
  sentenceType: SentenceFormType;
  targetTokens: string[];
  shuffledTokens: string[];
}

export interface VerbEntry {
  base: string;
  thirdPerson: string;
  past: string;
  complement: string;
  uaHint: string;
}

export interface GrammarSlotItem {
  role: 'aux' | 'subj' | 'neg' | 'verb' | 'obj' | 'punct';
  text: string;
  label: string;
  glyph: string;
}
