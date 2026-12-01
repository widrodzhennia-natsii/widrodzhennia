import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface PblRubricItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface PblProject {
  id: string;
  title: string;
  domain: string;
  ageMode: 'school' | 'adult';
  idea: string;
  planHypothesis: string;
  factsAndNotes: string;
  rubricChecks: PblRubricItem[];
  summaryConclusion: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

export const PBL_DEFAULT_RUBRIC: PblRubricItem[] = [
  { id: 'r_goal', label: 'Мета проєкту чітка та вимірювана', checked: false },
  { id: 'r_facts', label: 'Наведено факти або розрахунки без викривлень', checked: false },
  { id: 'r_real', label: 'Результат перевірено у реальному житті чи експерименті', checked: false },
  { id: 'r_reflect', label: 'Зроблено висновок, що можна покращити наступного разу', checked: false },
];

export const PBL_STARTER_TEMPLATES: Array<Omit<PblProject, 'id' | 'createdAt' | 'updatedAt' | 'completed'>> = [
  {
    title: 'Домашній тиждень економії електроенергії',
    domain: 'Фізика / Побут',
    ageMode: 'school',
    idea: 'Перевірити, скільки кВт·год можна заощадити за 7 днів, вимикаючи зайві прилади й оптимізуючи освітлення.',
    planHypothesis: 'Гіпотеза: зменшимо добове споживання на 10–15% за рахунок контролю режиму очікування та LED-ламп.',
    factsAndNotes: '',
    rubricChecks: PBL_DEFAULT_RUBRIC.map((r) => ({ ...r })),
    summaryConclusion: '',
  },
  {
    title: 'Міні-дослідження якості питної води вдома',
    domain: 'Хімія / Екологія',
    ageMode: 'school',
    idea: 'Порівняти прозорість, запах, жорсткість (за накипом або тест-смужками) водопровідної, фільтрованої та бутильованої води.',
    planHypothesis: 'Фільтрована вода матиме нижчий рівень накипу та кращі органолептичні показники.',
    factsAndNotes: '',
    rubricChecks: PBL_DEFAULT_RUBRIC.map((r) => ({ ...r })),
    summaryConclusion: '',
  },
  {
    title: 'Резюме компетентностей та план кар’єрного проєкту',
    domain: 'Самоосвіта / Кар’єра',
    ageMode: 'adult',
    idea: 'Сформувати доказ практичних навичок для нової спеціальності або проєкту на основі пройдених кейсів і симуляцій.',
    planHypothesis: 'Поєднання 3 конкретних кейсів + виміряного результату робить резюме переконливим без загальних кліше.',
    factsAndNotes: '',
    rubricChecks: PBL_DEFAULT_RUBRIC.map((r) => ({ ...r })),
    summaryConclusion: '',
  },
];

interface PblPortfolioState {
  projects: PblProject[];
  activeProjectId: string | null;
  setActiveProject: (id: string | null) => void;
  createProjectFromTemplate: (templateIndex?: number, customTitle?: string) => string;
  createProjectFromCustomTemplate: (
    template: Omit<PblProject, 'id' | 'createdAt' | 'updatedAt' | 'completed'>
  ) => string;
  updateProject: (id: string, patch: Partial<PblProject>) => void;
  toggleRubricCheck: (projectId: string, rubricId: string) => void;
  appendNotesToProject: (projectId: string, notesText: string) => void;
  markProjectCompleted: (projectId: string, completed: boolean) => void;
  deleteProject: (id: string) => void;
  replaceAllProjects: (projects: PblProject[]) => void;
}

const seedInitialProject = (): PblProject => {
  const tpl = PBL_STARTER_TEMPLATES[0];
  const now = Date.now();
  return {
    ...tpl,
    id: `pbl_seed_1`,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
};

export const usePblPortfolioStore = create<PblPortfolioState>()(
  persist(
    (set) => ({
      projects: [seedInitialProject()],
      activeProjectId: 'pbl_seed_1',

      setActiveProject: (id) => set({ activeProjectId: id }),

      createProjectFromTemplate: (templateIndex, customTitle) => {
        const tpl =
          templateIndex !== undefined && PBL_STARTER_TEMPLATES[templateIndex]
            ? PBL_STARTER_TEMPLATES[templateIndex]
            : null;
        const id = `pbl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const now = Date.now();
        const project: PblProject = tpl
          ? {
              ...tpl,
              id,
              title: customTitle?.trim() || tpl.title,
              rubricChecks: tpl.rubricChecks.map((r) => ({ ...r, checked: false })),
              completed: false,
              createdAt: now,
              updatedAt: now,
            }
          : {
              id,
              title: customTitle?.trim() || 'Мій новий практичний проєкт',
              domain: 'Практика',
              ageMode: 'school',
              idea: '',
              planHypothesis: '',
              factsAndNotes: '',
              rubricChecks: PBL_DEFAULT_RUBRIC.map((r) => ({ ...r })),
              summaryConclusion: '',
              completed: false,
              createdAt: now,
              updatedAt: now,
            };

        set((state) => ({
          projects: [project, ...state.projects],
          activeProjectId: id,
        }));
        return id;
      },

      createProjectFromCustomTemplate: (tpl) => {
        const id = `pbl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const now = Date.now();
        const project: PblProject = {
          ...tpl,
          id,
          rubricChecks: tpl.rubricChecks.map((r) => ({ ...r, checked: false })),
          completed: false,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          projects: [project, ...state.projects],
          activeProjectId: id,
        }));
        return id;
      },

      updateProject: (id, patch) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p
          ),
        })),

      toggleRubricCheck: (projectId, rubricId) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  updatedAt: Date.now(),
                  rubricChecks: p.rubricChecks.map((r) =>
                    r.id === rubricId ? { ...r, checked: !r.checked } : r
                  ),
                }
              : p
          ),
        })),

      appendNotesToProject: (projectId, notesText) =>
        set((state) => ({
          projects: state.projects.map((p) => {
            if (p.id !== projectId) return p;
            const trimmed = notesText.trim();
            if (!trimmed) return p;
            const sep = p.factsAndNotes.trim() ? '\n\n' : '';
            return {
              ...p,
              factsAndNotes: `${p.factsAndNotes.trim()}${sep}${trimmed}`,
              updatedAt: Date.now(),
            };
          }),
        })),

      markProjectCompleted: (projectId, completed) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId ? { ...p, completed, updatedAt: Date.now() } : p
          ),
        })),

      deleteProject: (id) =>
        set((state) => {
          const remaining = state.projects.filter((p) => p.id !== id);
          return {
            projects: remaining,
            activeProjectId:
              state.activeProjectId === id ? remaining[0]?.id || null : state.activeProjectId,
          };
        }),

      replaceAllProjects: (projects) =>
        set({
          projects,
          activeProjectId: projects[0]?.id || null,
        }),
    }),
    {
      name: 'nush_pbl_projects_v1',
    }
  )
);
