import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/ui/Button';
import { useProfileStore } from '../../core/state/useProfileStore';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { CurriculumContextBridge } from '../../services/pedagogy/curriculumContextBridge';

export interface RealWorldBridgeSpec {
  kind: 'ask_teacher' | 'family_mission';
  prompt: string;
}

interface RealWorldBridgeCardProps {
  questId: string;
  questTitle?: string;
  subjectId?: string;
  customTeacherHook?: string;
  customFamilyMission?: string;
}

function getContextualBridges(
  questId: string,
  subjectId: string,
  questTitle: string,
  customTeacher?: string,
  customFamily?: string
): { teacherPrompts: string[]; familyMission: string; familySteps: string[] } {
  const subj = subjectId.toLowerCase();
  const presets = DevelopmentalContentService.getBridgePresets();
  const chapterMeta = CurriculumContextBridge.getChapterMeta(questId, subjectId);
  const keyPairs = CurriculumContextBridge.extractLessonKeyPairs(questId, subjectId);
  const firstPair = keyPairs[0];
  const anchorConcept = firstPair
    ? `${firstPair.left} (${firstPair.right})`
    : '';

  const resolvedTeacher = customTeacher || chapterMeta?.teacherHook;
  const resolvedFamily = customFamily || chapterMeta?.familyMission;

  const matchPreset = () => {
    if (subj.includes('math')) return presets.find((p) => p.subjectKey === 'math');
    if (subj.includes('ukrainian')) return presets.find((p) => p.subjectKey === 'ukrainian');
    if (subj.includes('history')) return presets.find((p) => p.subjectKey === 'history');
    if (subj.includes('cyber') || subj.includes('info')) return presets.find((p) => p.subjectKey === 'cyber');
    return presets.find((p) => p.subjectKey === 'general');
  };

  const preset = matchPreset() || presets[0];
  const contextualTeacherFallback = anchorConcept
    ? `Як правило «${anchorConcept}» з теми «${questTitle}» застосовується в реальних задачах поза школою?`
    : undefined;
  const contextualFamilyFallback = anchorConcept
    ? `Розкажіть рідним за 60 секунд про «${anchorConcept}» з уроку «${questTitle}» і знайдіть 1 приклад удома.`
    : undefined;

  if (preset) {
    const interpolatedPrompts = preset.teacherPrompts.map((p) =>
      p.replace(/\{\{questTitle\}\}/g, questTitle)
    );
    const primaryTeacher = resolvedTeacher || contextualTeacherFallback;
    return {
      teacherPrompts: primaryTeacher
        ? [primaryTeacher, ...interpolatedPrompts.filter((p) => p !== primaryTeacher)]
        : interpolatedPrompts,
      familyMission:
        resolvedFamily ||
        contextualFamilyFallback ||
        preset.familyMission.replace(/\{\{questTitle\}\}/g, questTitle),
      familySteps: preset.familySteps,
    };
  }

  return {
    teacherPrompts: [
      resolvedTeacher ||
        contextualTeacherFallback ||
        `Як знання з теми «${questTitle}» допомагають у реальних професіях або повсякденних рішеннях?`,
    ],
    familyMission:
      resolvedFamily ||
      contextualFamilyFallback ||
      `Поясніть комусь із рідних за 60 секунд головне відкриття теми «${questTitle}».`,
    familySteps: ['Стисло розповісти головну ідею уроку своїми словами'],
  };
}

