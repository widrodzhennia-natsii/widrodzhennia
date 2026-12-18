import React from 'react';
import { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { PromptOutputFormat } from '../author-studio/presets/promptSpecComposer';
import { TieredPromptBuilder } from './TieredPromptBuilder';

interface AiYamlPromptGuideProps {
  onCopied: () => void;
  initialGradeId?: string;
  initialSubjectCategory?: string;
  initialSubjectDomain?: EducationDomainId;
  initialBookTitle?: string;
  initialAuthorLabel?: string;
  initialOutputFormat?: PromptOutputFormat;
  hideDestinationMetaFields?: boolean;
}

export const AiYamlPromptGuide: React.FC<AiYamlPromptGuideProps> = ({
  onCopied,
  initialGradeId,
  initialSubjectCategory,
  initialSubjectDomain,
  initialBookTitle,
  initialAuthorLabel,
  initialOutputFormat = 'json',
  hideDestinationMetaFields = false,
}) => {
  return (
    <TieredPromptBuilder
      initialGradeId={initialGradeId}
      initialSubjectCategory={initialSubjectCategory}
      initialSubjectDomain={initialSubjectDomain}
      initialBookTitle={initialBookTitle}
      initialAuthorLabel={initialAuthorLabel}
      initialOutputFormat={initialOutputFormat}
      hideDestinationMetaFields={hideDestinationMetaFields}
      compactHeaderTitle="🤖 2. Конструктор промту для ШІ (якщо створюєте з нуля)"
      onCopied={onCopied}
    />
  );
};
