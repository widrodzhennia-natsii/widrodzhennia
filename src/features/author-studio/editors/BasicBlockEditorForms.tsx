import React from 'react';
import { FocusRegisterFn } from './InteractiveSandboxEditorForm';

interface BasicBlockFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
}

export const DialogueEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
    <div>
      <label className="block font-bold mb-1">Персонаж</label>
      <input
        type="text"
        value={block.speaker || ''}
        onChange={(e) => onUpdate({ speaker: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Емоція</label>
      <select
        value={block.emote || 'idea'}
        onChange={(e) => onUpdate({ emote: e.target.value })}
        className="input-field py-1 text-xs w-full"
      >
        <option value="idea">💡 idea</option>
        <option value="joy">😊 joy</option>
        <option value="question">❓ question</option>
        <option value="sweat">😅 sweat</option>
      </select>
    </div>
    <div className="sm:col-span-2">
      <label className="block font-bold mb-1">Текст репліки</label>
      <textarea
        rows={3}
        value={block.text || ''}
        onChange={(e) => onUpdate({ text: e.target.value })}
        {...registerFocus((v) => onUpdate({ text: v }))}
        className="input-field text-xs w-full"
      />
    </div>
  </div>
);

export const TheoryAndFactEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => {
  const isTheory = block.type === 'block_theory_rule';
  return (
    <div className="space-y-2">
      <div>
        <label className="block font-bold mb-1">Заголовок</label>
        <input
          type="text"
          value={block.title || block.headline || ''}
          onChange={(e) => onUpdate({ title: e.target.value, headline: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Текст / теорія (можна вставляти SVG і теги)</label>
        <textarea
          rows={4}
          value={block.ruleSummary || block.contentSummary || ''}
          onChange={(e) =>
            onUpdate(isTheory ? { ruleSummary: e.target.value } : { contentSummary: e.target.value })
          }
          {...registerFocus((v) =>
            onUpdate(isTheory ? { ruleSummary: v } : { contentSummary: v })
          )}
          className="input-field text-xs w-full"
        />
      </div>
    </div>
  );
};

export const TextMarkingEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => (
  <div className="space-y-2">
    <div>
      <label className="block font-bold mb-1">Умова завдання (prompt)</label>
      <input
        type="text"
        value={block.prompt || ''}
        onChange={(e) => onUpdate({ prompt: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Еталон речення з мітками [[role:слово]]</label>
      <textarea
        rows={2}
        value={block.sentence || ''}
        onChange={(e) => onUpdate({ sentence: e.target.value })}
        {...registerFocus((v) => onUpdate({ sentence: v }))}
        className="input-field text-xs w-full font-mono"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">
        Інструменти (через кому: subj, pred, attr, obj, adv, ortho...)
      </label>
      <input
        type="text"
        value={(block.availableTools || []).join(', ')}
        onChange={(e) =>
          onUpdate({
            availableTools: e.target.value
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
        className="input-field py-1 text-xs w-full font-mono"
      />
    </div>
  </div>
);

export const NotebookAndBossEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => (
  <div className="space-y-2">
    <div>
      <label className="block font-bold mb-1">Умова задачі</label>
      <textarea
        rows={3}
        value={block.notebookPrompt || block.instruction || ''}
        onChange={(e) => onUpdate({ notebookPrompt: e.target.value })}
        {...registerFocus((v) => onUpdate({ notebookPrompt: v }))}
        className="input-field text-xs w-full"
      />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Очікувана відповідь</label>
        <input
          type="text"
          value={String(block.correctAnswer ?? '')}
          onChange={(e) => onUpdate({ correctAnswer: e.target.value })}
          className="input-field py-1 text-xs w-full font-mono"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Підказка для дорослого (copilot)</label>
        <input
          type="text"
          value={String(block.copilotAdvice || block.copilotHint || '')}
          onChange={(e) => onUpdate({ copilotAdvice: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
  </div>
);

export const QuizEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => (
  <div className="space-y-2">
    <div>
      <label className="block font-bold mb-1">Запитання тесту</label>
      <input
        type="text"
        value={block.question || ''}
        onChange={(e) => onUpdate({ question: e.target.value })}
        {...registerFocus((v) => onUpdate({ question: v }))}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Пояснення</label>
      <input
        type="text"
        value={block.explanation || ''}
        onChange={(e) => onUpdate({ explanation: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
  </div>
);

export const SomaticPauseEditorForm: React.FC<Omit<BasicBlockFormProps, 'registerFocus'>> = ({
  block,
  onUpdate,
}) => (
  <div className="grid grid-cols-2 gap-2">
    <div>
      <label className="block font-bold mb-1">Вправа</label>
      <select
        value={block.activityId || 'double_sigh'}
        onChange={(e) => onUpdate({ activityId: e.target.value })}
        className="input-field py-1 text-xs w-full"
      >
        <option value="double_sigh">double_sigh</option>
        <option value="vowel_sound_flow">vowel_sound_flow</option>
        <option value="eye_eight">eye_eight</option>
        <option value="muscle_squeeze">muscle_squeeze</option>
        <option value="vocal_humming">vocal_humming</option>
      </select>
    </div>
    <div>
      <label className="block font-bold mb-1">Тривалість (с)</label>
      <input
        type="number"
        value={block.durationSec || 25}
        onChange={(e) => onUpdate({ durationSec: Number(e.target.value) })}
        className="input-field py-1 text-xs w-full font-mono"
      />
    </div>
    <div className="col-span-2">
      <label className="block font-bold mb-1">Текст супроводу (guideVoiceText)</label>
      <input
        type="text"
        value={block.guideVoiceText || ''}
        onChange={(e) => onUpdate({ guideVoiceText: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
  </div>
);
