import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { loadViewDraft, saveViewDraft } from '../../core/storage/viewDraftPersistence';
import { EcoBalanceSimEngine } from '../../engines/base-extension/BaseExtensionEngines';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { extractGradeNumber } from '../../services/content/contentPathRouter';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { CurriculumContextBridge } from '../../services/pedagogy/curriculumContextBridge';
import { ContentLoaderService } from '../../services/contentLoaderService';
import type {
  DevelopmentalScenario,
  DictionTwisterItem,
  LifeCaseItem,
} from '../../core/contracts/developmental.schema';
import { SomaticPauseModal } from '../story-player/SomaticPauseModal';

export type LifeCartridgeTabId = 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience';

interface LifeCartridgesModalProps {
  isOpen: boolean;
  initialTab?: LifeCartridgeTabId;
  onClose: () => void;
}

const FALLBACK_LAW_CASE: LifeCaseItem = {
  id: 'law_fallback',
  domain: 'law',
  title: 'Правовий орієнтир',
  prompt: 'За яким принципом захищаються особисті права учня у цифровому просторі?',
  options: [
    'Фіксація доказів та звернення до дорослих або адміністратора платформи',
    'Мовчазне ігнорування без захисту',
  ],
  correctIdx: 0,
  explanation: 'Офіційна скарга та збережені факти допомагають швидко припинити порушення.',
};

const FALLBACK_VALEOLOGY_CASE: LifeCaseItem = {
  id: 'val_fallback',
  domain: 'valeology',
  title: 'Правило зору 20–20–20',
  prompt: 'Як правильно знімати напругу очей при роботі за екраном?',
  options: [
    'Кожні 20 хвилин дивитися вдаль (~6 м) протягом 20 секунд',
    'Працювати 3 години без перерв',
  ],
  correctIdx: 0,
  explanation: 'Правило 20–20–20 розслабляє циліарний м’яз ока.',
};

const FALLBACK_RESILIENCE_CASE: LifeCaseItem = {
  id: 'res_fallback',
  domain: 'resilience',
  difficultyTier: 'adaptive',
  title: 'Спокійне мислення перед задачею',
  prompt: 'Чому коротка пауза перед складною задачею покращує точність?',
  options: [
    'Зменшує імпульсивність і допомагає побачити приховану умову',
    'Не впливає на увагу',
  ],
  correctIdx: 0,
  explanation: 'Пауза повертає контроль робочій пам’яті.',
};

const FALLBACK_TWISTER: DictionTwisterItem = {
  id: 'tw_fallback',
  text: 'Ворона проворонила вороненя, а перепел перепеленя.',
  recommendedBpm: 72,
};

const TAB_LIST: Array<{ id: LifeCartridgeTabId; icon: string; label: string }> = [
  { id: 'law', icon: '⚖️', label: 'Право' },
  { id: 'valeology', icon: '🩺', label: 'Валеологія' },
  { id: 'ecology', icon: '🌿', label: 'Екологія' },
  { id: 'diction', icon: '🎙️', label: 'Дикція та Голос' },
  { id: 'resilience', icon: '🛡️', label: 'Арена Стресостійкості' },
];

