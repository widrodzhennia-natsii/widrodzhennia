import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../components/ui/Button';
import { StoredGlossaryTerm, StoredSrsCard, FsrsRating } from '../../core/storage/db';
import { loadViewDraft, saveViewDraft } from '../../core/storage/viewDraftPersistence';
import { GlossaryCategory, OfflineGlossaryService } from '../../services/offlineGlossaryService';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { importOerCardsFromText } from './OerDeckImporter';
import {
  formatFsrsIntervalUk,
  getCardRetrievabilityPct,
  normalizeLegacySrsCard,
  previewFsrsIntervals,
} from '../../core/pedagogy/fsrsScheduler';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import {
  canonicalizeSubjectKey,
  extractGradeIdFromSubjectRef,
} from '../../core/pedagogy/subjectIdentity';

export interface OfflineGlossaryEntry {
  id: string;
  term: string;
  subjectId: string;
  summary: string;
}

interface OfflineGlossaryModalProps {
  isOpen: boolean;
  initialQuery?: string;
  initialSubjectId?: string;
  initialTab?: 'dictionary' | 'srs' | 'oer_import';
  onClose: () => void;
}

const CATEGORY_LABELS: Array<{ id: GlossaryCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Усі' },
  { id: 'formula', label: '📐 Формули' },
  { id: 'orthogram', label: '✍️ Орфограми' },
  { id: 'rule', label: '📖 Правила' },
  { id: 'term', label: '🏷️ Терміни' },
];

const FEYNMAN_CHECKLIST = [
  'Назвав(ла) головну суть простими словами',
  'Навів(ла) власний життєвий приклад',
  'Перевірив(ла), де найчастіше помиляються',
];

function formatRelativeDue(nextReviewAt: number): string {
  const diffMs = nextReviewAt - Date.now();
  if (diffMs <= 0) return 'Пора повторити зараз';
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `Через ${Math.max(1, hours)} год`;
  const days = Math.round(hours / 24);
  return `Через ${days} дн.`;
}

const FSRS_RATING_OPTIONS: Array<{
  rating: FsrsRating;
  label: string;
  sub: string;
  variant: 'outline' | 'primary' | 'accent';
}> = [
  { rating: 1, label: 'Знову', sub: 'Забув(ла)', variant: 'outline' },
  { rating: 2, label: 'Важко', sub: 'Із зусиллям', variant: 'outline' },
  { rating: 3, label: 'Добре', sub: 'Пригадав(ла)', variant: 'primary' },
  { rating: 4, label: 'Легко', sub: 'Миттєво', variant: 'accent' },
];

