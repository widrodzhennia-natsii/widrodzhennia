import React, { useMemo } from 'react';
import { SubjectConfig } from '../../curriculum/types';
import { extractQuestionBankData } from './bankExtraction';
import { DiagnosticCheckInPanel } from './InterleavedAndDiagnosticPanel';

interface SubjectDiagnosticCheckInProps {
  activeSubject?: SubjectConfig;
  selectedGradeId: string;
  selectedSubjectId: string;
  profileSeed: string;
  normCategory: string;
  chapterIdsOrder: string[];
  onJumpToChapter: (chapterIdx: number) => void;
}

export const SubjectDiagnosticCheckIn: React.FC<SubjectDiagnosticCheckInProps> = ({
  activeSubject,
  selectedGradeId,
  selectedSubjectId,
  profileSeed,
  normCategory,
  chapterIdsOrder,
  onJumpToChapter,
}) => {
  const exercises = useMemo(() => {
    return extractQuestionBankData({
      activeSubject,
      selectedGradeId,
      profileSeed,
      variantNonce: 0,
      activeCategory: activeSubject?.subjectCategory || selectedSubjectId,
    }).exercises;
  }, [activeSubject, selectedGradeId, profileSeed, selectedSubjectId]);

  return (
    <DiagnosticCheckInPanel
      exercises={exercises}
      subjectId={normCategory}
      chapterIdsOrder={chapterIdsOrder}
      onJumpToChapter={onJumpToChapter}
    />
  );
};
