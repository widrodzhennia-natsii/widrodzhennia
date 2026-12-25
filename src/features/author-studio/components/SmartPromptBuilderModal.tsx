import React, { useMemo } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { GradeConfig, SubjectConfig } from '../../../curriculum/types';
import { isOfficialSubjectId } from '../../../core/curriculum/educationSubjectCatalog';
import { TieredPromptBuilder } from '../../importer/TieredPromptBuilder';
import { IMPORT_PIPELINE_COPY } from '../../importer/importPipelineCopy';

interface SmartPromptBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeGrade: GradeConfig | undefined;
  activeSubject: SubjectConfig | undefined;
  lessonTitle: string;
  draftBlocks: any[];
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const SmartPromptBuilderModal: React.FC<SmartPromptBuilderModalProps> = ({
  isOpen,
  onClose,
  activeGrade,
  activeSubject,
  lessonTitle,
  draftBlocks,
  onNotify,
}) => {
  const rawCategory = activeSubject?.subjectCategory || activeSubject?.id || 'math';
  const isCustomSubj = Boolean(
    activeSubject &&
      (!isOfficialSubjectId(activeSubject.subjectCategory) ||
        activeSubject.subjectCategory === 'custom')
  );
  const resolvedCustomLabel = isCustomSubj
    ? activeSubject?.subjectCategory &&
      activeSubject.subjectCategory !== 'custom' &&
      activeSubject.subjectCategory !== 'general'
      ? activeSubject.subjectCategory
      : activeSubject?.name
    : undefined;
  const resolvedBookTitle =
    activeSubject?.name && activeSubject.name !== resolvedCustomLabel
      ? activeSubject.name
      : activeSubject?.isCustom
      ? activeSubject.name
      : undefined;

  const initialEngineIds = useMemo(() => {
    const ids: string[] = [];
    for (const blk of draftBlocks || []) {
      if (blk?.type === 'block_interactive_sandbox' && typeof blk.engineId === 'string') {
        if (!ids.includes(blk.engineId)) ids.push(blk.engineId);
      }
      if (ids.length >= 6) break;
    }
    return ids;
  }, [draftBlocks]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={IMPORT_PIPELINE_COPY.promptBuilderModalTitle}
      maxWidthClass="max-w-[95vw]"
    >
      <div className="space-y-3 text-xs">
        <div className="space-y-1 text-[var(--text-muted)] leading-relaxed">
          <p>{IMPORT_PIPELINE_COPY.smartPromptIntroLead}</p>
          <p className="text-[11px]">
            <strong className="text-[var(--text)]">{IMPORT_PIPELINE_COPY.pipelineFlowLine}.</strong>{' '}
            {IMPORT_PIPELINE_COPY.smartPromptIntroHint}
          </p>
        </div>

        <TieredPromptBuilder
          initialGradeId={activeGrade?.id}
          initialSubjectCategory={isCustomSubj ? 'custom' : rawCategory}
          initialCustomSubjectLabel={resolvedCustomLabel}
          initialSubjectDomain={activeSubject?.subjectDomain}
          initialBookTitle={resolvedBookTitle}
          initialAuthorLabel={activeSubject?.authorLabel}
          initialLessonTitle={lessonTitle}
          initialEngineIds={initialEngineIds}
          initialOutputFormat="json"
          hideDestinationMetaFields={true}
          defaultExpanded={true}
          compactHeaderTitle={IMPORT_PIPELINE_COPY.promptBuilderCompactTitle}
          onCopied={() =>
            onNotify('Промт скопійовано! Передайте його ШІ, а JSON-відповідь імпортуйте в курс.', 'success')
          }
        />
      </div>
    </Modal>
  );
};
