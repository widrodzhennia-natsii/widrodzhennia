import type { EngineWrongAttemptDetails } from '../../core/contracts/engine.contract';
import { LITERARY_DEVICES, PLOT_STAGES } from './presets';
import type {
  LiteraryDeviceId,
  PlotStageId,
  RelationTypeId,
  StoryArcMode,
  StoryCharacterRelation,
  StoryEpisodeItem,
  StoryExcerptItem,
} from './types';

export interface StoryArcVerifyOutcome {
  ok: boolean;
  feedback: string;
  submitPayload?: Record<string, unknown>;
  wrongAttempt?: EngineWrongAttemptDetails;
}

export function verifyStoryArcState(params: {
  activeMode: StoryArcMode;
  storyTitle: string;
  episodes: StoryEpisodeItem[];
  stageAssignments: Partial<Record<PlotStageId, string>>;
  excerpts: StoryExcerptItem[];
  deviceChoices: Record<string, LiteraryDeviceId>;
  relations: StoryCharacterRelation[];
  relationChoices: Record<string, RelationTypeId>;
}): StoryArcVerifyOutcome {
  const {
    activeMode,
    storyTitle,
    episodes,
    stageAssignments,
    excerpts,
    deviceChoices,
    relations,
    relationChoices,
  } = params;

  if (activeMode === 'plot_arc') {
    const missing = PLOT_STAGES.filter((s) => !stageAssignments[s.id]);
    if (missing.length > 0) {
      const hint = `Заповніть усі 5 етапів сюжету (залишилося: ${missing.map((m) => m.label).join(', ')}).`;
      return {
        ok: false,
        feedback: `📖 ${hint}`,
        wrongAttempt: {
          signature: 'story_plot_incomplete',
          expected: 5,
          actual: 5 - missing.length,
          misconceptionHint: hint,
        },
      };
    }

    const wrong = PLOT_STAGES.filter((s) => {
      const ep = episodes.find((e) => e.id === stageAssignments[s.id]);
      return !ep || ep.expectedStage !== s.id;
    });

    if (wrong.length === 0) {
      return {
        ok: true,
        feedback: '✅ Композиційна дуга твору побудована точно: від експозиції до кульмінації й розв’язки!',
        submitPayload: { mode: 'plot_arc', storyTitle, stageAssignments },
      };
    }

    const hint = `Перевірте позиції: ${wrong.map((w) => w.label).join(', ')}. Подумайте, де напруга досягає найвищої точки.`;
    return {
      ok: false,
      feedback: `🔍 ${hint}`,
      wrongAttempt: {
        signature: 'story_plot_order_error',
        expected: PLOT_STAGES.map((s) => s.id),
        actual: wrong.map((w) => w.id),
        misconceptionHint: hint,
      },
    };
  }

  if (activeMode === 'literary_devices') {
    const unanswered = excerpts.filter((ex) => !deviceChoices[ex.id]);
    if (unanswered.length > 0) {
      const hint = `Визначте художній засіб для всіх уривків (залишилося: ${unanswered.length}).`;
      return {
        ok: false,
        feedback: `✨ ${hint}`,
        wrongAttempt: {
          signature: 'literary_devices_incomplete',
          expected: excerpts.length,
          actual: excerpts.length - unanswered.length,
          misconceptionHint: hint,
        },
      };
    }

    const wrongDevs = excerpts.filter((ex) => deviceChoices[ex.id] !== ex.expectedDevice);
    if (wrongDevs.length === 0) {
      return {
        ok: true,
        feedback: '✅ Усі художні засоби (епітети, порівняння, метафори, уособлення) визначено точно!',
        submitPayload: { mode: 'literary_devices', deviceChoices },
      };
    }

    const first = wrongDevs[0];
    const expectedMeta = LITERARY_DEVICES.find((d) => d.id === first.expectedDevice);
    return {
      ok: false,
      feedback: `🔎 Перевірте уривок ${first.quote.slice(0, 36)}… ${expectedMeta?.hint || ''}`,
      wrongAttempt: {
        signature: `literary_device_${first.id}`,
        expected: first.expectedDevice,
        actual: deviceChoices[first.id],
        misconceptionHint: expectedMeta?.hint || 'Зверніть увагу на спосіб створення образу в тексті.',
      },
    };
  }

  const editableRels = relations.filter((r) => r.editable !== false);
  const unanswered = editableRels.filter((r) => !relationChoices[r.id]);
  if (unanswered.length > 0) {
    const hint = `Оберіть тип зв’язку для всіх виділених пар персонажів (залишилося: ${unanswered.length}).`;
    return {
      ok: false,
      feedback: `🕸️ ${hint}`,
      wrongAttempt: {
        signature: 'story_relations_incomplete',
        expected: editableRels.length,
        actual: editableRels.length - unanswered.length,
        misconceptionHint: hint,
      },
    };
  }

  const wrongRels = editableRels.filter((r) => relationChoices[r.id] !== r.expectedType);
  if (wrongRels.length === 0) {
    return {
      ok: true,
      feedback: '✅ Карта зв’язків між персонажами складена безпомилково!',
      submitPayload: { mode: 'character_map', storyTitle, relationChoices },
    };
  }

  const hint = `Уточніть ${wrongRels.length} зв’язок(и) між героями за змістом твору.`;
  return {
    ok: false,
    feedback: `🔎 ${hint}`,
    wrongAttempt: {
      signature: 'story_relations_mismatch',
      expected: wrongRels.map((r) => ({ id: r.id, expected: r.expectedType })),
      actual: wrongRels.map((r) => ({ id: r.id, chosen: relationChoices[r.id] })),
      misconceptionHint: hint,
    },
  };
}