export const OfflineGlossaryModal: React.FC<OfflineGlossaryModalProps> = ({
  isOpen,
  initialQuery = '',
  initialSubjectId = '',
  initialTab = 'dictionary',
  onClose,
}) => {
  const [savedPrefs] = useState(() =>
    loadViewDraft<{
      activeTab: 'dictionary' | 'srs' | 'oer_import';
      subjectFilter: string;
      categoryFilter: GlossaryCategory | 'all';
    }>('nush_glossary_view_state_v1', 1, {
      activeTab: initialTab,
      subjectFilter: 'all',
      categoryFilter: 'all',
    }).value
  );
  const [activeTab, setActiveTab] = useState<'dictionary' | 'srs' | 'oer_import'>(
    savedPrefs.activeTab || initialTab
  );
  const prevInitialTabRef = useRef(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [subjectFilter, setSubjectFilter] = useState<string>(savedPrefs.subjectFilter || 'all');
  const [categoryFilter, setCategoryFilter] = useState<GlossaryCategory | 'all'>(
    savedPrefs.categoryFilter || 'all'
  );
  const [terms, setTerms] = useState<StoredGlossaryTerm[]>([]);
  const [srsCards, setSrsCards] = useState<StoredSrsCard[]>([]);
  const [oerRawText, setOerRawText] = useState('');
  const [oerAddToSrs, setOerAddToSrs] = useState(true);
  const [oerImportFeedback, setOerImportFeedback] = useState<{ isError: boolean; text: string } | null>(null);

  // Feynman practice editor state
  const [selectedTermForFeynman, setSelectedTermForFeynman] = useState<StoredGlossaryTerm | null>(null);
  const [feynmanNote, setFeynmanNote] = useState('');
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const selectedGradeId = useSessionStore((s) => s.selectedGradeId);
  const activeGradeId =
    extractGradeIdFromSubjectRef(initialSubjectId, selectedGradeId || 'grade_5') || 'grade_5';

  useEffect(() => {
    saveViewDraft('nush_glossary_view_state_v1', 1, {
      activeTab,
      subjectFilter,
      categoryFilter,
    });
  }, [activeTab, subjectFilter, categoryFilter]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab && initialTab !== prevInitialTabRef.current) {
      setActiveTab(initialTab);
    }
    prevInitialTabRef.current = initialTab;
    if (initialQuery) setQuery(initialQuery);
    if (initialSubjectId) {
      const normalizedSubj = canonicalizeSubjectKey(initialSubjectId);
      setSubjectFilter(normalizedSubj || 'all');
    }
    setStatusMsg(null);
  }, [isOpen, initialQuery, initialSubjectId, initialTab]);

  const contentVersion = useSyncExternalStore(
    ContentLoaderService.subscribeContentVersion,
    ContentLoaderService.getContentVersion
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void ContentLoaderService.loadGradeContent(activeGradeId);
    OfflineGlossaryService.searchTerms(query, subjectFilter, categoryFilter).then((res) => {
      if (!cancelled) setTerms(res);
    });
    OfflineGlossaryService.getSrsQueue().then((cards) => {
      if (!cancelled) setSrsCards(cards);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, query, subjectFilter, categoryFilter, contentVersion, activeGradeId]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  const dueCount = useMemo(
    () => srsCards.filter((c) => c.nextReviewAt <= Date.now()).length,
    [srsCards]
  );

  const subjectOptions = useMemo(() => {
    const grades = ContentLoaderService.getGrades();
    const activeGrade = grades.find((g) => g.id === activeGradeId);
    const catalogSubjects = activeGrade?.subjects || [];
    const seen = new Map<string, string>();

    for (const subj of catalogSubjects) {
      const key = canonicalizeSubjectKey(subj.subjectCategory || subj.id);
      if (!seen.has(key)) {
        seen.set(key, subj.name || ContentLoaderService.getSubjectCategoryName(key));
      }
    }

    // Fallback union with subjects already present in indexed terms or SRS cards
    for (const t of terms) {
      const key = canonicalizeSubjectKey(t.subjectId);
      if (key && key !== 'general' && !seen.has(key)) {
        seen.set(key, ContentLoaderService.getSubjectCategoryName(key));
      }
    }
    for (const card of srsCards) {
      const key = canonicalizeSubjectKey(card.subjectId);
      if (key && key !== 'general' && !seen.has(key)) {
        seen.set(key, ContentLoaderService.getSubjectCategoryName(key));
      }
    }

    return [
      { id: 'all', name: 'Усі предмети' },
      ...Array.from(seen.entries()).map(([id, name]) => ({ id, name })),
    ];
  }, [activeGradeId, contentVersion, terms, srsCards]);

  const activePrevSrsCard = useMemo(
    () =>
      selectedTermForFeynman
        ? srsCards.find((c) => c.termId === selectedTermForFeynman.id) || null
        : null,
    [selectedTermForFeynman, srsCards]
  );

  const fsrsPreview = useMemo(
    () => previewFsrsIntervals(activePrevSrsCard),
    [activePrevSrsCard]
  );

  if (!isOpen || typeof document === 'undefined') return null;

  const startFeynmanForTerm = (term: StoredGlossaryTerm) => {
    const existing = srsCards.find((c) => c.termId === term.id);
    setSelectedTermForFeynman(term);
    setFeynmanNote(existing?.feynmanNote || '');
    setChecks([false, false, false]);
    setStatusMsg(null);
    setActiveTab('srs');
  };

  const handleSaveFsrsRating = async (rating: FsrsRating) => {
    if (!selectedTermForFeynman) return;
    const doneCount = checks.filter(Boolean).length;
    const saved = await OfflineGlossaryService.reviewSrsCardFsrs({
      term: selectedTermForFeynman,
      rating,
      feynmanNote,
      checklistDoneCount: doneCount,
    });
    const updated = await OfflineGlossaryService.getSrsQueue();
    setSrsCards(updated);
    setStatusMsg(
      `✅ FSRS оновлено для «${selectedTermForFeynman.term}»: наступне повторення через ${formatFsrsIntervalUk(
        saved.intervalDays
      )} (стабільність ${saved.stability ?? saved.intervalDays} дн.).`
    );
  };

  return createPortal(
    <div
      className="modal-overlay no-print p-2"
      role="dialog"
      aria-modal="true"
      aria-label="Офлайн-довідник і черга повторень"
      onClick={onClose}
    >
      <div
        style={{ maxWidth: 'min(672px, calc(100vw - 16px))' }}
        className="modal-content w-full min-w-0 max-h-[calc(100dvh-16px)] flex flex-col gap-3 overflow-hidden p-3 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)] min-w-0 shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--primary-dark)] break-words leading-snug">
              📚 Офлайн-довідник і Фейнман / SRS
            </h2>
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              Працює 100% без інтернету · Локальний індекс IndexedDB
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose} aria-label="Закрити довідник" className="shrink-0">
            ✕
          </Button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('dictionary')}
            className={`px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-extrabold cursor-pointer transition-colors ${
              activeTab === 'dictionary'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            📖 Довідник ({terms.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('srs')}
            className={`px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-extrabold cursor-pointer transition-colors ${
              activeTab === 'srs'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            🔁 Фейнман + Повторення ({srsCards.length}
            {dueCount > 0 ? ` · ${dueCount} пора` : ''})
          </button>
          <button
            type="button"
            onClick={() => {
              setOerImportFeedback(null);
              setActiveTab('oer_import');
            }}
            className={`px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-extrabold cursor-pointer transition-colors ${
              activeTab === 'oer_import'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            📥 Імпорт CSV / Anki / QTI
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onClose();
              useMicroFeedStore.getState().requestOpenFeed({
                focusMode: 'fsrs_review',
                previewLabel: 'Повторення FSRS із довідника',
              });
            }}
            className="ml-auto text-xs font-bold"
          >
            ⚡ Повторити в стрічці
          </Button>
        </div>

        {activeTab === 'oer_import' ? (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
              <div className="font-extrabold text-[var(--primary-dark)]">
                📥 Імпорт відкритих колод (OER: CSV / TSV Anki / QTI-lite XML)
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Формат таблиці: <code>Термін / Питання [Tab або кома] Визначення / Відповідь [Приклад] [Тег]</code>, або стандартний <code>.xml</code> QTI-пакет.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <label className="btn btn-outline btn-sm cursor-pointer">
                  📂 Обрати файл (.csv, .tsv, .txt, .xml)
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt,.xml"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const txt = await file.text();
                      setOerRawText(txt);
                      setOerImportFeedback(null);
                      e.target.value = '';
                    }}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setOerRawText(
                      'Фотосинтез\tУтворення органічних речовин із CO2 та води на світлі\tРослини виділяють кисень\tбіологія\nТеорема Піфагора\tc² = a² + b² для прямокутного трикутника\t3² + 4² = 5²\tматематика'
                    )
                  }
                >
                  📋 Приклад Anki/TSV
                </Button>
              </div>

              <textarea
                rows={6}
                value={oerRawText}
                onChange={(e) => setOerRawText(e.target.value)}
                placeholder="Вставте рядки CSV / TSV (з Anki) або QTI XML..."
                className="input-field w-full font-mono text-[11px]"
              />

              <label className="flex items-center gap-2 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={oerAddToSrs}
                  onChange={(e) => setOerAddToSrs(e.target.checked)}
                />
                <span>Одразу додати в чергу інтервального повторення (SRS)</span>
              </label>

              {oerImportFeedback && (
                <div
                  role="status"
                  className={`status-panel ${
                    oerImportFeedback.isError ? 'status-panel--warning' : 'status-panel--success'
                  }`}
                >
                  {oerImportFeedback.text}
                </div>
              )}

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={async () => {
                  try {
                    const res = await importOerCardsFromText(oerRawText, {
                      subjectId: subjectFilter,
                      addToSrsQueue: oerAddToSrs,
                    });
                    const [newTerms, newCards] = await Promise.all([
                      OfflineGlossaryService.searchTerms(query, subjectFilter, categoryFilter),
                      OfflineGlossaryService.getSrsQueue(),
                    ]);
                    setTerms(newTerms);
                    setSrsCards(newCards);
                    setOerImportFeedback({
                      isError: false,
                      text: `✅ Імпортовано (${res.formatDetected}): ${res.termsAdded} термінів та ${res.srsCardsAdded} карток SRS!`,
                    });
                  } catch (err: any) {
                    setOerImportFeedback({
                      isError: true,
                      text: err?.message || 'Помилка імпорту.',
                    });
                  }
                }}
              >
                Імпортувати у локальний довідник
              </Button>
            </div>
          </div>
        ) : activeTab === 'dictionary' ? (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-0.5 space-y-2.5">
            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Пошук орфограми, формули, терміна..."
                className="input-field py-2 px-3 text-xs sm:col-span-2"
                autoFocus
              />
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="input-field py-2 px-2.5 text-xs"
                aria-label="Фільтр за предметом"
              >
                {subjectOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1">
              {CATEGORY_LABELS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Results List */}
            <div className="space-y-2">
              {terms.length === 0 ? (
                <div className="p-6 text-center rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs text-[var(--text-muted)] font-semibold">
                  За запитом «{query}» нічого не знайдено. Спробуйте інше слово або змініть фільтр предмета.
                </div>
              ) : (
                terms.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-1.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                          {ContentLoaderService.getSubjectCategoryName(item.subjectId)} ·{' '}
                          {item.category === 'formula'
                            ? 'Формула'
                            : item.category === 'orthogram'
                            ? 'Орфограма'
                            : item.category === 'rule'
                            ? 'Правило'
                            : 'Термін'}
                        </div>
                        <h3 className="text-xs sm:text-sm font-extrabold text-[var(--primary-dark)]">
                          {item.term}
                        </h3>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => startFeynmanForTerm(item)}
                      >
                        🧠 Пояснити (SRS)
                      </Button>
                    </div>
                    <p className="text-xs text-[var(--text)] leading-relaxed font-medium">
                      {item.summary}
                    </p>
                    {item.example && (
                      <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[11px] font-mono text-[var(--primary-dark)]">
                        Приклад: {item.example}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {statusMsg && (
              <div className="status-panel status-panel--success text-xs">{statusMsg}</div>
            )}

            {selectedTermForFeynman ? (
              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--hl-bg)] border border-[var(--hl-border)] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--hl-text)]">
                      Метод Фейнмана · Самоперевірка
                    </div>
                    <h3 className="text-sm font-extrabold text-[var(--text)]">
                      {selectedTermForFeynman.term}
                    </h3>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedTermForFeynman(null)}
                  >
                    До списку
                  </Button>
                </div>

                <p className="text-xs font-semibold text-[var(--text)] bg-[var(--surface)] p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)]">
                  {selectedTermForFeynman.feynmanPrompt ||
                    'Поясніть правило своїми словами так, ніби пояснюєте молодшому другу.'}
                </p>

                <textarea
                  value={feynmanNote}
                  onChange={(e) => setFeynmanNote(e.target.value)}
                  rows={3}
                  placeholder="Напишіть власне просте пояснення і 1 приклад..."
                  className="input-field text-xs py-2 px-3"
                />

                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold text-[var(--text-muted)] uppercase">
                    Чекліст розуміння:
                  </div>
                  {FEYNMAN_CHECKLIST.map((label, idx) => (
                    <label
                      key={idx}
                      className="flex items-center gap-2 text-xs font-bold text-[var(--text)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checks[idx]}
                        onChange={() =>
                          setChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                        }
                        className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-[var(--border)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--text-muted)]">
                    <span>Оцініть легкість пригадування (FSRS, ціль 90%):</span>
                    {activePrevSrsCard && (
                      <span className="font-mono tabular-nums text-[var(--primary-dark)]">
                        S={normalizeLegacySrsCard(activePrevSrsCard).stability} дн. · D={normalizeLegacySrsCard(activePrevSrsCard).difficulty}/10
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {FSRS_RATING_OPTIONS.map((opt) => (
                      <Button
                        key={opt.rating}
                        type="button"
                        variant={opt.variant}
                        size="sm"
                        onClick={() => handleSaveFsrsRating(opt.rating)}
                        className="flex flex-col items-center justify-center py-2 px-2 h-auto min-h-[44px]"
                      >
                        <span className="font-extrabold text-xs">{opt.label}</span>
                        <span className="text-[10px] font-mono tabular-nums opacity-85">
                          {formatFsrsIntervalUk(fsrsPreview[opt.rating])}
                        </span>
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs text-[var(--text-muted)] font-semibold">
                Оберіть будь-який термін у «Довіднику» кнопкою «🧠 Пояснити (SRS)», щоб потренувати метод Фейнмана й спланувати адаптивне повторення FSRS (4 оцінки пригадування).
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
                Черга інтервального повторення ({srsCards.length})
              </div>
              {srsCards.length === 0 ? (
                <div className="p-4 rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] text-xs text-[var(--text-muted)] text-center">
                  Черга порожня — додайте першу картку з довідника!
                </div>
              ) : (
                srsCards.map((card) => {
                  const isDue = card.nextReviewAt <= Date.now();
                  const norm = normalizeLegacySrsCard(card);
                  const retPct = getCardRetrievabilityPct(card);
                  return (
                    <div
                      key={card.id}
                      className={`p-3 rounded-[var(--radius-sm)] border flex flex-wrap items-center justify-between gap-2 ${
                        isDue
                          ? 'bg-[var(--hl-bg)] border-[var(--hl-border)]'
                          : 'bg-[var(--surface-alt)] border-[var(--border)]'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-[var(--text)] truncate">
                          {card.termTitle}
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                          Інтервал: {formatFsrsIntervalUk(card.intervalDays)} · Пам’ять: {retPct}% · S={norm.stability} · Повторень: {card.repetitions} ·{' '}
                          <span className="font-extrabold">{formatRelativeDue(card.nextReviewAt)}</span>
                        </div>
                        {card.feynmanNote && (
                          <div className="text-[11px] italic text-[var(--text)] break-words leading-snug">
                            «{card.feynmanNote}»
                          </div>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant={isDue ? 'primary' : 'outline'}
                        size="sm"
                        onClick={async () => {
                          const all = await OfflineGlossaryService.ensureIndexed();
                          const found = all.find((t) => t.id === card.termId);
                          if (found) startFeynmanForTerm(found);
                        }}
                      >
                        {isDue ? 'Повторити зараз' : 'Оновити'}
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
