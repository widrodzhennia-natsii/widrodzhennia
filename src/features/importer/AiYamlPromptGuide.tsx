import React from 'react';
import { TieredPromptBuilder } from './TieredPromptBuilder';

interface AiYamlPromptGuideProps {
  onCopied: () => void;
  initialGradeId?: string;
  initialSubjectCategory?: string;
}

export const AiYamlPromptGuide: React.FC<AiYamlPromptGuideProps> = ({
  onCopied,
  initialGradeId,
  initialSubjectCategory,
}) => {
  return (
    <TieredPromptBuilder
      initialGradeId={initialGradeId}
      initialSubjectCategory={initialSubjectCategory}
      initialOutputFormat="yaml"
      compactHeaderTitle="🤖 Градована специфікація та конструктор промтів для ШІ (YAML)"
      onCopied={onCopied}
    />
  );
};
