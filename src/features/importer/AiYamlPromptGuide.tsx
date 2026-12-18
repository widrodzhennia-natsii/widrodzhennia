import React from 'react';
import { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { TieredPromptBuilder } from './TieredPromptBuilder';

interface AiYamlPromptGuideProps {
  onCopied: () => void;
  initialGradeId?: string;
  initialSubjectCategory?: string;
  initialSubjectDomain?: EducationDomainId;
  initialBookTitle?: string;
  initialAuthorLabel?: string;
}

export const AiYamlPromptGuide: React.FC<AiYamlPromptGuideProps> = ({
  onCopied,
  initialGradeId,
  initialSubjectCategory,
  initialSubjectDomain,
  initialBookTitle,
  initialAuthorLabel,
}) => {
  return (
    <TieredPromptBuilder
      initialGradeId={initialGradeId}
      initialSubjectCategory={initialSubjectCategory}
      initialSubjectDomain={initialSubjectDomain}
      initialBookTitle={initialBookTitle}
      initialAuthorLabel={initialAuthorLabel}
      initialOutputFormat="yaml"
      compactHeaderTitle="🤖 Конструктор промту для ШІ (YAML)"
      onCopied={onCopied}
    />
  );
};
