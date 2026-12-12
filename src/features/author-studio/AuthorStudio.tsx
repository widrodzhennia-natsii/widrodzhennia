import React, { Suspense } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { Button } from '../../components/ui/Button';
import { exportLessonYamlDownload } from '../../core/export/course-exporter';
import { TagPalettePanel } from './TagPalettePanel';
import { AuthorGuidePanel } from './AuthorGuidePanel';
import { MicroFeedAuthorTab } from './MicroFeedAuthorTab';
import { DiagramBuilderForm } from './DiagramBuilderForm';
import { BLOCK_TYPE_TEMPLATES } from './presets/blockTemplates';
import { SortableBlockChip } from './components/SortableBlockChip';
import { AuthorGateDrawer } from './components/AuthorGateDrawer';
import { AuthorCourseBar } from './components/AuthorCourseBar';
import { AuthorPreviewPane } from './components/AuthorPreviewPane';
import { AuthorTopBar } from './components/AuthorTopBar';
import { BlockPropertyEditorSwitch } from './editors/BlockPropertyEditorSwitch';
import { useAuthorStudioState } from './hooks/useAuthorStudioState';
import { formatDraftTime } from '../../core/storage/workshopDraftCache';

const QuestGraphLazy = React.lazy(() => import('./QuestGraphLazy'));

interface AuthorStudioProps {
  initialGradeId?: string;
  initialSubjectId?: string;
  onExitStudio: () => void;
  onOpenImportModal: () => void;
}