export const LifeCartridgesModal: React.FC<LifeCartridgesModalProps> = ({
  isOpen,
  initialTab = 'resilience',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LifeCartridgeTabId>(() =>
    loadViewDraft<LifeCartridgeTabId>('nush_cartridges_modal_tab_v1', 1, initialTab).value
  );
  const prevInitialTabRef = useRef(initialTab);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    saveViewDraft('nush_cartridges_modal_tab_v1', 1, activeTab);
  }, [activeTab]);
  const [packVersion, setPackVersion] = useState(0);

  // Diction metronome state
  const [twisterIdx, setTwisterIdx] = useState(0);
  const [dictionBpm, setDictionBpm] = useState(72);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [beatTick, setBeatTick] = useState(0);
  const [speechThesis, setSpeechThesis] = useState('');
  const [activeVoiceScenario, setActiveVoiceScenario] = useState<DevelopmentalScenario | null>(null);

  // Resilience Arena somatic breath phase driven from YAML breathPhases
  const [isBreathingActive, setIsBreathingActive] = useState(false);
  const [breathStepIdx, setBreathStepIdx] = useState(0);
  const [breathCompletedCount, setBreathCompletedCount] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { profile, addTraitPoints, addResilienceXp } = useProfileStore(
    useShallow((s) => ({
      profile: s.profile,
      addTraitPoints: s.addTraitPoints,
      addResilienceXp: s.addResilienceXp,
    }))
  );
  const { selectedSubjectId, currentQuestId } = useSessionStore(
    useShallow((s) => ({
      selectedSubjectId: s.selectedSubjectId,
      currentQuestId: s.currentQuestId,
    }))
  );
  const { notify } = useFeedbackStore();

  useEffect(() => {
    const onDevChange = () => setPackVersion((v) => v + 1);
    window.addEventListener('nush_developmental_change', onDevChange);
    return () => window.removeEventListener('nush_developmental_change', onDevChange);
  }, []);

  const gradeNum = extractGradeNumber(String(profile.currentGrade || 'grade_5'));
  const activeSubjectForHighlight = selectedSubjectId || profile.selectedSubjectId || '';
  const recommendedDomains = useMemo(
    () =>
      activeSubjectForHighlight
        ? CurriculumContextBridge.getRecommendedLifeDomainsForSubject(
            activeSubjectForHighlight,
            currentQuestId || undefined
          )
        : [],
    [activeSubjectForHighlight, currentQuestId]
  );
  const activeSubjectLabel = useMemo(() => {
    if (!activeSubjectForHighlight) return '';
    return ContentLoaderService.getSubjectCategoryName(
      activeSubjectForHighlight.replace(/^grade_\d+_/, '')
    );
  }, [activeSubjectForHighlight]);

  const {
    lawCases,
    valeologyCases,
    ecologyCases,
    ecologyConfig,
    resilienceCases,
    tongueTwisters,
    speechPrompts,
    voiceScenarios,
    resilienceBreathScenario,
  } = useMemo(() => {
    void packVersion;
    const law = DevelopmentalContentService.getLifeCases('law');
    const val = DevelopmentalContentService.getLifeCases('valeology');
    const eco = DevelopmentalContentService.getLifeCases('ecology');
    const res = DevelopmentalContentService.getLifeCases('resilience');
    const ecoCfg = DevelopmentalContentService.getEcologyConfig();
    const diction = DevelopmentalContentService.getDictionDrills();
    const breathSc =
      DevelopmentalContentService.getScenarioById('double-sigh-calm-444') ||
      DevelopmentalContentService.pickNextScenario('somatic_pause', gradeNum);

    return {
      lawCases: law.length > 0 ? law : [FALLBACK_LAW_CASE],
      valeologyCases: val.length > 0 ? val : [FALLBACK_VALEOLOGY_CASE],
      ecologyCases: eco,
      ecologyConfig: ecoCfg || {
        minStability: 80,
        instruction:
          '🌿 Практика екологічного сліду: виведіть біом на стабільність ≥ 80% без виснаження води.',
      },
      resilienceCases: res.length > 0 ? res : [FALLBACK_RESILIENCE_CASE],
      tongueTwisters: diction.tongueTwisters.length > 0 ? diction.tongueTwisters : [FALLBACK_TWISTER],
      speechPrompts: diction.speechPrompts,
      voiceScenarios: diction.voiceScenarios,
      resilienceBreathScenario: breathSc,
    };
  }, [packVersion, gradeNum]);

  const resilienceBreathPhases = useMemo(() => {
    const phases = resilienceBreathScenario?.breathPhases;
    if (phases && phases.length > 0) {
      return phases.map((p) => ({
        label: p.label,
        durationMs: Math.max(1500, Math.round(p.durationSec * 1000)),
      }));
    }
    return [
      { label: 'Вдих (4с)', durationMs: 4000 },
      { label: 'Тримай (4с)', durationMs: 4000 },
      { label: 'Видих (4с)', durationMs: 4000 },
    ];
  }, [resilienceBreathScenario]);

  useEffect(() => {
    if (isOpen) {
      if (initialTab && initialTab !== prevInitialTabRef.current) {
        setActiveTab(initialTab);
      }
      prevInitialTabRef.current = initialTab;
    } else {
      setMetronomeOn(false);
      setIsBreathingActive(false);
      setActiveVoiceScenario(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!metronomeOn) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    const intervalMs = Math.round((60 / dictionBpm) * 1000);
    timerRef.current = setInterval(() => {
      setBeatTick((t) => (t + 1) % 4);
    }, intervalMs);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [metronomeOn, dictionBpm]);

  useEffect(() => {
    if (!isBreathingActive || resilienceBreathPhases.length === 0) return;
    let activeIdx = 0;
    setBreathStepIdx(0);
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      const currentDur = resilienceBreathPhases[activeIdx]?.durationMs || 4000;
      timeoutId = setTimeout(() => {
        const nextIdx = (activeIdx + 1) % resilienceBreathPhases.length;
        activeIdx = nextIdx;
        setBreathStepIdx(nextIdx);
        if (nextIdx === 0) {
          setBreathCompletedCount((c) => c + 1);
          addTraitPoints('selfRegulation', 2);
        }
        scheduleNext();
      }, currentDur);
    };

    scheduleNext();
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isBreathingActive, resilienceBreathPhases, addTraitPoints]);

  const safeTwister = tongueTwisters[twisterIdx % tongueTwisters.length] || FALLBACK_TWISTER;

  const handleSelectCaseOption = (
    q: LifeCaseItem,
    optIdx: number,
    trait: 'wisdom' | 'selfRegulation' | 'resilience'
  ) => {
    const prev = answers[q.id];
    setAnswers((p) => ({ ...p, [q.id]: optIdx }));
    if (prev !== q.correctIdx && optIdx === q.correctIdx) {
      addTraitPoints(trait, 4);
      notify('✅ Правильно! +4 до риси характеру', 'success');
    }
  };

  const renderCaseList = (list: LifeCaseItem[], trait: 'wisdom' | 'selfRegulation') => (
    <div className="space-y-3">
      {list.map((q) => {
        const chosen = answers[q.id];
        const isCorrect = chosen === q.correctIdx;
        return (
          <div
            key={q.id}
            className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5"
          >
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">{q.title}</div>
            <p className="text-xs font-semibold text-[var(--text)] leading-relaxed">{q.prompt}</p>
            <div className="space-y-1.5">
              {q.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectCaseOption(q, idx, trait)}
                  className="w-full text-left p-2.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
                  style={{
                    borderColor:
                      chosen === idx
                        ? idx === q.correctIdx
                          ? 'var(--ok-border)'
                          : 'var(--err-border)'
                        : 'var(--border)',
                    backgroundColor:
                      chosen === idx
                        ? idx === q.correctIdx
                          ? 'var(--ok-bg)'
                          : 'var(--err-bg)'
                        : 'var(--surface-alt)',
                    color: 'var(--text)',
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            {chosen !== undefined && (
              <div
                className={`p-2.5 rounded-[var(--radius-sm)] border text-xs font-medium ${
                  isCorrect
                    ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                    : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                }`}
              >
                {q.explanation}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🧭 Життєві картриджі та «Арена Стресостійкості»"
      fullScreen={true}
    >
      <div className="space-y-4 max-w-[1320px] mx-auto w-full">
        {recommendedDomains.length > 0 && activeSubjectLabel && (
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">
              🎯 Актуально до ваших занять ({activeSubjectLabel}):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {recommendedDomains.map((dom) => {
                const tabMeta = TAB_LIST.find((t) => t.id === dom);
                if (!tabMeta) return null;
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setActiveTab(dom)}
                    className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-extrabold cursor-pointer ${
                      activeTab === dom
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {tabMeta.icon} {tabMeta.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
          {TAB_LIST.map((tab) => {
            const isRec = recommendedDomains.includes(tab.id);
            return (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                variant={activeTab === tab.id ? 'primary' : 'outline'}
                onClick={() => setActiveTab(tab.id)}
                className="text-xs font-bold"
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                {isRec && <span className="text-[10px] opacity-80">★</span>}
              </Button>
            );
          })}
        </div>

        {activeTab === 'law' && (
          <div className="space-y-3">
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold">
              ⚖️ Автономний картридж правової грамотності: ситуаційні кейси про дієздатність, авторське право та цифрову безпеку.
            </div>
            {renderCaseList(lawCases, 'wisdom')}
          </div>
        )}

        {activeTab === 'valeology' && (
          <div className="space-y-3">
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold">
              🩺 Картридж здоров’я (валеологія): постава, правило зору 20–20–20 та протоколи першої допомоги.
            </div>
            {renderCaseList(valeologyCases, 'selfRegulation')}
          </div>
        )}

        {activeTab === 'ecology' && (
          <div className="space-y-4">
            <EcoBalanceSimEngine
              config={{
                minStability: ecologyConfig.minStability,
                instruction: ecologyConfig.instruction,
              }}
              onSubmitAnswer={() => {
                addTraitPoints('wisdom', 5);
                notify('🌿 Екобаланс досягнуто! +5 до мудрості.', 'success');
              }}
            />
            {ecologyCases.length > 0 && renderCaseList(ecologyCases, 'wisdom')}
          </div>
        )}

        {activeTab === 'diction' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--primary-dark)]">
                  🎙️ Тренажер артикуляції під візуальний метроном
                </span>
                <span className="font-mono text-xs font-black">
                  {dictionBpm} уд/хв{safeTwister.focusSounds ? ` · звуки ${safeTwister.focusSounds}` : ''}
                </span>
              </div>

              <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-sm font-black text-center">
                «{safeTwister.text}»
              </div>

              <div className="flex items-center justify-center gap-2">
                {[0, 1, 2, 3].map((dot) => (
                  <span
                    key={dot}
                    className="w-4 h-4 rounded-full border border-[var(--border)] transition-transform"
                    style={{
                      backgroundColor:
                        metronomeOn && beatTick === dot ? 'var(--accent)' : 'var(--surface-alt)',
                      transform: metronomeOn && beatTick === dot ? 'scale(1.25)' : 'scale(1)',
                    }}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="range"
                  min={50}
                  max={120}
                  step={4}
                  value={dictionBpm}
                  onChange={(e) => setDictionBpm(Number(e.target.value))}
                  className="settings-range max-w-[200px]"
                  aria-label="Темп метронома"
                />
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={metronomeOn ? 'accent' : 'primary'}
                    onClick={() => setMetronomeOn((v) => !v)}
                  >
                    {metronomeOn ? '⏹ Зупинити метроном' : '▶ Запустити ритм'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const nextIdx = (twisterIdx + 1) % tongueTwisters.length;
                      setTwisterIdx(nextIdx);
                      const nextBpm = tongueTwisters[nextIdx]?.recommendedBpm;
                      if (nextBpm) setDictionBpm(nextBpm);
                    }}
                  >
                    ↻ Інша скоромовка ({(twisterIdx % tongueTwisters.length) + 1}/{tongueTwisters.length})
                  </Button>
                </div>
              </div>
            </div>

            {voiceScenarios.length > 0 && (
              <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[var(--primary-dark)]">
                    🎶 Постановка голосу граючись та розвиток мовлення ({voiceScenarios.length} вправ)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {voiceScenarios.map((sc) => (
                    <div
                      key={sc.id}
                      className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-extrabold text-[var(--text)]">{sc.title}</div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug">{sc.subtitle}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveVoiceScenario(sc)}
                      >
                        ▶ Виконати ({sc.durationSec} с)
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                {speechPrompts[0]?.title || 'Конструктор короткої промови (15 секунд):'}
              </div>
              {speechPrompts[0]?.prompt && (
                <p className="text-[11px] text-[var(--text-muted)]">{speechPrompts[0].prompt}</p>
              )}
              <textarea
                rows={2}
                value={speechThesis}
                onChange={(e) => setSpeechThesis(e.target.value)}
                placeholder={
                  speechPrompts[0]?.placeholder ||
                  'Теза (1 речення) → Конкретний приклад → Заклик до дії...'
                }
                className="w-full p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-medium"
              />
            </div>
          </div>
        )}

        {activeTab === 'resilience' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 flex-prose-safe">
                <div className="text-xs font-extrabold uppercase">
                  {resilienceBreathScenario?.title || '🌬️ Соматичне відновлення перед викликом'}
                </div>
                <p className="text-xs font-medium">
                  Складна задача — це тренування «бажаного зусилля». Поточна фаза:{' '}
                  <strong>
                    {isBreathingActive
                      ? resilienceBreathPhases[breathStepIdx]?.label || 'Дихання'
                      : 'Готовий до фокусування'}
                  </strong>{' '}
                  (циклів: {breathCompletedCount}).
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={isBreathingActive ? 'accent' : 'primary'}
                onClick={() => setIsBreathingActive((v) => !v)}
              >
                {isBreathingActive ? '⏸ Завершити дихання' : '🌬️ 12-сек дихальна пауза'}
              </Button>
            </div>

            <div className="space-y-3">
              {resilienceCases.map((ch) => {
                const chosen = answers[ch.id];
                const isRight = chosen === ch.correctIdx;
                return (
                  <div
                    key={ch.id}
                    className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--primary-dark)]">{ch.title}</span>
                      <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
                        {ch.difficultyTier === 'resilience_arena' ? 'Рівень: Арена' : 'Рівень: Адаптивний'}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[var(--text)] leading-relaxed">{ch.prompt}</p>
                    <div className="grid sm:grid-cols-3 gap-2">
                      {ch.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            const prev = answers[ch.id];
                            setAnswers((p) => ({ ...p, [ch.id]: idx }));
                            if (prev !== ch.correctIdx && idx === ch.correctIdx) {
                              addTraitPoints('resilience', 6);
                              notify('🛡️ Задача «Бажаного зусилля» подолана! +6 до стійкості.', 'success');
                            }
                          }}
                          className="p-2.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer"
                          style={{
                            borderColor:
                              chosen === idx
                                ? idx === ch.correctIdx
                                  ? 'var(--ok-border)'
                                  : 'var(--err-border)'
                                : 'var(--border)',
                            backgroundColor:
                              chosen === idx
                                ? idx === ch.correctIdx
                                  ? 'var(--ok-bg)'
                                  : 'var(--err-bg)'
                                : 'var(--surface-alt)',
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {chosen !== undefined && (
                      <div
                        className={`p-2.5 rounded-[var(--radius-sm)] border text-xs font-medium ${
                          isRight
                            ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                            : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        }`}
                      >
                        {ch.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {activeVoiceScenario && (
        <SomaticPauseModal
          isOpen={true}
          scenario={activeVoiceScenario}
          onComplete={() => {
            DevelopmentalContentService.recordRecentScenarioId(activeVoiceScenario.id);
            const rewardXp = activeVoiceScenario.reward?.resilienceXp ?? 15;
            const trait = activeVoiceScenario.reward?.trait ?? 'selfRegulation';
            const pts = activeVoiceScenario.reward?.traitPoints ?? 10;
            addResilienceXp(rewardXp);
            addTraitPoints(trait, pts);
            notify(`🎙️ Вправу «${activeVoiceScenario.title}» завершено! +${pts} балів`, 'success');
            setActiveVoiceScenario(null);
          }}
          onClose={() => setActiveVoiceScenario(null)}
        />
      )}
    </Modal>
  );
};
