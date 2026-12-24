import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { useShallow } from 'zustand/react/shallow';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { db, StoredSrsCard } from '../../core/storage/db';
import { loadViewDraft, saveViewDraft } from '../../core/storage/viewDraftPersistence';
import {
  PBL_STARTER_TEMPLATES,
  usePblPortfolioStore,
} from './usePblPortfolioStore';
import {
  buildPortfolioHtml,
  buildPortfolioMarkdown,
} from './portfolioExporter';
import { useEconomyAccountsStore } from '../economy/useEconomyAccountsStore';
import {
  formatWorkshopCost,
  WORKSHOP_BADGES,
  WORKSHOP_PBL_TEMPLATES,
  WorkshopCatalogItem,
} from '../economy/workshopCatalog';
import { CurriculumContextBridge } from '../../services/pedagogy/curriculumContextBridge';
import { ContentLoaderService } from '../../services/contentLoaderService';

interface PblAndPortfolioModalProps {
  isOpen: boolean;
  initialTab?: 'pbl' | 'portfolio';
  onClose: () => void;
}

export const PblAndPortfolioModal: React.FC<PblAndPortfolioModalProps> = ({
  isOpen,
  initialTab = 'pbl',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'pbl' | 'portfolio'>(() =>
    loadViewDraft<'pbl' | 'portfolio'>('nush_pbl_modal_tab_v1', 1, initialTab).value
  );
  const prevInitialTabRef = useRef(initialTab);
  const [srsCards, setSrsCards] = useState<StoredSrsCard[]>([]);
  const [newProjectTitle, setNewProjectTitle] = useState('');

  const { profile, addResilienceXp, addTraitPoints } = useProfileStore(
    useShallow((s) => ({
      profile: s.profile,
      addResilienceXp: s.addResilienceXp,
      addTraitPoints: s.addTraitPoints,
    }))
  );
  const { notify } = useFeedbackStore();
  const {
    projects,
    activeProjectId,
    setActiveProject,
    createProjectFromTemplate,
    createProjectFromCustomTemplate,
    updateProject,
    toggleRubricCheck,
    appendNotesToProject,
    markProjectCompleted,
    deleteProject,
  } = usePblPortfolioStore();
  const { practical, accounts, unlockedWorkshopIds, unlockWorkshopReward } =
    useEconomyAccountsStore();

  useEffect(() => {
    saveViewDraft('nush_pbl_modal_tab_v1', 1, activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (isOpen) {
      if (initialTab && initialTab !== prevInitialTabRef.current) {
        setActiveTab(initialTab);
      }
      prevInitialTabRef.current = initialTab;
      db.getAllSrsCards()
        .then((cards) => setSrsCards(cards))
        .catch(() => setSrsCards([]));
    }
  }, [isOpen, initialTab]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const unlockedBadges = useMemo(
    () => WORKSHOP_BADGES.filter((b) => unlockedWorkshopIds.includes(b.id)),
    [unlockedWorkshopIds]
  );

  const reportData = useMemo(
    () => ({
      profile,
      projects,
      srsCards,
      unlockedBadges,
      generatedAtIso: new Date().toISOString(),
    }),
    [profile, projects, srsCards, unlockedBadges]
  );

  const handleEngineeringTemplateAction = (item: WorkshopCatalogItem) => {
    if (!item.pblTemplate) return;
    if (!unlockedWorkshopIds.includes(item.id)) {
      const res = unlockWorkshopReward(item.id, item.title, item.cost);
      notify(res.message, res.ok ? 'success' : 'warning');
      if (!res.ok) return;
    }
    createProjectFromCustomTemplate({
      title: item.pblTemplate.title,
      domain: item.pblTemplate.domain,
      ageMode: item.pblTemplate.ageMode,
      idea: item.pblTemplate.idea,
      planHypothesis: item.pblTemplate.planHypothesis,
      factsAndNotes: '',
      rubricChecks: item.pblTemplate.rubricChecks,
      summaryConclusion: '',
    });
    notify(`Створено проєкт за шаблоном «${item.pblTemplate.title}»!`, 'success');
  };

  const handleImportNotebookAndFeynman = () => {
    if (!activeProject) return;
    const journalSnippets = (profile.journal || [])
      .slice(-5)
      .map((j) => `• [Щоденник] ${j.taskTitle}: ${j.reflectionText}`);
    const feynmanSnippets = srsCards
      .filter((c) => c.feynmanNote && c.feynmanNote.trim())
      .slice(0, 5)
      .map((c) => `• [Фейнман · ${c.termTitle}] ${c.feynmanNote.trim()}`);

    const combined = [...journalSnippets, ...feynmanSnippets].join('\n');
    if (!combined) {
      notify('Поки що немає збережених записів у Щоденнику чи нотатках Фейнмана.', 'info');
      return;
    }
    appendNotesToProject(activeProject.id, combined);
    notify('Нотатки зі щоденника та довідника додано до проєкту.', 'success');
  };

  const handleAttachCompletedLessons = () => {
    if (!activeProject) return;
    const completedIds = profile.completedQuestIds || [];
    if (completedIds.length === 0) {
      notify('Поки немає завершених уроків для прикріплення. Пройдіть хоча б 1 тему.', 'info');
      return;
    }

    const grades = ContentLoaderService.getGrades();
    const lines: string[] = [];

    for (const qId of completedIds.slice(-6)) {
      let foundTitle = qId;
      let foundSubjName = 'Предмет курсу';
      let foundSubjId = '';
      for (const g of grades) {
        for (const s of g.subjects) {
          const ch = s.chapters.find((c) => c.id === qId);
          if (ch) {
            foundTitle = ch.title;
            foundSubjName = s.name;
            foundSubjId = s.id;
            break;
          }
        }
        if (foundSubjId) break;
      }
      const pairs = CurriculumContextBridge.extractLessonKeyPairs(qId, foundSubjId || undefined);
      const keySummary = pairs[0] ? ` — опора: «${pairs[0].left}: ${pairs[0].right}»` : '';
      lines.push(`• [Пройдений урок · ${foundSubjName}] «${foundTitle}»${keySummary}`);
    }

    appendNotesToProject(activeProject.id, lines.join('\n'));
    notify(`Прикріплено тем як доказову базу: ${lines.length}.`, 'success');
  };

  const handleToggleComplete = () => {
    if (!activeProject) return;
    const nextDone = !activeProject.completed;
    markProjectCompleted(activeProject.id, nextDone);
    if (nextDone) {
      addResilienceXp(50);
      addTraitPoints('creativity', 20);
      addTraitPoints('selfRegulation', 15);
      notify('Проєкт зафіксовано як завершений у вашому портфоліо (+50 XP)!', 'success');
    }
  };

  const downloadBlob = (content: string, mime: string, filename: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMarkdown = () => {
    const md = buildPortfolioMarkdown(reportData);
    const safeName = profile.studentName.replace(/\s+/g, '_') || 'learner';
    downloadBlob(md, 'text/markdown;charset=utf-8', `portfolio_${safeName}.md`);
    notify('Портфоліо збережено у форматі Markdown (.md).', 'success');
  };

  const handleExportHtml = () => {
    const html = buildPortfolioHtml(reportData);
    const safeName = profile.studentName.replace(/\s+/g, '_') || 'learner';
    downloadBlob(html, 'text/html;charset=utf-8', `portfolio_${safeName}.html`);
    notify('Портфоліо збережено як друкований HTML-документ.', 'success');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="📁 Практичні проєкти (PBL) та Портфоліо компетентностей"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 min-w-0 max-w-full">
        {/* Top Tab Switcher */}
        <div className="flex flex-wrap gap-1.5 p-1 bg-[var(--color-bg)] rounded border border-[var(--color-border)] text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('pbl')}
            className={`flex-1 py-2 px-3 rounded cursor-pointer min-w-[140px] ${
              activeTab === 'pbl'
                ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            🛠️ Проєктні чекпоінти (PBL)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('portfolio')}
            className={`flex-1 py-2 px-3 rounded cursor-pointer min-w-[140px] ${
              activeTab === 'portfolio'
                ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            🎓 Портфоліо та експорт
          </button>
        </div>

        {/* TAB 1: PBL CHECKPOINTS */}
        {activeTab === 'pbl' && (
          <div className="space-y-4">
            {/* Project selector + starter templates */}
            <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-[var(--primary-dark)]">
                  Активні проєкти ({projects.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PBL_STARTER_TEMPLATES.map((tpl, idx) => (
                    <Button
                      key={tpl.title}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => createProjectFromTemplate(idx)}
                      title={tpl.idea}
                    >
                      + {tpl.ageMode === 'adult' ? '💼' : '🔬'} {tpl.domain}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {projects.map((p) => {
                  const isSel = activeProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActiveProject(p.id)}
                      className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer ${
                        isSel
                          ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                      }`}
                    >
                      {p.completed ? '✅ ' : '📝 '}
                      {p.title}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-muted)]">
                  <span>🛠️ Інженерні шаблони (Майстерня):</span>
                  <span className="tabular-nums">
                    Ресурси: {practical.details} 🔩 · {practical.tokens} 🪙 · {accounts.investment} 📈
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WORKSHOP_PBL_TEMPLATES.map((item) => {
                    const unlocked = unlockedWorkshopIds.includes(item.id);
                    return (
                      <Button
                        key={item.id}
                        type="button"
                        variant={unlocked ? 'accent' : 'outline'}
                        size="sm"
                        onClick={() => handleEngineeringTemplateAction(item)}
                        title={item.description}
                      >
                        {unlocked
                          ? `+ ${item.icon} ${item.pblTemplate?.domain}`
                          : `🔓 ${item.icon} ${item.pblTemplate?.domain} (${formatWorkshopCost(item.cost)})`}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="Назва власного проєкту..."
                  className="input-field py-1.5 text-xs flex-1 min-w-[180px]"
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    createProjectFromTemplate(undefined, newProjectTitle);
                    setNewProjectTitle('');
                  }}
                >
                  + Створити свій
                </Button>
              </div>
            </div>

            {/* Active Project 5 Checkpoints */}
            {activeProject && (
              <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={activeProject.title}
                    onChange={(e) => updateProject(activeProject.id, { title: e.target.value })}
                    aria-label="Назва проєкту"
                    className="input-field py-1.5 text-sm font-extrabold flex-1 min-w-[200px]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant={activeProject.completed ? 'accent' : 'outline'}
                      size="sm"
                      onClick={handleToggleComplete}
                    >
                      {activeProject.completed ? '✅ Завершено' : '☑️ Позначити завершеним'}
                    </Button>
                    {projects.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => deleteProject(activeProject.id)}
                      >
                        🗑️
                      </Button>
                    )}
                  </div>
                </div>

                {/* 5 Checkpoints */}
                <div className="space-y-3">
                  <div>
                    <label className="block font-extrabold text-[var(--primary-dark)] mb-1">
                      1️⃣ Ідея та мета проєкту
                    </label>
                    <textarea
                      rows={2}
                      value={activeProject.idea}
                      onChange={(e) => updateProject(activeProject.id, { idea: e.target.value })}
                      placeholder="Яку реальну задачу вирішуємо?"
                      className="input-field w-full text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-extrabold text-[var(--primary-dark)] mb-1">
                      2️⃣ План дій та гіпотеза
                    </label>
                    <textarea
                      rows={2}
                      value={activeProject.planHypothesis}
                      onChange={(e) =>
                        updateProject(activeProject.id, { planHypothesis: e.target.value })
                      }
                      placeholder="Кроки перевірки і очікуваний результат..."
                      className="input-field w-full text-xs"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label className="font-extrabold text-[var(--primary-dark)]">
                        3️⃣ Зібрані факти та нотатки
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleImportNotebookAndFeynman}
                        >
                          📥 Зі щоденника і Фейнмана
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleAttachCompletedLessons}
                        >
                          📚 Прикріпити пройдені уроки
                        </Button>
                      </div>
                    </div>
                    <textarea
                      rows={3}
                      value={activeProject.factsAndNotes}
                      onChange={(e) =>
                        updateProject(activeProject.id, { factsAndNotes: e.target.value })
                      }
                      placeholder="Виміри, спостереження або ключові конспекти..."
                      className="input-field w-full text-xs"
                    />
                  </div>

                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-1.5">
                    <div className="font-extrabold text-[var(--primary-dark)]">
                      4️⃣ Самоперевірка за рубрикою
                    </div>
                    {activeProject.rubricChecks.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-start gap-2 cursor-pointer text-xs text-[var(--text)]"
                      >
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => toggleRubricCheck(activeProject.id, item.id)}
                          className="mt-0.5"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>

                  <div>
                    <label className="block font-extrabold text-[var(--primary-dark)] mb-1">
                      5️⃣ Підсумок і доказ результату
                    </label>
                    <textarea
                      rows={2}
                      value={activeProject.summaryConclusion}
                      onChange={(e) =>
                        updateProject(activeProject.id, { summaryConclusion: e.target.value })
                      }
                      placeholder="Що підтвердилося і який практичний результат отримано?"
                      className="input-field w-full text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: COMPETENCY PORTFOLIO & EXPORT */}
        {activeTab === 'portfolio' && (
          <div className="space-y-4">
            <div className="p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
                    🎓 Звіт «Портфоліо компетентностей»
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    100% локальна генерація документа з пройдених тем, навичок, конспектів Фейнмана та проєктів.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-center">
                  <div className="text-base font-extrabold tabular-nums">{profile.completedQuestIds.length}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Завершено тем</div>
                </div>
                <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-center">
                  <div className="text-base font-extrabold tabular-nums">
                    {projects.filter((p) => p.completed).length}/{projects.length}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">PBL проєктів</div>
                </div>
                <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-center">
                  <div className="text-base font-extrabold tabular-nums">{srsCards.length}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Карток FSRS</div>
                </div>
                <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-center">
                  <div className="text-base font-extrabold tabular-nums">{profile.totalXp}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Досвіду (XP)</div>
                </div>
              </div>

              {unlockedBadges.length > 0 && (
                <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--ok-bg)] border border-[var(--ok-border)] space-y-1.5">
                  <div className="font-extrabold text-[var(--ok-text)]">
                    🏅 Колекційні відзнаки майстерні у сертифікаті:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {unlockedBadges.map((b) => (
                      <span
                        key={b.id}
                        className="px-2 py-1 rounded border border-[var(--ok-border)] bg-[var(--surface)] text-[11px] font-bold text-[var(--text)]"
                      >
                        {b.icon} {b.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" variant="primary" size="sm" onClick={handleExportMarkdown}>
                  ⬇️ Експорт Markdown (.md)
                </Button>
                <Button type="button" variant="accent" size="sm" onClick={handleExportHtml}>
                  📄 Друкований HTML (.html)
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handlePrint}>
                  🖨️ Друк / PDF
                </Button>
              </div>
            </div>

            <div className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2 text-xs max-h-[260px] overflow-y-auto">
              <div className="font-extrabold text-[var(--primary-dark)]">
                Попередній перегляд Markdown-звіту:
              </div>
              <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--text)]">
                {buildPortfolioMarkdown(reportData)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