export const RealWorldBridgeCard: React.FC<RealWorldBridgeCardProps> = ({
  questId,
  questTitle = 'Урок',
  subjectId = '',
  customTeacherHook,
  customFamilyMission,
}) => {
  const { addJournalEntry, addResilienceXp, addTraitPoints } = useProfileStore(
    useShallow((s) => ({
      addJournalEntry: s.addJournalEntry,
      addResilienceXp: s.addResilienceXp,
      addTraitPoints: s.addTraitPoints,
    }))
  );
  const [activeBridge, setActiveBridge] = useState<'teacher' | 'family'>('teacher');

  const content = useMemo(
    () => getContextualBridges(questId, subjectId, questTitle, customTeacherHook, customFamilyMission),
    [questId, subjectId, questTitle, customTeacherHook, customFamilyMission]
  );

  const [teacherDraft, setTeacherDraft] = useState(content.teacherPrompts[0]);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [savedTeacher, setSavedTeacher] = useState(false);
  const [familyChecks, setFamilyChecks] = useState<boolean[]>(() =>
    content.familySteps.map(() => false)
  );
  const [missionDone, setMissionDone] = useState(false);

  const handleCopyQuestion = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(teacherDraft);
        setCopiedMsg(true);
        window.setTimeout(() => setCopiedMsg(false), 1800);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveTeacherQuestion = () => {
    if (!teacherDraft.trim() || savedTeacher) return;
    addJournalEntry({
      taskTitle: `Запитання до вчителя (${questTitle})`,
      reflectionText: teacherDraft.trim(),
      traitBoosted: 'Допитливість +5',
    });
    addTraitPoints('curiosity', 5);
    setSavedTeacher(true);
  };

  const handleCompleteFamilyMission = () => {
    if (missionDone) return;
    addJournalEntry({
      taskTitle: `Сімейна місія (${questTitle})`,
      reflectionText: content.familyMission,
      traitBoosted: 'Співпраця +8 · Стійкість +15 XP',
    });
    addTraitPoints('collaboration', 8);
    addResilienceXp(15);
    setMissionDone(true);
  };

  return (
    <div
      className="p-4 rounded-[var(--radius-md)] bg-[var(--surface-alt)] border border-[var(--border-hover)] text-left space-y-3 no-print"
      aria-label="Живі містки у реальний світ"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--primary-dark)]">
            🌉 Живий місток у реальний світ
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-semibold">
            Перенесіть ідеї уроку в клас і родинну практику поза екраном
          </p>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-extrabold">
          <button
            type="button"
            onClick={() => setActiveBridge('teacher')}
            className={`px-2.5 py-1 rounded-[var(--radius-sm)] border cursor-pointer transition-colors ${
              activeBridge === 'teacher'
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            🙋 Запитай у вчителя
          </button>
          <button
            type="button"
            onClick={() => setActiveBridge('family')}
            className={`px-2.5 py-1 rounded-[var(--radius-sm)] border cursor-pointer transition-colors ${
              activeBridge === 'family'
                ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            🏡 Сімейна місія
          </button>
        </div>
      </div>

      {activeBridge === 'teacher' ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {content.teacherPrompts.map((prompt, idx) => (
              <button
                key={`${questId}_tp_${idx}`}
                type="button"
                onClick={() => {
                  setTeacherDraft(prompt);
                  setSavedTeacher(false);
                }}
                className="text-left px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[11px] font-semibold text-[var(--text)] cursor-pointer"
              >
                💬 Ідея {idx + 1}: {prompt.slice(0, 68)}…
              </button>
            ))}
          </div>

          <textarea
            value={teacherDraft}
            onChange={(e) => {
              setTeacherDraft(e.target.value);
              setSavedTeacher(false);
            }}
            rows={2}
            className="input-field text-xs py-2 px-3"
            aria-label="Текст запитання для обговорення з учителем"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCopyQuestion}>
              {copiedMsg ? '✓ Скопійовано' : '📋 Копіювати запитання'}
            </Button>
            <Button
              type="button"
              variant={savedTeacher ? 'outline' : 'primary'}
              size="sm"
              disabled={savedTeacher || !teacherDraft.trim()}
              onClick={handleSaveTeacherQuestion}
            >
              {savedTeacher ? '✓ Збережено в щоденник' : '📓 Зберегти у щоденник (+5 Допитливість)'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-xs font-bold text-[var(--text)] leading-relaxed">
            {content.familyMission}
          </div>

          <div className="space-y-1.5">
            {content.familySteps.map((stepText, idx) => (
              <label
                key={idx}
                className="flex items-start gap-2 text-xs font-semibold text-[var(--text)] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(familyChecks[idx])}
                  onChange={() =>
                    setFamilyChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                  }
                  className="accent-[var(--accent)] w-4 h-4 mt-0.5 cursor-pointer"
                />
                <span>{stepText}</span>
              </label>
            ))}
          </div>

          <Button
            type="button"
            variant={missionDone ? 'outline' : 'primary'}
            size="sm"
            disabled={missionDone}
            onClick={handleCompleteFamilyMission}
          >
            {missionDone
              ? '✅ Родинну місію зафіксовано!'
              : '🏡 Зафіксувати виконання поза екраном (+15 XP)'}
          </Button>
        </div>
      )}
    </div>
  );
};
