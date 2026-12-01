import React, { useMemo } from 'react';
import { JournalEntry } from '../../core/contracts/profile.contract';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useLearningRhythmStore } from './useLearningRhythmStore';

interface LearningRhythmCompassProps {
  journal: JournalEntry[];
}

interface BucketStats {
  id: 'morning' | 'afternoon' | 'evening';
  label: string;
  range: string;
  total: number;
  correct: number;
}

function getBucketForHour(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  return 'evening';
}

export const LearningRhythmCompass: React.FC<LearningRhythmCompassProps> = ({ journal }) => {
  const samples = useLearningRhythmStore((s) => s.samples);

  const summary = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    // Combine explicit attempt samples + journal timestamps (counted as completed accurate work)
    const combined = [
      ...samples.map((s) => ({ timestamp: s.timestamp, subjectId: s.subjectId, correct: s.correct })),
      ...journal.map((j) => ({ timestamp: j.timestamp, subjectId: 'journal', correct: true })),
    ];

    const buckets: Record<'morning' | 'afternoon' | 'evening', BucketStats> = {
      morning: { id: 'morning', label: '🌅 Ранок', range: '05:00–12:00', total: 0, correct: 0 },
      afternoon: { id: 'afternoon', label: '☀️ День', range: '12:00–17:00', total: 0, correct: 0 },
      evening: { id: 'evening', label: '🌙 Вечір', range: '17:00–05:00', total: 0, correct: 0 },
    };

    const bySubject: Record<string, { total: number; correct: number }> = {};
    let weekTotal = 0;
    let weekCorrect = 0;

    for (const item of combined) {
      const d = new Date(item.timestamp);
      const bId = getBucketForHour(d.getHours());
      buckets[bId].total += 1;
      if (item.correct) buckets[bId].correct += 1;

      if (item.timestamp >= weekAgo) {
        weekTotal += 1;
        if (item.correct) weekCorrect += 1;
      }

      if (item.subjectId && item.subjectId !== 'journal') {
        if (!bySubject[item.subjectId]) bySubject[item.subjectId] = { total: 0, correct: 0 };
        bySubject[item.subjectId].total += 1;
        if (item.correct) bySubject[item.subjectId].correct += 1;
      }
    }

    const activeBuckets = Object.values(buckets).filter((b) => b.total > 0);
    const bestBucket =
      activeBuckets.length > 0
        ? [...activeBuckets].sort(
            (a, b) => b.correct / b.total - a.correct / a.total || b.total - a.total
          )[0]
        : null;

    const needsShorterApproaches = Object.entries(bySubject)
      .filter(([, st]) => st.total >= 3 && st.correct / st.total < 0.65)
      .map(([subj]) => ContentLoaderService.getSubjectCategoryName(subj));

    const weekAccuracyPct = weekTotal > 0 ? Math.round((weekCorrect / weekTotal) * 100) : null;

    return {
      totalCount: combined.length,
      buckets: Object.values(buckets),
      bestBucket,
      weekTotal,
      weekAccuracyPct,
      needsShorterApproaches,
    };
  }, [samples, journal]);

  return (
    <section
      className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2.5 text-xs"
      aria-label="Приватний компас ритму навчання"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-[var(--primary-dark)]">
          🧭 Компас ритму навчання (100% локально)
        </span>
        <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
          За тиждень: {summary.weekTotal} дій
          {summary.weekAccuracyPct !== null ? ` · точність ${summary.weekAccuracyPct}%` : ''}
        </span>
      </div>

      {summary.totalCount === 0 ? (
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          Виконайте кілька завдань у курсах — тут з’явиться персональна статистика, у які години ви розв’язуєте задачі найточніше.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {summary.buckets.map((b) => {
              const acc = b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0;
              return (
                <div
                  key={b.id}
                  className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-0.5"
                >
                  <div className="font-extrabold text-[var(--text)] flex items-center justify-between">
                    <span>{b.label}</span>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--primary-dark)]">
                      {b.total > 0 ? `${acc}%` : '—'}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                    {b.range} · {b.total} спроб
                  </div>
                </div>
              );
            })}
          </div>

          {summary.bestBucket && (
            <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)] text-[11px] font-semibold">
              ✨ Найкраща концентрація: <strong>{summary.bestBucket.label}</strong> ({Math.round((summary.bestBucket.correct / summary.bestBucket.total) * 100)}% точних кроків).
            </div>
          )}

          {summary.needsShorterApproaches.length > 0 && (
            <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-warning-bg)] border border-[var(--color-warning-border)] text-[var(--color-warning-text)] text-[11px] font-semibold">
              💡 Рекомендація: у темах «{summary.needsShorterApproaches.join(', ')}» варто робити коротші підходи по 5–10 хв із паузами.
            </div>
          )}
        </>
      )}
    </section>
  );
};
