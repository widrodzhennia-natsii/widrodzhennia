import React, { Suspense } from 'react';
import { Button } from '../../components/ui/Button';
import { exportLessonYamlDownload } from '../../core/export/course-exporter';
import { BLOCK_TYPE_TEMPLATES } from './presets/blockTemplates';
import { TagPalettePanel } from './TagPalettePanel';
import { AuthorGuidePanel } from './AuthorGuidePanel';
import { MicroFeedAuthorTab } from './MicroFeedAuthorTab';
import { DiagramBuilderForm } from './DiagramBuilderForm';
import { AuthorGateDrawer } from './components/AuthorGateDrawer';
import { AuthorCourseBar } from './components/AuthorCourseBar';
import { AuthorPreviewPane } from './components/AuthorPreviewPane';
import { AuthorTopBar } from './components/AuthorTopBar';
import { AuthorDraftBanners } from './components/AuthorDraftBanners';
import { AuthorBlockPipelineBar } from './components/AuthorBlockPipelineBar';
import { AuthorLessonMetaCard } from './components/AuthorLessonMetaCard';
import { AuthorContractStatusPanel } from './components/AuthorContractStatusPanel';
import { AuthorYamlEditorPane } from './components/AuthorYamlEditorPane';
import { SmartPromptBuilderModal } from './components/SmartPromptBuilderModal';
import { AuthorDraftLibraryModal } from './components/AuthorDraftLibraryModal';
import { BlockPropertyEditorSwitch } from './editors/BlockPropertyEditorSwitch';
import { useAuthorStudioState } from './hooks/useAuthorStudioState';

import { LazyModalErrorBoundary, lazyWithRetry } from '../../components/ui/LazyBoundary';
import { CalmLoader } from '../../components/ui/CalmLoader';

const QuestGraphLazy = lazyWithRetry(() => import('./QuestGraphLazy'));

interface AuthorStudioProps {
  initialGradeId?: string;
  initialSubjectId?: string;
  onExitStudio: () => void;
  onOpenImportModal: () => void;
}

const EDITOR_TABS = [
  ['form', '🧩 Блоки'],
  ['diagram', '🗺️ Діаграми'],
  ['graph', '🕸️ Схема переходів'],
  ['yaml', '📄 Код YAML'],
] as const;

