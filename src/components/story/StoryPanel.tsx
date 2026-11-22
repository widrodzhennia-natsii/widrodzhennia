import React from 'react';
import { Card } from '../ui/Card';
import { ReadAloudBar } from '../comfort/ReadAloudBar';

interface StoryPanelProps {
  chapterTitle: string;
  chapterDescription?: string;
  speakerName?: string;
  contextStory?: string;
}

export const StoryPanel: React.FC<StoryPanelProps> = ({
  chapterTitle,
  chapterDescription,
  speakerName,
  contextStory,
}) => {
  if (!chapterDescription && !contextStory) {
    return null;
  }

  const speechText = [chapterTitle, chapterDescription, contextStory].filter(Boolean).join('. ');

  return (
    <Card title={chapterTitle || 'Матеріали уроку'}>
      <div className="space-y-3">
        <ReadAloudBar sourceId={`story_panel_${chapterTitle}`} text={speechText} />

        {chapterDescription && (
          <p className="reading-focus-item p-1.5 text-xs text-[var(--color-muted)] leading-relaxed">
            {chapterDescription}
          </p>
        )}

        {contextStory && contextStory !== chapterDescription && (
          <div className="reading-focus-item mt-2 p-3 bg-[var(--color-bg)] rounded-[var(--radius-sm)] border border-[var(--color-border)] text-xs space-y-1">
            {speakerName && (
              <span className="font-extrabold text-[var(--color-primary-dark)] block">
                {speakerName}
              </span>
            )}
            <p className="text-[var(--color-text)] leading-relaxed">{contextStory}</p>
          </div>
        )}
      </div>
    </Card>
  );
};
