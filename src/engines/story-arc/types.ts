import type { DualMarkerShape } from '../../utils/themeColors';

export type StoryArcMode = 'plot_arc' | 'character_map' | 'literary_devices';
export type PlotStageId = 'exposition' | 'inciting' | 'rising' | 'climax' | 'resolution';
export type RelationTypeId = 'ally' | 'conflict' | 'mentor' | 'family';
export type LiteraryDeviceId = 'epithet' | 'simile' | 'metaphor' | 'personification';

export interface StoryEpisodeItem {
  id: string;
  title: string;
  summary?: string;
  expectedStage: PlotStageId;
}

export interface StoryCharacterNode {
  id: string;
  name: string;
  role: string;
}

export interface StoryCharacterRelation {
  id: string;
  fromId: string;
  toId: string;
  expectedType: RelationTypeId;
  note?: string;
  editable?: boolean;
}

export interface StoryExcerptItem {
  id: string;
  quote: string;
  authorNote?: string;
  expectedDevice: LiteraryDeviceId;
}

export interface StoryArcConfig {
  mode?: StoryArcMode | 'all';
  storyTitle?: string;
  episodes?: StoryEpisodeItem[];
  characters?: StoryCharacterNode[];
  relations?: StoryCharacterRelation[];
  excerpts?: StoryExcerptItem[];
  instruction?: string;
}

export interface StageMeta {
  id: PlotStageId;
  label: string;
  shortLabel: string;
  tensionY: number;
  shape: DualMarkerShape;
  desc: string;
}

export interface LiteraryWorkPreset {
  id: string;
  title: string;
  episodes: StoryEpisodeItem[];
  characters: StoryCharacterNode[];
  relations: StoryCharacterRelation[];
}
