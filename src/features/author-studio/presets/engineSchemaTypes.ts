export type EngineParamRole =
  | 'mode_behavior'
  | 'initial_state'
  | 'target_goal'
  | 'difficulty_tolerance'
  | 'visual_labels';

export type EngineParamControlType =
  | 'number'
  | 'text'
  | 'textarea'
  | 'select'
  | 'boolean'
  | 'number_array'
  | 'string_array'
  | 'pair_list'
  | 'step_list'
  | 'point'
  | 'grid_cells';

export interface EngineParamOption {
  value: string | number;
  label: string;
}

export interface EngineParamSchema {
  key: string;
  label: string;
  hint: string;
  role: EngineParamRole;
  controlType: EngineParamControlType;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: EngineParamOption[];
  defaultValue?: any;
  /** Відображати лише коли config.mode (або defaultValue) входить у цей список */
  visibleWhenModes?: string[];
  /** Додаткова умова видимості за будь-яким іншим ключем конфігу */
  visibleWhen?: {
    key: string;
    equals: string | number | boolean;
  };
  /** Назви ключів для pair_list / step_list (наприклад leftKey='left', rightKey='right') */
  itemLeftKey?: string;
  itemRightKey?: string;
  itemLeftLabel?: string;
  itemRightLabel?: string;
}

export interface EngineSchemaDefinition {
  engineId: string;
  summaryHint: string;
  params: EngineParamSchema[];
}

export const ENGINE_PARAM_ROLE_LABELS: Record<EngineParamRole, { title: string; icon: string }> = {
  mode_behavior: { title: 'Режим роботи', icon: '🎛️' },
  initial_state: { title: 'Початкові умови на старті', icon: '🧩' },
  target_goal: { title: 'Яка відповідь / ціль зараховується', icon: '🎯' },
  difficulty_tolerance: { title: 'Складність і похибка', icon: '⚖️' },
  visual_labels: { title: 'Підписи та оформлення', icon: '🏷️' },
};
