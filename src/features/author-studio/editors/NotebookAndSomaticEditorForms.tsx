import React from 'react';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

export interface BasicBlockFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

const SOMATIC_ACTIVITY_INFO: Record<string, { title: string; summary: string }> = {
  double_sigh: {
    title: '🌬️ Подвійний вдих і довгий видих',
    summary: 'Швидко знижує напругу перед складною задачею: вдих — короткий довдих — плавний видих.',
  },
  vowel_sound_flow: {
    title: '🎶 Співучі голосні (А — О — У — І)',
    summary: 'М’яка артикуляційна та дихальна розминка, що допомагає налаштуватися на читання й голос.',
  },
  eye_eight: {
    title: '👀 Вправа для очей «Вісімка»',
    summary: 'Плавне стеження поглядом по траєкторії вісімки для зняття зорової втоми від екрана.',
  },
  muscle_squeeze: {
    title: '💪 Напруження і розслаблення м’язів',
    summary: 'Коротке стискання кулаків і плечей на 3 секунди з наступним повним скиданням напруги.',
  },
  vocal_humming: {
    title: '🐝 М’яке гудіння на видиху',
    summary: 'Заспокійливе м’яке «м-м-м» на видиху, яке вирівнює ритм дихання та концентрацію.',
  },
};

export const NotebookAndBossEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const isBoss = block.type === 'block_boss_challenge';
  return (
    <div className="space-y-2.5">
      <div>
        <label className="block font-bold mb-1">Заголовок завдання</label>
        <input
          type="text"
          value={block.title || ''}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>

      {isBoss && (
        <div>
          <label className="block font-bold mb-1">Коротка сюжетна передмова (необов’язково)</label>
          <input
            type="text"
            value={block.contextStory || ''}
            onChange={(e) => onUpdate({ contextStory: e.target.value || undefined })}
            placeholder="Навіщо потрібно виконати цей фінальний розрахунок..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
      )}

      <StructuredRichFieldEditor
        label="Умова задачі для учня"
        value={block.notebookPrompt || block.instruction || ''}
        onChange={(nextVal) => onUpdate({ notebookPrompt: nextVal })}
        rows={3}
        registerFocus={registerFocus}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="block font-bold mb-1">Правильна відповідь</label>
          <input
            type="text"
            value={String(block.correctAnswer ?? block.expectedValue ?? '')}
            onChange={(e) => onUpdate({ correctAnswer: e.target.value })}
            className="input-field py-1 text-xs w-full font-mono"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Одиниця виміру</label>
          <input
            type="text"
            value={block.unit || ''}
            onChange={(e) => onUpdate({ unit: e.target.value || undefined })}
            placeholder="см², кг, грн..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Допустима похибка (±)</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={block.answerTolerance ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              onUpdate({
                answerTolerance: raw === '' ? undefined : Math.max(0, Number(raw)),
              });
            }}
            placeholder="0 (точна)"
            className="input-field py-1 text-xs w-full font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Підказка для учня (кнопка «💡 Підказка»)</label>
          <input
            type="text"
            value={block.hint || ''}
            onChange={(e) => onUpdate({ hint: e.target.value || undefined })}
            placeholder="Яке правило або формулу згадати..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Порада для дорослого або вчителя</label>
          <input
            type="text"
            value={String(block.copilotAdvice || block.copilotHint || '')}
            onChange={(e) => onUpdate({ copilotAdvice: e.target.value || undefined })}
            placeholder="На що звернути увагу при поясненні..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>
    </div>
  );
};

export const SomaticPauseEditorForm: React.FC<Omit<BasicBlockFormProps, 'registerFocus'>> = ({
  block,
  onUpdate,
}) => {
  const actId = block.activityId || block.activity || 'double_sigh';
  const info = SOMATIC_ACTIVITY_INFO[actId] || SOMATIC_ACTIVITY_INFO.double_sigh;

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="sm:col-span-2">
          <label className="block font-bold mb-1">Оздоровча або дихальна практика</label>
          <select
            value={actId}
            onChange={(e) => onUpdate({ activityId: e.target.value })}
            className="input-field py-1 text-xs w-full font-bold"
          >
            {Object.entries(SOMATIC_ACTIVITY_INFO).map(([id, meta]) => (
              <option key={id} value={id}>
                {meta.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-bold mb-1">Тривалість (секунд)</label>
          <input
            type="number"
            min={5}
            max={180}
            value={block.durationSec || 25}
            onChange={(e) => onUpdate({ durationSec: Math.max(5, Number(e.target.value) || 25) })}
            className="input-field py-1 text-xs w-full font-mono"
          />
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] bg-[var(--surface)] p-2 rounded border border-[var(--border)]">
        {info.summary}
      </p>

      <div>
        <label className="block font-bold mb-1">Текст голосового супроводу під час паузи</label>
        <input
          type="text"
          value={block.guideVoiceText || ''}
          onChange={(e) => onUpdate({ guideVoiceText: e.target.value })}
          placeholder="Коротка спокійна інструкція для учня..."
          className="input-field py-1 text-xs w-full"
        />
      </div>

      <details className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
        <summary className="cursor-pointer font-bold text-[var(--text-muted)] select-none">
          ⏱️ Власний ритм вдиху і видиху (необов’язково)
        </summary>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] font-bold mb-0.5">Вдих (сек)</label>
            <input
              type="number"
              min={1}
              max={15}
              value={block.inhaleSec ?? ''}
              onChange={(e) =>
                onUpdate({
                  inhaleSec: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              placeholder="4"
              className="input-field py-1 text-xs w-full font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-0.5">Пауза (сек)</label>
            <input
              type="number"
              min={0}
              max={15}
              value={block.holdSec ?? ''}
              onChange={(e) =>
                onUpdate({
                  holdSec: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              placeholder="1"
              className="input-field py-1 text-xs w-full font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-0.5">Видих (сек)</label>
            <input
              type="number"
              min={1}
              max={20}
              value={block.exhaleSec ?? ''}
              onChange={(e) =>
                onUpdate({
                  exhaleSec: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              placeholder="6"
              className="input-field py-1 text-xs w-full font-mono"
            />
          </div>
        </div>
      </details>
    </div>
  );
};
