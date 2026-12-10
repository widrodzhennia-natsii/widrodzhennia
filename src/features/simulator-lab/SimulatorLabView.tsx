import React, { Suspense, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { EngineRegistry } from '../../engines/registry';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useEconomyAccountsStore } from '../economy/useEconomyAccountsStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import {
  getSimulatorCatalog,
  LAB_GRADE_FILTERS,
  LAB_SUBJECT_FILTERS,
  LabGradeBand,
  LabSubjectId,
  SimulatorCatalogItem,
} from './simulatorPresetsCatalog';

interface SimulatorLabViewProps {
  onBack: () => void;
}

const UNLOCKED_LAB_PRESETS_KEY = 'nush_unlocked_lab_presets_v1';

function loadUnlockedPresets(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(UNLOCKED_LAB_PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const SimulatorLabView: React.FC<SimulatorLabViewProps> = ({ onBack }) => {
  const catalog = useMemo(() => getSimulatorCatalog(), []);
  const { addResources } = useProfileStore();
  const { accounts, depositEarnings, spendInvestmentForUnlock } = useEconomyAccountsStore();
  const { notify } = useFeedbackStore();

  const [subjectFilter, setSubjectFilter] = useState<'all' | LabSubjectId>('all');
  const [gradeFilter, setGradeFilter] = useState<'all' | LabGradeBand>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEngineId, setSelectedEngineId] = useState<string | null>(null);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [labNonce, setLabNonce] = useState(1);
  const [unlockedKeys, setUnlockedKeys] = useState<string[]>(loadUnlockedPresets);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false;
      if (gradeFilter !== 'all' && !item.gradeBands.includes(gradeFilter)) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.engineId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, subjectFilter, gradeFilter, searchQuery]);

  const activeItem: SimulatorCatalogItem | null = useMemo(
    () => catalog.find((c) => c.engineId === selectedEngineId) || null,
    [catalog, selectedEngineId]
  );

  const activePreset = activeItem
    ? activeItem.presets[selectedPresetIdx] || activeItem.presets[0]
    : null;

  const activeUnlockKey =
    activeItem && activePreset ? `${activeItem.engineId}::${activePreset.id}` : '';
  const isPresetLocked = Boolean(
    activePreset?.unlockCostInvestment &&
      activePreset.unlockCostInvestment > 0 &&
      !unlockedKeys.includes(activeUnlockKey)
  );

  const ActiveEngineComponent = activeItem ? EngineRegistry.getComponent(activeItem.engineId) : null;

  const handleOpenEngine = (item: SimulatorCatalogItem) => {
    setSelectedEngineId(item.engineId);
    setSelectedPresetIdx(0);
    setLabNonce(1);
  };

  const handleUnlockPreset = () => {
    if (!activeItem || !activePreset || !activePreset.unlockCostInvestment) return;
    const cost = activePreset.unlockCostInvestment;
    const ok = spendInvestmentForUnlock(
      cost,
      `Лабораторія: «${activeItem.title} — ${activePreset.label}»`
    );
    if (!ok) {
      notify(
        `Недостатньо інвестиційного капіталу (потрібно ${cost} ⚡, у вас ${accounts.investment}). Заробляйте на уроках!`,
        'warning'
      );
      return;
    }
    const next = [...unlockedKeys, activeUnlockKey];
    setUnlockedKeys(next);
    try {
      localStorage.setItem(UNLOCKED_LAB_PRESETS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    notify(`Дослідницький режим «${activePreset.label}» відкрито!`, 'success');
  };

  const handleLabSubmit = (isCorrect: boolean, feedback?: string) => {
    if (!activeItem || !activePreset) return;
    if (!isCorrect) {
      notify(feedback || 'Спробуйте скоригувати параметри моделі й перевірити ще раз.', 'warning');
      return;
    }
    const signature = `sim_lab::${activeItem.engineId}::${activePreset.id}::v${labNonce}`;
    const res = depositEarnings({
      signature,
      baseAmount: 6,
      details: 1,
      label: `Лабораторія: ${activeItem.title} (${activePreset.label})`,
      kind: 'variant_earn',
    });
    if (res.awarded) {
      addResources({ energy: 1 });
      notify(
        `Чудовий експеримент! Нараховано +${res.credited.operating + res.credited.reserve + res.credited.investment} балів та +1 деталь майстерні.`,
        'success'
      );
    } else {
      notify(
        'Правильно виконано! Натисніть «Новий варіант», щоб закріпити навичку або обрати інший пресет.',
        'info'
      );
    }
  };

  return (
    <div className="space-y-4 max-w-[1200px] mx-auto py-2">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)]">
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={onBack}>
            ← Назад
          </Button>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-[var(--primary-dark)]">
              🧪 Лабораторія симуляторів
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Вільний доступ до {catalog.length} інтерактивних моделей без прив’язки до конкретного уроку
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
          <span className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
            💼 Інвестиції: {accounts.investment}
          </span>
          {activeItem && (
            <Button variant="outline" size="sm" onClick={() => setSelectedEngineId(null)}>
              📋 Усі {catalog.length} симуляторів
            </Button>
          )}
        </div>
      </div>

      {activeItem && activePreset ? (
        <section className="space-y-3">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] p-2.5 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--primary-dark)]">
                {activeItem.icon} {activeItem.title}
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLabNonce((n) => n + 1)}
              >
                🔄 Нова спроба (#{labNonce})
              </Button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{activeItem.description}</p>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              {activeItem.presets.map((preset, idx) => {
                const pKey = `${activeItem.engineId}::${preset.id}`;
                const locked =
                  Boolean(preset.unlockCostInvestment) && !unlockedKeys.includes(pKey);
                return (
                  <Button
                    key={preset.id}
                    size="sm"
                    variant={idx === selectedPresetIdx ? 'accent' : 'outline'}
                    onClick={() => {
                      setSelectedPresetIdx(idx);
                      setLabNonce((n) => n + 1);
                    }}
                  >
                    {locked ? '🔒 ' : ''}
                    {preset.label} ({preset.difficulty})
                  </Button>
                );
              })}
            </div>

            <div className="px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-xs sm:text-sm font-bold">
              🎯 Завдання: {activePreset.instruction}
            </div>
          </div>

          {isPresetLocked ? (
            <div className="p-4 sm:p-5 rounded-[var(--radius-md)] border border-dashed border-[var(--border)] bg-[var(--surface)] text-center space-y-3">
              <p className="text-sm font-extrabold text-[var(--primary-dark)]">
                🔒 Дослідницький рівень «{activePreset.label}»
              </p>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Базовий і поглиблений режими вже безкоштовні. Цей додатковий челендж можна відкрити за зароблений інвестиційний капітал (без впливу на обов’язкову програму).
              </p>
              <Button variant="accent" size="sm" onClick={handleUnlockPreset}>
                🔓 Відкрити за {activePreset.unlockCostInvestment} інвестицій (у вас {accounts.investment})
              </Button>
            </div>
          ) : ActiveEngineComponent ? (
            <div key={`${activeItem.engineId}_${activePreset.id}_${labNonce}`} className="min-w-0 max-w-full">
              <Suspense
                fallback={
                  <div className="p-6 text-center text-xs font-bold text-[var(--text-muted)]">
                    Завантаження інтерактивної моделі…
                  </div>
                }
              >
                <ActiveEngineComponent
                  config={activePreset.config}
                  onSubmitAnswer={handleLabSubmit}
                />
              </Suspense>
            </div>
          ) : (
            <p className="text-xs text-red-600 font-bold">
              Не вдалося завантажити рушій {activeItem.engineId}.
            </p>
          )}
        </section>
      ) : (
        <div className="space-y-3">
          <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук симулятора за назвою або темою (дроби, оптика, кут, матриця…)"
                className="input-field py-1.5 text-xs flex-1 min-w-[220px]"
              />
              <div className="flex flex-wrap gap-1">
                {LAB_GRADE_FILTERS.map((gf) => (
                  <Button
                    key={gf.id}
                    size="sm"
                    variant={gradeFilter === gf.id ? 'primary' : 'outline'}
                    onClick={() => setGradeFilter(gf.id)}
                  >
                    {gf.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {LAB_SUBJECT_FILTERS.map((sf) => (
                <Button
                  key={sf.id}
                  size="sm"
                  variant={subjectFilter === sf.id ? 'accent' : 'outline'}
                  onClick={() => setSubjectFilter(sf.id)}
                >
                  {sf.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="text-xs font-bold text-[var(--text-muted)]">
            Показано {filteredCatalog.length} із {catalog.length} інтерактивних моделей
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredCatalog.map((item) => {
              const subjectLabel =
                LAB_SUBJECT_FILTERS.find((s) => s.id === item.subject)?.label || item.subject;
              return (
                <div
                  key={item.engineId}
                  className="p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] flex flex-col justify-between gap-3 hover:shadow-sm transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-2xl" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--text-muted)] text-right">
                        {item.gradeBands.join(', ')} кл.
                      </span>
                    </div>
                    <h2 className="text-sm font-extrabold text-[var(--primary-dark)] leading-snug">
                      {item.title}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">
                      {subjectLabel} · {item.presets.length} пресет(и)
                    </span>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleOpenEngine(item)}
                    >
                      Відкрити →
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
