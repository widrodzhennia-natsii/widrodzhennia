import React, { useMemo } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { GradeConfig, SubjectConfig } from '../../../curriculum/types';
import { isOfficialSubjectId } from '../../../core/curriculum/educationSubjectCatalog';
import { TieredPromptBuilder } from '../../importer/TieredPromptBuilder';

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
      if (ids.length >= 3) break;
    }
    return ids;
  }, [draftBlocks]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🤖 Конструктор промту для ШІ (урок або ціла книга)"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-3 text-xs">
        <p className="text-[var(--text-muted)] leading-relaxed">
          Налаштуйте промт під один урок або одразу під цілу книгу чи курс. Готову відповідь ШІ
          вставте через <strong>«📥 Імпорт (.yaml / .zip)»</strong> або у вкладку{' '}
          <strong>«📄 Код YAML»</strong>.
        </p>

        <TieredPromptBuilder
          initialGradeId={activeGrade?.id}
          initialSubjectCategory={isCustomSubj ? 'custom' : rawCategory}
          initialCustomSubjectLabel={resolvedCustomLabel}
          initialSubjectDomain={activeSubject?.subjectDomain}
          initialBookTitle={resolvedBookTitle}
          initialAuthorLabel={activeSubject?.authorLabel}
          initialLessonTitle={lessonTitle}
          initialEngineIds={initialEngineIds}
          defaultExpanded={true}
          compactHeaderTitle="🤖 Налаштування промту під урок або книгу"
          onCopied={() =>
            onNotify('Промт скопійовано! Передайте його ШІ, а результат імпортуйте в курс.', 'success')
          }
        />
      </div>
    </Modal>
  );
};
