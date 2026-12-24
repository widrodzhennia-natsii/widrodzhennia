import type { ActiveView } from './appTypes';

export const CANONICAL_ACTIVE_VIEWS = [
  'doors',
  'bookshelf',
  'subject_hub',
  'game',
  'author_studio',
  'question_bank',
  'simulator_lab',
] as const satisfies readonly ActiveView[];

const VALID_VIEW_SET = new Set<string>(CANONICAL_ACTIVE_VIEWS);

/**
 * Нормалізує збережений або зовнішній ідентифікатор екрана.
 * Застарілий аліас `chapter_map` м’яко мапиться на `subject_hub` на межі читання.
 */
export function normalizeActiveView(raw: unknown): ActiveView {
  if (raw === 'chapter_map') return 'subject_hub';
  if (typeof raw === 'string' && VALID_VIEW_SET.has(raw)) {
    return raw as ActiveView;
  }
  return 'doors';
}

export interface BackViewContext {
  activeView: ActiveView;
  simulatorLabReturnView?: ActiveView;
  authorStudioReturnView?: ActiveView;
}

/**
 * Єдине детерміноване правило переходу «Назад» для кнопки в шапці й системної історії.
 */
export function resolveBackView({
  activeView,
  simulatorLabReturnView,
  authorStudioReturnView,
}: BackViewContext): ActiveView {
  switch (activeView) {
    case 'simulator_lab': {
      const target = simulatorLabReturnView ? normalizeActiveView(simulatorLabReturnView) : 'doors';
      return target === 'simulator_lab' ? 'doors' : target;
    }
    case 'author_studio': {
      const target = authorStudioReturnView
        ? normalizeActiveView(authorStudioReturnView)
        : 'bookshelf';
      return target === 'author_studio' ? 'bookshelf' : target;
    }
    case 'game':
    case 'question_bank':
      return 'subject_hub';
    case 'subject_hub':
      return 'bookshelf';
    case 'bookshelf':
    case 'doors':
    default:
      return 'doors';
  }
}
