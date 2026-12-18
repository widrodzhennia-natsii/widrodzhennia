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
  const initialSubjectCategory = activeSubject?.subjectCategory || activeSubject?.id || 'math';
  const isCustomSubj = Boolean(
    activeSubject &&
      (!isOfficialSubjectId(activeSubject.subjectCategory) ||
        activeSubject.subjectCategory === 'custom')
  );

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
      title="🤖 Розумний конструктор ШІ-промту для уроку"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-3 text-xs">
        <p className="text-[var(--text-muted)] leading-relaxed">
          Оберіть клас, предмет або власну книгу, потрібні формати завдань і тренажери. Промт
          автоматично підкаже ШІ, які параметри можна змінювати в обраних симуляторах — готову
          відповідь ШІ одразу вставте через <strong>«📥 Імпорт»</strong> або{' '}
          <strong>«📄 Прямий YAML»</strong>.
        </p>

        <TieredPromptBuilder
          initialGradeId={activeGrade?.id}
          initialSubjectCategory={isCustomSubj ? 'custom' : initialSubjectCategory}
          initialCustomSubjectLabel={isCustomSubj ? activeSubject?.name : undefined}
          initialSubjectDomain={activeSubject?.subjectDomain}
          initialBookTitle={activeSubject?.name}
          initialAuthorLabel={activeSubject?.authorLabel}
          initialLessonTitle={lessonTitle}
          initialEngineIds={initialEngineIds}
          defaultExpanded={true}
          compactHeaderTitle="🤖 Налаштування промту під поточний урок"
          onCopied={() =>
            onNotify('Промт скопійовано! Передайте його ШІ, а результат імпортуйте в урок.', 'success')
          }
        />
      </div>
    </Modal>
  );
};
