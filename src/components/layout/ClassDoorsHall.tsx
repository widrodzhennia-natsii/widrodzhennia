import React from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useMusicStudioStore } from '../../features/music-studio/useMusicStudioStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useThemeStore } from '../../core/state/useThemeStore';
import { resolveEffectiveDualCoding, useComfortStore } from '../../core/state/useComfortStore';
import { useRovingTabIndex } from '../../hooks/useRovingTabIndex';

interface ClassDoorsHallProps {
  studentName: string;
  onOpenDoor: (gradeId: string) => void;
  onOpenProfile: () => void;
}

export const ClassDoorsHall: React.FC<ClassDoorsHallProps> = ({
  studentName,
  onOpenDoor,
  onOpenProfile,
}) => {
  const grades = ContentLoaderService.getGrades();
  const { setStudioModalOpen } = useMusicStudioStore();
  const { openCartridges, openCoop, openDiary, openAudiobook, openSimulatorLab } = useSessionStore();
  const themeMode = useThemeStore((s) => s.themeMode);
  const { cvdMode, highContrast, dualCodingMode } = useComfortStore();
  const isDualActive = resolveEffectiveDualCoding({
    theme: themeMode,
    cvdMode,
    highContrast,
    dualCodingMode,
  });
  const { getItemProps } = useRovingTabIndex({
    itemCount: grades.length,
    columns: 4,
    loop: true,
  });

  return (
    <div className="space-y-5 max-w-[1120px] w-full min-w-0 mx-auto py-2">
      <div
        className="text-[var(--accent-text)] p-4 sm:p-5 rounded-[var(--radius-lg)] shadow-sm flex flex-col gap-3 sm:gap-3.5 border border-[var(--border)] min-w-0 max-w-full overflow-hidden"
        style={{ background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 min-w-0 max-w-full">
          <div className="space-y-1 text-center sm:text-left flex-prose-safe">
            <h1 className="text-xl sm:text-2xl lg:text-[1.75rem] font-extrabold tracking-tight leading-tight break-words">
              Вітаємо, {studentName}!
            </h1>
            <p className="text-xs sm:text-sm opacity-90 max-w-2xl mx-auto sm:mx-0 leading-snug">
              Оберіть клас (1–12), щоб переглянути предмети або відкрийте вільну творчість чи життєві навички:
            </p>
          </div>

          <div className="flex items-center justify-center sm:justify-end w-full sm:w-auto min-w-0">
            <Button
              variant="accent"
              onClick={onOpenProfile}
              size="sm"
              className="font-bold text-xs px-3.5 py-2"
            >
              👤 Мій Профіль
            </Button>
          </div>
        </div>

        <div
          className="pt-2.5 border-t flex flex-wrap items-center justify-center sm:justify-start gap-2 min-w-0 max-w-full"
          style={{ borderTopColor: 'color-mix(in srgb, var(--accent-text) 20%, transparent)' }}
        >
          <Button
            variant="outline"
            onClick={() => openSimulatorLab('doors')}
            size="sm"
            className="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          >
            🧪 Лабораторія симуляторів
          </Button>
          <Button
            variant="outline"
            onClick={() => openDiary('schedule')}
            size="sm"
            className="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          >
            📅 Розклад і Щоденник
          </Button>
          <Button
            variant="outline"
            onClick={() => openAudiobook()}
            size="sm"
            className="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          >
            🎧 Аудіохрестоматія
          </Button>
          <Button
            variant="outline"
            onClick={() => openCoop()}
            size="sm"
            className="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          >
            🤝 Сімейний Co-op
          </Button>
          <Button
            variant="outline"
            onClick={() => openCartridges('resilience')}
            size="sm"
            className="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          >
            🛡️ Життєві навички й Арена
          </Button>
          <Button
            variant="outline"
            onClick={() => setStudioModalOpen(true)}
            size="sm"
            className="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          >
            🎼 Музична майстерня
          </Button>
        </div>
      </div>

      <Card title="🚪 Двері Класів (1–12)">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-1">
          {grades.map((grade, idx) => {
            const chaptersCount = grade.subjects.reduce(
              (sum, s) => sum + Math.max(s.chapters?.length || 0, s.plannedChapterCount || 0),
              0
            );
            const hasSubjects = grade.subjects.length > 0;

            return (
              <button
                key={grade.id}
                type="button"
                {...getItemProps(idx)}
                onClick={() => onOpenDoor(grade.id)}
                className="door-card flex flex-col items-center justify-between gap-2 p-3.5 min-h-[148px] w-full text-center"
                style={{
                  borderColor: grade.isAvailable
                    ? 'var(--color-success-border)'
                    : grade.hasPartialMaterials
                    ? 'var(--color-warning-border)'
                    : 'var(--color-border)',
                  backgroundColor: grade.isAvailable
                    ? 'var(--color-success-bg)'
                    : grade.hasPartialMaterials
                    ? 'var(--color-warning-bg)'
                    : 'var(--color-surface)',
                }}
              >
                <div className="text-2xl" aria-hidden="true">🚪</div>

                <div className="text-center">
                  <span className="text-2xl font-black font-mono text-[var(--color-primary-dark)] block leading-none">
                    {grade.gradeNumber}
                  </span>
                  <span className="text-[0.6875rem] font-extrabold text-[var(--color-text)] block mt-0.5">
                    клас
                  </span>
                </div>

                {grade.isAvailable ? (
                  <span
                    className="text-[0.625rem] font-extrabold px-2 py-0.5 rounded-[var(--radius-sm)] border text-center max-w-full break-words leading-snug"
                    style={{
                      color: 'var(--color-success-text)',
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-success-border)',
                    }}
                  >
                    {isDualActive ? '✓ ' : ''}
                    {grade.subjects.length} предм. · {chaptersCount} тем
                  </span>
                ) : grade.hasPartialMaterials || hasSubjects ? (
                  <span
                    className="text-[0.625rem] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border text-center max-w-full break-words leading-snug"
                    style={{
                      color: 'var(--color-warning-text)',
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-warning-border)',
                    }}
                  >
                    {isDualActive ? '◐ ' : ''}Неповні матеріали
                  </span>
                ) : (
                  <span
                    className="text-[0.625rem] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border text-center max-w-full break-words leading-snug"
                    style={{
                      color: 'var(--color-neutral-text)',
                      backgroundColor: 'var(--color-neutral-bg)',
                      borderColor: 'var(--color-neutral-border)',
                    }}
                  >
                    {isDualActive ? '○ ' : ''}Матеріали відсутні
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
