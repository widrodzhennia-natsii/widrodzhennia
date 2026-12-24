import { z } from 'zod';

export const MicroAnchorMiniCheckSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string()).optional(),
  correctIndex: z.number().int().nonnegative().optional(),
  expectedAnswer: z.union([z.string(), z.number()]).transform(String).optional(),
  explanation: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
});

export const MicroAnchorSpecSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  targetConceptId: z.string().optional(),
  estimatedSec: z.number().int().min(5).max(60).optional(),
  associativeHook: z.string().min(1),
  anchorVisualHint: z.string().optional(),
  explanation: z.string().optional(),
  miniCheck: MicroAnchorMiniCheckSchema.optional(),
  sourceStepId: z.string().optional(),
});

export const ChapterManifestSchema = z.object({
  id: z.string().min(1, 'ID епізоду є обов’язковим'),
  title: z.string().min(1, 'Назва епізоду обов’язкова'),
  islandStageName: z.string().optional(),
  description: z.string().default('Сценарій та інтерактивний квест.'),
  estimatedMinutes: z.number().positive().optional(),
  gradeBand: z.string().optional(),
  teacherHook: z.string().optional(),
  familyMission: z.string().optional(),
  lifeDomainHint: z.enum(['law', 'valeology', 'ecology', 'diction', 'resilience']).optional(),
  authorLabel: z.string().optional(),
  author: z.string().optional(),
  license: z.union([z.string(), z.record(z.string(), z.any())]).optional(),
  attribution: z.record(z.string(), z.any()).optional(),
  microAnchors: z.array(MicroAnchorSpecSchema).optional(),
  pipeline: z.array(z.any()).min(1, 'Епізод має містити хоча б один блоковий крок'),
});

export const CampaignManifestSchema = z.object({
  id: z.string().min(1, 'ID кампанії є обов’язковим'),
  title: z.string().min(1, 'Назва курсу/кампанії обов’язкова'),
  grade: z.union([z.number(), z.string()]).default(5),
  subject: z.string().default('math'),
  description: z.string().default('Інтерактивний навчальний курс.'),
  version: z.string().default('1.0.0'),
  author: z.string().default('Учитель/Волонтер'),
  authorLabel: z.string().optional(),
  license: z.union([z.string(), z.record(z.string(), z.any())]).optional(),
  attribution: z.record(z.string(), z.any()).optional(),
  chapters: z.array(ChapterManifestSchema).default([]),
});

export type ChapterManifest = z.infer<typeof ChapterManifestSchema>;
export type CampaignManifest = z.infer<typeof CampaignManifestSchema>;
