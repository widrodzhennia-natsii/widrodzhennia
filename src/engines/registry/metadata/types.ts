import type { EngineAdapter } from '../../adapter';

export interface EngineMetadataEntry {
  engineId: string;
  title: string;
  description: string;
  meta: NonNullable<EngineAdapter['meta']>;
}

export const GRADES_1_4 = [1, 2, 3, 4];
export const GRADES_1_6 = [1, 2, 3, 4, 5, 6];
export const GRADES_5_9 = [5, 6, 7, 8, 9];
export const GRADES_5_12 = [5, 6, 7, 8, 9, 10, 11, 12];
export const GRADES_7_12 = [7, 8, 9, 10, 11, 12];
export const GRADES_1_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
