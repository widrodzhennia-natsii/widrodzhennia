import { StoryBlock } from '../core/contracts/campaign.contract';
import { SubjectConfig, WorldMapSchema } from '../curriculum/types';
import {
  BlueprintSchema,
  LessonDefaults,
  ParsedCharacterYaml,
  ParsedYamlQuest,
} from './yaml/yamlTypes';
import {
  convertJsonToYaml,
  looksLikeJson,
  looksLikeYaml,
  naturalCompare,
  safeLoadJson,
} from './yaml/yamlSyntaxSanitizer';
import { normalizeBlockType } from './yaml/blockTypeClassifier';
import { mapObjectBlock, mapObjectBlocks } from './yaml/blockNormalizer';
import {
  parseBookLessonsYaml,
  parseCharacterYaml,
  parseQuestYaml,
  parseSubjectManifest,
} from './yaml/questAndManifestParser';
import { generateNonOverlappingMapLayout, parseWorldMapContent } from './yaml/worldMapParser';
import { YamlBlueprintParser } from './yaml/blueprintParser';

export type { ParsedYamlQuest, ParsedCharacterYaml, BlueprintSchema };
export { YamlBlueprintParser };

export class YamlCurriculumParser {
  public static looksLikeYaml(rawText: string): boolean {
    return looksLikeYaml(rawText);
  }

  public static looksLikeJson(rawText: string): boolean {
    return looksLikeJson(rawText);
  }

  public static safeLoadJson(rawText: string): { data: unknown; error?: string } {
    return safeLoadJson(rawText);
  }

  public static convertJsonToYaml(rawText: string): { yaml?: string; data?: unknown; error?: string } {
    return convertJsonToYaml(rawText);
  }

  public static naturalCompare(a: string, b: string): number {
    return naturalCompare(a, b);
  }

  public static normalizeBlockType(raw: unknown): string {
    return normalizeBlockType(raw);
  }

  public static mapObjectBlocks(
    rawInput: unknown,
    index: number,
    defaults: LessonDefaults = {}
  ): StoryBlock[] {
    return mapObjectBlocks(rawInput, index, defaults);
  }

  public static mapObjectBlock(
    rawInput: unknown,
    index: number,
    defaults: LessonDefaults = {}
  ): StoryBlock | null {
    return mapObjectBlock(rawInput, index, defaults);
  }

  public static parseQuestYaml(yamlContent: string, fallbackFileName: string = ''): ParsedYamlQuest {
    return parseQuestYaml(yamlContent, fallbackFileName);
  }

  public static parseBookLessonsYaml(
    yamlContent: string,
    fallbackFileName: string = ''
  ): { courseMeta?: Partial<SubjectConfig>; lessons: ParsedYamlQuest[] } {
    return parseBookLessonsYaml(yamlContent, fallbackFileName);
  }

  public static parseSubjectManifest(
    yamlContent: string,
    fallbackId: string = 'custom_subject'
  ): Partial<SubjectConfig> {
    return parseSubjectManifest(yamlContent, fallbackId);
  }

  public static parseWorldMapContent(
    rawText: string,
    fallbackTitle: string = 'Сюжетна мапа курсу'
  ): WorldMapSchema {
    return parseWorldMapContent(rawText, fallbackTitle);
  }

  public static parseCharacterYaml(yamlContent: string): ParsedCharacterYaml[] | ParsedCharacterYaml {
    return parseCharacterYaml(yamlContent);
  }

  public static generateNonOverlappingMapLayout(
    chapters: Array<{ id: string; title: string }>,
    mapTitle: string = 'Сюжетна мапа курсу'
  ): WorldMapSchema {
    return generateNonOverlappingMapLayout(chapters, mapTitle);
  }
}
