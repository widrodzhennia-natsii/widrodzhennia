import { CORE_ENGINE_METADATA } from './coreEnginesMeta';
import { CURRICULUM_AND_MODERN_METADATA } from './curriculumAndModernMeta';
import type { EngineMetadataEntry } from './types';

export type { EngineMetadataEntry } from './types';

export const ALL_ENGINE_METADATA: EngineMetadataEntry[] = [
  ...CORE_ENGINE_METADATA,
  ...CURRICULUM_AND_MODERN_METADATA,
];
