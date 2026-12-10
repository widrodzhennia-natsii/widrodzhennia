import { StoryBlock } from '../../core/contracts/campaign.contract';
import { MicroAnchorSpec } from '../../core/contracts/microFeed.contract';
import { Blueprint } from '../../core/contracts/blueprint.schema';
import { WorldMapSchema } from '../../curriculum/types';

export interface ParsedYamlQuest {
  id: string;
  grade?: number | string;
  gradeId?: string;
  subject?: string;
  subjectId?: string;
  topic?: string;
  title: string;
  description: string;
  islandStageName?: string;
  estimatedMinutes?: number;
  gradeBand?: string;
  teacherHook?: string;
  familyMission?: string;
  lifeDomainHint?: 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience';
  mapTopology?: WorldMapSchema;
  copilotAdvice?: string;
  vars?: Record<string, any>;
  microAnchors?: MicroAnchorSpec[];
  pipeline: StoryBlock[];
}

export interface ParsedCharacterYaml {
  id: string;
  name: string;
  avatar: string;
  voice: {
    pitch: number;
    speed: number;
    tone?: string;
  };
  description?: string;
}

export type BlueprintSchema = Blueprint;

export interface LessonDefaults {
  speaker?: string;
  speakerAvatar?: string;
  islandStageName?: string;
  vars?: Record<string, any>;
}