export const AuthorStudio: React.FC<AuthorStudioProps> = ({
  initialGradeId,
  initialSubjectId,
  onExitStudio,
  onOpenImportModal,
}) => {
  const st = useAuthorStudioState(initialGradeId, initialSubjectId);

  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  return (
    <div className="space-y-4 max-w-[1440px] mx-auto pb-8">
      <AuthorTopBar
        studioTab={st.studioTab}
        lessonId={st.lessonId}
        lessonTitle={st.lessonTitle}
        lessonDesc={st.lessonDesc}
        lessonStage={st.lessonStage}
        draftBlocks={st.draftBlocks}
        activeGrade={st.activeGrade}
        activeSubject={st.activeSubject}
        onExitStudio={onExitStudio}
        onSetStudioTab={st.setStudioTab}
        onOpenImportModal={onOpenImportModal}
        onToggleGateSettings={() => st.setShowGateSettings((s) => !s)}
        onLockSession={st.lockAuthorSession}
        onNotify={st.notify}
      />

      {st.showGateSettings && (
        <AuthorGateDrawer
          gateMode={st.gateMode}
          draftPin={st.draftPin}
          onDraftPinChange={st.setDraftPin}
          onSetGateConfig={st.setGateConfig}
          onResetStudentProgress={st.handleResetStudentProgress}
          onClose={() => st.setShowGateSettings(false)}
          onNotify={st.notify}
        />
      )}

      {st.pendingOtherDraft && (
        <div className="status-panel status-panel--warning flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">
            💾 Знайдено незбережену чернетку уроку «{st.pendingOtherDraft.lessonTitle || 'Урок без назви'}»
            {st.pendingOtherDraft.updatedAt ? ` (${formatDraftTime(st.pendingOtherDraft.updatedAt)})` : ''}.
          </span>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="primary" onClick={st.handleRestoreOtherDraft}>
              📂 Відновити чернетку
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={st.handleDismissOtherDraft}>
              🗑️ Видалити
            </Button>
          </div>
        </div>
      )}

      {st.restoredDraftAt && (
        <div className="status-panel status-panel--success flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">
            💾 Відновлено незбережені зміни чернетки
            {st.restoredDraftAt ? ` (${formatDraftTime(st.restoredDraftAt)})` : ''}.
          </span>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="accent" onClick={st.handleSaveLesson}>
              💾 Зберегти в курс
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={st.handleDiscardCurrentDraft}>
              ↺ Скинути до збереженого
            </Button>
          </div>
        </div>
      )}

      {st.studioTab === 'guide' ? (
        <AuthorGuidePanel
          initialGradeId={st.activeGrade?.id}
          initialSubjectCategory={st.activeSubject?.subjectCategory}
          onCopySnippet={(snip) => {
            navigator.clipboard?.writeText(snip);
            st.notify('Приклад скопійовано в буфер обміну!', 'info');
          }}
          onInsertIntoEditor={(snip) => {
            st.handleInsertSnippet(snip);
            st.setStudioTab('editor');
          }}
        />
      ) : st.studioTab === 'micro_feed' ? (
        <MicroFeedAuthorTab
          activeGrade={st.activeGrade}
          activeSubject={st.activeSubject}
          activeChapter={st.activeChapter}
          lessonTitle={st.lessonTitle}
          draftBlocks={st.draftBlocks}
          anchors={st.lessonMicroAnchors}
          onChangeAnchors={st.setLessonMicroAnchors}
          onSaveLesson={st.handleSaveLesson}
          onNotify={st.notify}
        />
      ) : (
        <>
          <AuthorCourseBar
            grades={st.grades}
            selectedGradeId={st.selectedGradeId}
            activeGrade={st.activeGrade}
            activeSubject={st.activeSubject}
            chapters={st.chapters}
            activeChapter={st.activeChapter}
            showNewCourseForm={st.showNewCourseForm}
            newCourseName={st.newCourseName}
            newCourseCategory={st.newCourseCategory}
            onSelectGrade={(gId) => {
              st.setSelectedGradeId(gId);
              const g = st.grades.find((item) => item.id === gId);
              if (g?.subjects[0]) st.setSelectedSubjectId(g.subjects[0].id);
            }}
            onSelectSubject={st.setSelectedSubjectId}
            onSelectChapter={st.setSelectedChapterId}
            onToggleNewCourseForm={() => st.setShowNewCourseForm((v) => !v)}
            onNewCourseNameChange={st.setNewCourseName}
            onNewCourseCategoryChange={st.setNewCourseCategory}
            onCreateCourse={st.handleCreateCourse}
            onCreateLesson={st.handleCreateLesson}
            onMoveChapter={st.handleMoveChapter}
            onDeleteCurrentLesson={st.handleDeleteCurrentLesson}
            onDeleteCurrentCourse={st.handleDeleteCurrentCourse}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1 p-1 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)]">
                    <Button
                      type="button"
                      variant={st.editorMode === 'form' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => st.handleSwitchEditorMode('form')}
                    >
                      🧩 Блоки
                    </Button>
                    <Button
                      type="button"
                      variant={st.editorMode === 'diagram' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => st.handleSwitchEditorMode('diagram')}
                    >
                      🗺️ Діаграми
                    </Button>
                    <Button
                      type="button"
                      variant={st.editorMode === 'graph' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => st.handleSwitchEditorMode('graph')}
                    >
                      🕸️ Граф квесту
                    </Button>
                    <Button
                      type="button"
                      variant={st.editorMode === 'yaml' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => st.handleSwitchEditorMode('yaml')}
                    >
                      📄 Прямий YAML
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {st.hasUnsavedChanges && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={st.handleDiscardCurrentDraft}
                      >
                        ↺ Скинути чернетку
                      </Button>
                    )}
                    <Button type="button" variant="accent" size="sm" onClick={st.handleSaveLesson}>
                      💾 Зберегти зміни
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block font-bold text-[var(--text-muted)] mb-1">Назва уроку</label>
                    <input
                      type="text"
                      value={st.lessonTitle}
                      onChange={(e) => st.setLessonTitle(e.target.value)}
                      className="input-field py-1.5 text-xs w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--text-muted)] mb-1">Короткий опис</label>
                    <input
                      type="text"
                      value={st.lessonDesc}
                      onChange={(e) => st.setLessonDesc(e.target.value)}
                      className="input-field py-1.5 text-xs w-full"
                    />
                  </div>
                </div>

                <details className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
                  <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
                    ⏱️ Розклад і педагогічний місток уроку (estimatedMinutes / teacherHook / familyMission)
                    {st.lessonEstimatedMinutes ? ` · ${st.lessonEstimatedMinutes} хв` : ''}
                  </summary>
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-[var(--text-muted)] mb-1">
                        Тривалість (хвилин)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={90}
                        value={st.lessonEstimatedMinutes ?? ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          st.setLessonEstimatedMinutes(v === '' ? undefined : Number(v));
                        }}
                        placeholder="20"
                        className="input-field py-1.5 text-xs w-full"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[var(--text-muted)] mb-1">
                        Мотиваційний гачок (teacherHook)
                      </label>
                      <input
                        type="text"
                        value={st.lessonTeacherHook}
                        onChange={(e) => st.setLessonTeacherHook(e.target.value)}
                        placeholder="Чому ця тема важлива у реальному житті..."
                        className="input-field py-1.5 text-xs w-full"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[var(--text-muted)] mb-1">
                        Сімейна місія (familyMission)
                      </label>
                      <input
                        type="text"
                        value={st.lessonFamilyMission}
                        onChange={(e) => st.setLessonFamilyMission(e.target.value)}
                        placeholder="Обговоріть або дослідіть удома..."
                        className="input-field py-1.5 text-xs w-full"
                      />
                    </div>
                  </div>
                </details>

                <TagPalettePanel
                  onInsertSnippet={st.handleInsertSnippet}
                  activeGradeId={st.activeGrade?.id}
                  activeSubjectCategory={st.activeSubject?.subjectCategory}
                />

                {st.editorMode === 'yaml' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
                      <span className="font-bold text-[var(--primary-dark)]">
                        Передпублікаційний редактор YAML ({st.draftBlocks.length} блоків ·{' '}
                        {st.validation.isValid && !st.yamlParseError ? 'готово до експорту' : 'потребує перевірки'})
                      </span>
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => st.handleSwitchEditorMode('yaml')}
                        >
                          🔄 Оновити з конструктора
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="accent"
                          disabled={Boolean(st.yamlParseError) || !st.validation.isValid}
                          onClick={() => {
                            exportLessonYamlDownload({
                              id: st.lessonId,
                              title: st.lessonTitle,
                              subjectId: st.activeSubject?.subjectCategory || st.activeSubject?.id,
                              gradeId: st.activeGrade?.id,
                              description: st.lessonDesc,
                              islandStageName: st.lessonStage,
                              estimatedMinutes: st.lessonEstimatedMinutes,
                              teacherHook: st.lessonTeacherHook,
                              familyMission: st.lessonFamilyMission,
                              microAnchors: st.lessonMicroAnchors.length > 0 ? st.lessonMicroAnchors : undefined,
                              blocks: st.draftBlocks,
                            });
                            st.notify('YAML перевірено й експортовано!', 'success');
                          }}
                        >
                          📤 Опублікувати .yaml
                        </Button>
                      </div>
                    </div>
                    <textarea
                      value={st.yamlCodeText}
                      onChange={(e) => st.handleYamlChange(e.target.value)}
                      {...st.registerFocus((next) => st.handleYamlChange(next))}
                      rows={18}
                      spellCheck={false}
                      className="input-field w-full font-mono text-xs leading-relaxed"
                    />
                    {st.yamlParseError && (
                      <div className="status-panel status-panel--warning text-xs">{st.yamlParseError}</div>
                    )}
                  </div>
                ) : st.editorMode === 'diagram' ? (
                  <DiagramBuilderForm
                    onInsertSnippet={(snippet) => {
                      st.handleInsertSnippet(snippet);
                      st.setEditorMode('form');
                    }}
                  />
                ) : st.editorMode === 'graph' ? (
                  <Suspense
                    fallback={
                      <div className="p-6 text-center text-xs font-bold text-[var(--text-muted)] border border-[var(--border)] rounded-[var(--radius-sm)] bg-[var(--surface-alt)]">
                        Завантаження модуля вузлового графа (@xyflow/react)...
                      </div>
                    }
                  >
                    <QuestGraphLazy
                      blocks={st.draftBlocks}
                      selectedIndex={st.selectedBlockIdx}
                      onSelectBlock={(idx) => {
                        st.setSelectedBlockIdx(idx);
                        st.setPreviewStepIdx(idx);
                      }}
                      onUpdateBlocks={st.setDraftBlocks}
                    />
                  </Suspense>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-[var(--primary-dark)]">
                          Етапи уроку ({st.draftBlocks.length}) · перетягуйте картки для зміни порядку:
                        </span>
                        <select
                          value=""
                          onChange={(e) => {
                            const tpl = BLOCK_TYPE_TEMPLATES.find((t) => t.type === e.target.value);
                            if (tpl) {
                              const nextBlock = tpl.create(st.draftBlocks.length + 1);
                              st.setDraftBlocks((prev) => [...prev, nextBlock]);
                              st.setSelectedBlockIdx(st.draftBlocks.length);
                              st.setPreviewStepIdx(st.draftBlocks.length);
                            }
                          }}
                          className="input-field py-1 text-xs font-bold"
                        >
                          <option value="">+ Додати блок...</option>
                          {BLOCK_TYPE_TEMPLATES.map((t) => (
                            <option key={t.type} value={t.type}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <DndContext
                        sensors={dndSensors}
                        collisionDetection={closestCenter}
                        onDragEnd={st.handleDragEndBlocks}
                      >
                        <SortableContext items={st.blockSortIds} strategy={rectSortingStrategy}>
                          <div className="flex flex-wrap gap-1.5">
                            {st.draftBlocks.map((blk, idx) => (
                              <SortableBlockChip
                                key={st.blockSortIds[idx]}
                                sortId={st.blockSortIds[idx]}
                                index={idx}
                                label={String(blk.type || '').replace('block_', '')}
                                isSelected={st.selectedBlockIdx === idx}
                                onSelect={() => {
                                  st.setSelectedBlockIdx(idx);
                                  st.setPreviewStepIdx(idx);
                                }}
                              />
                            ))}
                          </div>
                        </SortableContext>
                      </DndContext>
                    </div>

                    {st.currentEditBlock && (
                      <BlockPropertyEditorSwitch
                        block={st.currentEditBlock}
                        selectedBlockIdx={st.selectedBlockIdx}
                        totalBlocks={st.draftBlocks.length}
                        resolvedPreviewVars={st.resolvedPreviewVars}
                        draftBlocks={st.draftBlocks}
                        gradeId={st.activeGrade?.id}
                        subjectCategory={st.activeSubject?.subjectCategory || st.activeSubject?.id}
                        onUpdateBlock={(patch) => st.updateBlockAt(st.selectedBlockIdx, patch)}
                        onMoveBlockUp={() => {
                          const idx = st.selectedBlockIdx;
                          st.setDraftBlocks((prev) => {
                            const next = [...prev];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            return next;
                          });
                          st.setSelectedBlockIdx((i) => Math.max(0, i - 1));
                        }}
                        onDeleteBlock={() => {
                          const idx = st.selectedBlockIdx;
                          st.setDraftBlocks((prev) => prev.filter((_, i) => i !== idx));
                          st.setSelectedBlockIdx((i) => Math.max(0, i - 1));
                        }}
                        onRegenerateVars={() => st.setPreviewVariantNonce((n) => n + 1)}
                        registerFocus={st.registerFocus}
                        onNotify={st.notify}
                      />
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-[var(--border)] space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[var(--primary-dark)]">
                      🛡️ Контракт сценарію та педагогічна діагностика:
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      Критичні: {st.validation.errors.length} · Поради: {st.validation.warnings.length}
                    </span>
                  </div>

                  {st.validation.errors.length === 0 && st.validation.warnings.length === 0 ? (
                    <div className="status-panel status-panel--success text-xs">
                      ✅ Усі {st.draftBlocks.length} блоків пройшли контракт і педагогічні критерії без зауважень!
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {st.validation.errors.length === 0 && (
                        <div className="status-panel status-panel--success text-xs">
                          ✅ Контракт структури валідний (критичних помилок немає).
                        </div>
                      )}
                      {st.validation.errors.map((iss, i) => (
                        <div key={`err-${i}`} className="status-panel status-panel--danger text-xs space-y-0.5">
                          <strong>⛔ {iss.path}</strong>
                          <div>{iss.message}</div>
                          {iss.suggestion && (
                            <div className="text-[11px] opacity-90">Виправлення: {iss.suggestion}</div>
                          )}
                        </div>
                      ))}
                      {st.validation.warnings.map((iss, i) => (
                        <div key={`warn-${i}`} className="status-panel status-panel--warning text-xs space-y-0.5">
                          <strong>💡 {iss.path}</strong>
                          <div>{iss.message}</div>
                          {iss.suggestion && (
                            <div className="text-[11px] opacity-85">Порада: {iss.suggestion}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <AuthorPreviewPane
              lessonId={st.lessonId}
              draftBlocks={st.draftBlocks}
              previewStepIdx={st.previewStepIdx}
              previewWidth={st.previewWidth}
              previewTheme={st.previewTheme}
              previewVariantNonce={st.previewVariantNonce}
              previewSomaticModalOpen={st.previewSomaticModalOpen}
              resolvedPreviewBlock={st.resolvedPreviewBlock}
              profileSeed={st.profileSeed}
              onChangeWidth={st.setPreviewWidth}
              onChangeTheme={st.setPreviewTheme}
              onSelectStep={(idx) => {
                st.setPreviewStepIdx(idx);
                st.setSelectedBlockIdx(idx);
              }}
              onBumpVariantNonce={() => st.setPreviewVariantNonce((n) => n + 1)}
              onSetSomaticModalOpen={st.setPreviewSomaticModalOpen}
              onNotify={st.notify}
            />
          </div>
        </>
      )}
    </div>
  );
};