export const AuthorStudio: React.FC<AuthorStudioProps> = ({
  initialGradeId,
  initialSubjectId,
  onExitStudio,
  onOpenImportModal,
}) => {
  const st = useAuthorStudioState(initialGradeId, initialSubjectId);
  const [showPromptModal, setShowPromptModal] = React.useState(false);
  const [showDraftLibrary, setShowDraftLibrary] = React.useState(false);

  const handleEditStepFromPreview = (idx: number) => {
    st.setStudioTab('editor');
    st.setEditorMode('form');
    st.setSelectedBlockIdx(idx);
    st.setPreviewStepIdx(idx);
    window.setTimeout(() => {
      document.getElementById('author-block-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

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
        onOpenPromptModal={() => setShowPromptModal(true)}
        onOpenDraftLibrary={() => setShowDraftLibrary(true)}
        savedDraftsCount={st.savedDrafts.length}
        onOpenImportModal={onOpenImportModal}
        onToggleGateSettings={() => st.setShowGateSettings((s) => !s)}
        onLockSession={st.lockAuthorSession}
        onNotify={st.notify}
      />

      <AuthorDraftLibraryModal
        isOpen={showDraftLibrary}
        onClose={() => setShowDraftLibrary(false)}
        drafts={st.savedDrafts}
        activeDraftId={st.activeSavedDraftId}
        currentLessonTitle={st.lessonTitle}
        currentBlocksCount={st.draftBlocks.length}
        onSaveNew={st.handleSaveToLibrary}
        onUpdateActive={st.handleUpdateActiveLibraryDraft}
        onLoadDraft={st.handleLoadLibraryDraft}
        onRenameDraft={st.handleRenameLibraryDraft}
        onDeleteDraft={st.handleDeleteLibraryDraft}
      />

      <SmartPromptBuilderModal
        isOpen={showPromptModal}
        onClose={() => setShowPromptModal(false)}
        activeGrade={st.activeGrade}
        activeSubject={st.activeSubject}
        lessonTitle={st.lessonTitle}
        draftBlocks={st.draftBlocks}
        onNotify={st.notify}
      />

      {st.showGateSettings && (
        <AuthorGateDrawer
          gateMode={st.gateMode}
          sessionTtlHours={st.sessionTtlHours}
          draftPin={st.draftPin}
          onDraftPinChange={st.setDraftPin}
          onSetGateConfig={st.setGateConfig}
          onResetStudentProgress={st.handleResetStudentProgress}
          onClose={() => st.setShowGateSettings(false)}
          onNotify={st.notify}
        />
      )}

      <AuthorDraftBanners
        pendingOtherDraft={st.pendingOtherDraft}
        restoredDraftAt={st.restoredDraftAt}
        onRestoreOtherDraft={st.handleRestoreOtherDraft}
        onDismissOtherDraft={st.handleDismissOtherDraft}
        onSaveLesson={st.handleSaveLesson}
        onDiscardCurrentDraft={st.handleDiscardCurrentDraft}
      />

      {st.studioTab === 'guide' ? (
        <AuthorGuidePanel
          initialGradeId={st.activeGrade?.id}
          initialSubjectCategory={st.activeSubject?.subjectCategory}
          initialSubjectDomain={st.activeSubject?.subjectDomain}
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
            newCourseDraft={st.newCourseDraft}
            onSelectGrade={(gId) => {
              st.setSelectedGradeId(gId);
              const g = st.grades.find((item) => item.id === gId);
              if (g?.subjects[0]) st.setSelectedSubjectId(g.subjects[0].id);
            }}
            onSelectSubject={st.setSelectedSubjectId}
            onSelectChapter={st.setSelectedChapterId}
            onToggleNewCourseForm={() => st.setShowNewCourseForm((v) => !v)}
            onNewCourseDraftChange={st.setNewCourseDraft}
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
                    {EDITOR_TABS.map(([mode, label]) => (
                      <Button
                        key={mode}
                        type="button"
                        variant={st.editorMode === mode ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => st.handleSwitchEditorMode(mode)}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {st.hasUnsavedChanges && (
                      <Button type="button" variant="outline" size="sm" onClick={st.handleDiscardCurrentDraft}>
                        ↺ Скинути чернетку
                      </Button>
                    )}
                    <Button type="button" variant="accent" size="sm" onClick={st.handleSaveLesson}>
                      💾 Зберегти зміни
                    </Button>
                  </div>
                </div>

                <AuthorLessonMetaCard
                  lessonTitle={st.lessonTitle}
                  lessonDesc={st.lessonDesc}
                  lessonEstimatedMinutes={st.lessonEstimatedMinutes}
                  lessonTeacherHook={st.lessonTeacherHook}
                  lessonFamilyMission={st.lessonFamilyMission}
                  lessonAttribution={st.lessonAttribution}
                  onChangeTitle={st.setLessonTitle}
                  onChangeDesc={st.setLessonDesc}
                  onChangeEstimatedMinutes={st.setLessonEstimatedMinutes}
                  onChangeTeacherHook={st.setLessonTeacherHook}
                  onChangeFamilyMission={st.setLessonFamilyMission}
                  onChangeAttribution={st.setLessonAttribution}
                />

                <TagPalettePanel
                  onInsertSnippet={st.handleInsertSnippet}
                  activeGradeId={st.activeGrade?.id}
                  activeSubjectCategory={st.activeSubject?.subjectCategory}
                  activeSubjectDomain={st.activeSubject?.subjectDomain}
                />

                {st.editorMode === 'yaml' ? (
                  <AuthorYamlEditorPane
                    yamlCodeText={st.yamlCodeText}
                    yamlParseError={st.yamlParseError}
                    blocksCount={st.draftBlocks.length}
                    isContractValid={st.validation.isValid}
                    onChangeYaml={st.handleYamlChange}
                    onRefreshFromBuilder={() => st.handleSwitchEditorMode('yaml')}
                    onExportYaml={() => {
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
                        authorLabel: st.lessonAttribution?.authorLabel,
                        attribution: st.lessonAttribution,
                        blocks: st.draftBlocks,
                      });
                      st.notify('YAML перевірено й експортовано!', 'success');
                    }}
                    registerFocus={st.registerFocus}
                  />
                ) : st.editorMode === 'diagram' ? (
                  <DiagramBuilderForm
                    onInsertSnippet={(snippet) => {
                      st.handleInsertSnippet(snippet);
                      st.setEditorMode('form');
                    }}
                  />
                ) : st.editorMode === 'graph' ? (
                  <LazyModalErrorBoundary mode="inline" fallbackTitle="Не вдалося відкрити схему переходів">
                    <Suspense fallback={<CalmLoader mode="card" label="Відкриваємо схему переходів…" />}>
                      <QuestGraphLazy
                        blocks={st.draftBlocks}
                        selectedIndex={st.selectedBlockIdx}
                        onSelectBlock={(idx) => { st.setSelectedBlockIdx(idx); st.setPreviewStepIdx(idx); }}
                        onUpdateBlocks={st.setDraftBlocks}
                      />
                    </Suspense>
                  </LazyModalErrorBoundary>
                ) : (
                  <div id="author-block-editor" className="space-y-3">
                    <AuthorBlockPipelineBar
                      draftBlocks={st.draftBlocks}
                      blockSortIds={st.blockSortIds}
                      selectedBlockIdx={st.selectedBlockIdx}
                      onSelectBlock={(idx) => { st.setSelectedBlockIdx(idx); st.setPreviewStepIdx(idx); }}
                      onAppendBlock={(type) => {
                        const tpl = BLOCK_TYPE_TEMPLATES.find((t) => t.type === type);
                        if (!tpl) return;
                        st.setDraftBlocks((prev) => [...prev, tpl.create(prev.length + 1)]);
                        st.setSelectedBlockIdx(st.draftBlocks.length);
                        st.setPreviewStepIdx(st.draftBlocks.length);
                      }}
                      onInsertBlockAfter={st.insertBlockAfter}
                      onDuplicateBlock={st.duplicateBlockAt}
                      onDragEndBlocks={st.handleDragEndBlocks}
                    />
                    {st.currentEditBlock && (
                      <BlockPropertyEditorSwitch
                        block={st.currentEditBlock}
                        selectedBlockIdx={st.selectedBlockIdx}
                        totalBlocks={st.draftBlocks.length}
                        resolvedPreviewVars={st.resolvedPreviewVars}
                        draftBlocks={st.draftBlocks}
                        gradeId={st.activeGrade?.id}
                        subjectCategory={st.activeSubject?.subjectCategory || st.activeSubject?.id}
                        subjectDomain={st.activeSubject?.subjectDomain}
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
                        onInsertVarToken={(token) => st.handleInsertSnippet(token)}
                        registerFocus={st.registerFocus}
                        onNotify={st.notify}
                      />
                    )}
                  </div>
                )}

                <AuthorContractStatusPanel
                  blocksCount={st.draftBlocks.length}
                  isValid={st.validation.isValid}
                  errors={st.validation.errors}
                  warnings={st.validation.warnings}
                />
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
              onSelectStep={(idx) => { st.setPreviewStepIdx(idx); st.setSelectedBlockIdx(idx); }}
              onEditStepFromPreview={handleEditStepFromPreview}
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
