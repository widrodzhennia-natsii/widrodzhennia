import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface RhythmAttemptSample {
  timestamp: number;
  subjectId: string;
  correct: boolean;
}

interface LearningRhythmState {
  samples: RhythmAttemptSample[];
  recordAttemptSample: (subjectId: string, correct: boolean) => void;
  clearSamples: () => void;
}

const MAX_SAMPLES = 400;

export const useLearningRhythmStore = create<LearningRhythmState>()(
  persist(
    (set) => ({
      samples: [],

      recordAttemptSample: (subjectId, correct) =>
        set((state) => {
          const entry: RhythmAttemptSample = {
            timestamp: Date.now(),
            subjectId: subjectId || 'general',
            correct,
          };
          const next = [...state.samples, entry];
          return {
            samples: next.length > MAX_SAMPLES ? next.slice(next.length - MAX_SAMPLES) : next,
          };
        }),

      clearSamples: () => set({ samples: [] }),
    }),
    {
      name: 'nush_learning_rhythm_v1',
    }
  )
);
