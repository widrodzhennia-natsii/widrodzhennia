import React from 'react';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { AttributionFieldsEditor } from '../../curriculum/AttributionFieldsEditor';

interface AuthorLessonMetaCardProps {
  lessonTitle: string;
  lessonDesc: string;
  lessonEstimatedMinutes?: number;
  lessonTeacherHook: string;
  lessonFamilyMission: string;
  lessonAttribution?: ContentAttribution;
  onChangeTitle: (val: string) => void;
  onChangeDesc: (val: string) => void;
  onChangeEstimatedMinutes: (val: number | undefined) => void;
  onChangeTeacherHook: (val: string) => void;
  onChangeFamilyMission: (val: string) => void;
  onChangeAttribution?: (val: ContentAttribution | undefined) => void;
}

export const AuthorLessonMetaCard: React.FC<AuthorLessonMetaCardProps> = ({
  lessonTitle,
  lessonDesc,
  lessonEstimatedMinutes,
  lessonTeacherHook,
  lessonFamilyMission,
  lessonAttribution,
  onChangeTitle,
  onChangeDesc,
  onChangeEstimatedMinutes,
  onChangeTeacherHook,
  onChangeFamilyMission,
  onChangeAttribution,
}) => (
  <div className="space-y-2.5">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
      <div>
        <label className="block font-bold text-[var(--text-muted)] mb-1">Назва уроку</label>
        <input
          type="text"
          value={lessonTitle}
          onChange={(e) => onChangeTitle(e.target.value)}
          className="input-field py-1.5 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold text-[var(--text-muted)] mb-1">Короткий опис</label>
        <input
          type="text"
          value={lessonDesc}
          onChange={(e) => onChangeDesc(e.target.value)}
          className="input-field py-1.5 text-xs w-full"
        />
      </div>
    </div>

    <details className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
      <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
        ⏱️ Тривалість уроку, мотивація і домашня місія
        {lessonEstimatedMinutes ? ` · ${lessonEstimatedMinutes} хв` : ''}
      </summary>
      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="block font-bold text-[var(--text-muted)] mb-1">
            Орієнтовна тривалість (хв)
          </label>
          <input
            type="number"
            min={5}
            max={90}
            value={lessonEstimatedMinutes ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              onChangeEstimatedMinutes(v === '' ? undefined : Number(v));
            }}
            placeholder="20"
            className="input-field py-1.5 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--text-muted)] mb-1">
            Запитання для зацікавлення на старті
          </label>
          <input
            type="text"
            value={lessonTeacherHook}
            onChange={(e) => onChangeTeacherHook(e.target.value)}
            placeholder="Чому ця тема важлива у реальному житті..."
            className="input-field py-1.5 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--text-muted)] mb-1">
            Домашнє або родинне завдання
          </label>
          <input
            type="text"
            value={lessonFamilyMission}
            onChange={(e) => onChangeFamilyMission(e.target.value)}
            placeholder="Обговоріть або дослідіть удома..."
            className="input-field py-1.5 text-xs w-full"
          />
        </div>
      </div>
    </details>

    {onChangeAttribution && (
      <AttributionFieldsEditor
        scope="chapter"
        value={lessonAttribution}
        onChange={onChangeAttribution}
      />
    )}
  </div>
);
