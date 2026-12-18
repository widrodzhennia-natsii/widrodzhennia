import { Blueprint } from '../../core/contracts/blueprint.schema';
import { StoryBlock } from '../../core/contracts/campaign.contract';
import { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { Chapter, ExtensionMode, SubjectConfig, WorldMapSchema } from '../../curriculum/types';
import { ParsedCharacterYaml, ParsedYamlQuest } from '../yamlCurriculumParser';

export interface StoredCustomVolume {
  id: string;
  gradeId: string;
  subjectCategory: string;
  subjectDomain?: EducationDomainId;
  name: string;
  description: string;
  iconName: string;
  authorLabel: string;
  isAvailable: boolean;
  isCustom: boolean;
  chapters: Chapter[];
  pipelines: Record<string, StoryBlock[]>;
  blueprints?: Record<string, Blueprint>;
  characters?: ParsedCharacterYaml[];
  mapSchema?: WorldMapSchema;
}

export interface SubjectOverlay {
  subjectId: string;
  gradeId?: string;
  name?: string;
  description?: string;
  iconName?: string;
  appendedChapters: Chapter[];
  pipelines: Record<string, StoryBlock[]>;
  extendedBlocksByChapter: Record<string, StoryBlock[]>;
  blueprints: Record<string, Blueprint>;
  characters: ParsedCharacterYaml[];
  mapSchema?: WorldMapSchema;
}

export interface RegisterVolumeParams {
  gradeId: string;
  subjectCategory: string;
  subjectDomain?: EducationDomainId;
  bookTitle: string;
  authorLabel?: string;
  description?: string;
  iconName?: string;
  quest?: ParsedYamlQuest;
  blueprint?: Blueprint;
  characters?: ParsedCharacterYaml[];
  mode: ExtensionMode;
  targetSubjectId?: string;
  targetChapterId?: string;
  mapSchema?: WorldMapSchema;
}

export interface BundledSubjectBucket {
  id: string;
  gradeId: string;
  meta?: Partial<SubjectConfig>;
  quests: ParsedYamlQuest[];
  blueprints: Record<string, Blueprint>;
  mapSchema?: WorldMapSchema;
  lazyChapterCount?: number;
}

export type ContentContour = 'curriculum' | 'developmental' | 'life_cartridge';

export type ContentFileKind = 'chapter' | 'blueprint' | 'map' | 'subject' | 'character' | 'other';

export interface ParsedContentPath {
  contour: ContentContour;
  gradeId: string;
  subjectId: string;
  categoryKey: string;
  kind: ContentFileKind;
}
