import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import type { Chapter, SubjectConfig } from '../../curriculum/types';
import {
  AI_INVOLVEMENT_LABELS,
  CONTENT_MODALITY_LABELS,
} from '../../core/contracts/attribution.contract';
import { aggregateSubjectAttribution } from '../../core/curriculum/attributionHelper';

interface BookAttributionModalProps {
  subject: SubjectConfig | null;
  chaptersOverride?: Chapter[];
  isOpen: boolean;
  onClose: () => void;
}

const PermissionRow: React.FC<{ label: string; allowed: boolean; noteYes?: string; noteNo?: string }> = ({
  label,
  allowed,
  noteYes = 'Дозволено',
  noteNo = 'Не дозволено',
}) => (
  <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border)] last:border-b-0 text-xs min-w-0">
    <span className="text-[var(--text)] font-medium truncate">{label}</span>
    <span
      className={`font-extrabold shrink-0 ${
        allowed ? 'text-[var(--primary-dark)]' : 'text-[var(--text-muted)]'
      }`}
    >
      {allowed ? `✓ ${noteYes}` : `— ${noteNo}`}
    </span>
  </div>
);

export const BookAttributionContent: React.FC<{
  subject: SubjectConfig;
  chaptersOverride?: Chapter[];
  onClose?: () => void;
}> = ({ subject, chaptersOverride, onClose }) => {
  const info = aggregateSubjectAttribution(subject, chaptersOverride);
  const perms = info.license.permissions;
  const verif = info.verification;
  const isWarn = verif.meta.isWarning;

  return (
    <div className="space-y-4 text-xs min-w-0 max-w-full">
      {/* 0. Verification & Quality/Testing Status */}
      <section
        className="p-3.5 rounded-[var(--radius-md)] border space-y-1.5"
        style={{
          backgroundColor: isWarn ? 'var(--color-warning-bg)' : 'var(--color-success-bg)',
          borderColor: isWarn ? 'var(--color-warning-border)' : 'var(--color-success-border)',
          color: isWarn ? 'var(--color-warning-text)' : 'var(--color-success-text)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-extrabold text-sm">
            {verif.meta.icon} {verif.meta.title}
          </div>
          {info.unverifiedChapterCount > 0 && (
            <span className="text-[11px] font-bold tabular-nums">
              Тем на перевірці: {info.unverifiedChapterCount} із {info.chapterRows.length}
            </span>
          )}
        </div>
        <p className="text-[11px] leading-relaxed opacity-95">
          {verif.reviewNote || verif.meta.summary}
        </p>
        {(verif.reviewedBy || verif.endorsedBy) && (
          <div className="pt-1 text-[11px] space-y-0.5 font-semibold">
            {verif.reviewedBy && <div>Перевірено / затверджено: {verif.reviewedBy}</div>}
            {verif.endorsedBy && <div>Рекомендовано: {verif.endorsedBy}</div>}
          </div>
        )}
      </section>

      {/* 1. Primary provenance, AI vs Human split, human roles & modalities */}
      <section className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-extrabold text-sm text-[var(--primary-dark)]">
            Походження, участь ШІ та внесок людини
          </h4>
          {(info.version || info.updatedYear) && (
            <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
              {[info.version ? `v${info.version}` : '', info.updatedYear].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">
              Основне авторство / редакція
            </div>
            <div className="font-extrabold text-[var(--text)] mt-0.5">
              {info.courseAuthorDisplay}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">
              Спосіб створення
            </div>
            <div className="font-bold text-[var(--text)] mt-0.5">
              {info.originLabel}
              {info.aiModel ? ` (${info.aiModel})` : ''}
            </div>
          </div>
        </div>

        {info.aiSharePercent !== undefined && info.humanSharePercent !== undefined && (
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
              <span className="text-[var(--text)]">
                Участь людини: {info.humanSharePercent}%
              </span>
              <span className="text-[var(--primary-dark)]">
                Участь ШІ: {info.aiSharePercent}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden bg-[var(--border)] flex">
              <div
                style={{ width: `${info.humanSharePercent}%`, backgroundColor: 'var(--primary)' }}
                aria-label={`Людина ${info.humanSharePercent}%`}
              />
              <div
                style={{ width: `${info.aiSharePercent}%`, backgroundColor: 'var(--accent)' }}
                aria-label={`ШІ ${info.aiSharePercent}%`}
              />
            </div>
          </div>
        )}

        {info.humanRolesLabels.length > 0 && (
          <div className="text-[11px] text-[var(--text)]">
            <span className="font-bold text-[var(--text-muted)]">Ролі людини: </span>
            <span className="font-semibold">{info.humanRolesLabels.join(' · ')}</span>
          </div>
        )}

        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          {info.provenanceNote || info.originDescription}
        </p>

        {info.modalityBreakdown.length > 0 && (
          <div className="pt-1.5 border-t border-[var(--border)] space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">
              Що саме створено людиною чи ШІ за типами матеріалів:
            </div>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[var(--radius-sm)] bg-[var(--surface)]">
              {info.modalityBreakdown.map((item) => {
                const modMeta = CONTENT_MODALITY_LABELS[item.modality];
                const origLabel = item.originKind
                  ? AI_INVOLVEMENT_LABELS[item.originKind].label
                  : undefined;
                return (
                  <div
                    key={item.modality}
                    className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-bold text-[var(--text)]">
                      {modMeta.icon} {modMeta.label}
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums text-right">
                      {[
                        origLabel,
                        item.aiModel ? `(${item.aiModel})` : '',
                        item.aiSharePercent !== undefined
                          ? `ШІ ${item.aiSharePercent}% / Людина ${item.humanSharePercent ?? 100 - item.aiSharePercent}%`
                          : '',
                        item.note,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {(info.sourceTitle || info.sourceUrl) && (
          <div className="pt-1.5 border-t border-[var(--border)] text-[11px] text-[var(--text)] space-y-0.5">
            <span className="font-bold text-[var(--text-muted)]">Першоджерело сценарію: </span>
            {info.sourceTitle && <span className="font-semibold">{info.sourceTitle}</span>}
            {info.sourceUrl && (
              <div className="text-[var(--text-muted)]">
                <span>{info.sourceTitle ? 'Адреса (без переходу, офлайн): ' : 'Адреса: '}</span>
                <span className="font-mono font-bold text-[var(--text)] select-all break-all">
                  {info.sourceUrl}
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Optional license & permissions (shown only when explicitly attached to a scenario) */}
      {info.license.isExplicit && (
        <section className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-extrabold text-sm text-[var(--primary-dark)]">
              Ліцензія та права використання
            </h4>
            <span className="font-extrabold text-xs text-[var(--primary-dark)]">
              {info.license.shortCode}
            </span>
          </div>

          <div className="font-bold text-[var(--text)]">{info.license.title}</div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            {info.license.summary}
          </p>

          <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)]">
            <PermissionRow
              label="Копіювання та поширення"
              allowed={perms.canCopy}
              noteYes="Дозволено"
              noteNo="Обмежено"
            />
            <PermissionRow
              label="Внесення змін та адаптація"
              allowed={perms.canModify}
              noteYes={perms.shareAlike ? 'Так (на тих самих умовах)' : 'Дозволено'}
              noteNo="Лише в оригіналі / з дозволу"
            />
            <PermissionRow
              label="Комерційне використання"
              allowed={perms.canCommercialUse}
              noteYes="Дозволено"
              noteNo="Лише некомерційно"
            />
            <PermissionRow
              label="Обов’язкове зазначення авторства"
              allowed={!perms.requiresAttribution}
              noteYes="Не потрібно (напр., CC0)"
              noteNo="Потрібно вказувати автора"
            />
          </div>

          {info.license.url && (
            <div className="text-[11px] text-[var(--text-muted)]">
              <span className="font-semibold">Адреса запису ліцензії (без переходу): </span>
              <span className="font-mono font-bold text-[var(--text)] select-all break-all">
                {info.license.url}
              </span>
            </div>
          )}
        </section>
      )}

      {/* 3. Contributors & Per-Chapter Co-authorship / Verification */}
      <section className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-extrabold text-sm text-[var(--primary-dark)]">
            Співавторство та статус за темами
          </h4>
          <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
            Учасників: {info.contributors.length} · Тем: {info.chapterRows.length}
          </span>
        </div>

        {info.contributors.length > 0 && (
          <div className="space-y-1.5">
            {info.contributors.map((c) => {
              const kindTag =
                c.kind === 'ai'
                  ? `ШІ${c.aiModel ? ` · ${c.aiModel}` : ''}`
                  : c.kind === 'organization'
                  ? 'Організація'
                  : c.kind === 'hybrid'
                  ? 'Автор + ШІ'
                  : undefined;
              const metaParts = [
                kindTag,
                c.roles.join(', '),
                c.chapterRefs.length > 0
                  ? `теми: ${c.chapterRefs.map((r) => `«${r.chapterTitle}»`).join(', ')}`
                  : c.isCourseWide
                  ? 'весь курс'
                  : '',
              ].filter(Boolean);
              return (
                <div
                  key={c.key}
                  className="py-1.5 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] flex flex-wrap items-baseline justify-between gap-2 min-w-0"
                >
                  <span className="font-extrabold text-[var(--text)]">{c.name}</span>
                  {metaParts.length > 0 && (
                    <span className="text-[11px] text-[var(--text-muted)] flex-prose-safe">
                      {metaParts.join(' · ')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {info.chapterRows.length > 0 && (
          <div className="pt-1 space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">
              Деталізація по темах (авторство, частка ШІ, перевірка та ліцензія):
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border)] border border-[var(--border)] rounded-[var(--radius-sm)] bg-[var(--bg)]">
              {info.chapterRows.map((row) => (
                <div key={row.chapterId} className="px-2.5 py-2 space-y-1 text-[11px] min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="font-bold text-[var(--text)] flex-prose-safe tabular-nums">
                      {row.chapterIndex + 1}. {row.chapterTitle}
                    </div>
                    <div className="text-right space-x-1.5">
                      <span
                        className="font-bold"
                        style={{
                          color: row.verification.meta.isWarning
                            ? 'var(--color-warning-text)'
                            : 'var(--color-success-text)',
                        }}
                      >
                        {row.verification.meta.icon} {row.verification.meta.shortLabel}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="font-semibold text-[var(--text)]">{row.authorDisplay}</span>
                      {row.licenseShortCode && (
                        <span className="font-extrabold text-[var(--primary-dark)]">
                          · {row.licenseShortCode}
                        </span>
                      )}
                    </div>
                  </div>
                  {(row.originLabel ||
                    row.aiSharePercent !== undefined ||
                    row.humanRolesLabels.length > 0 ||
                    row.modalitySummary.length > 0 ||
                    row.verification.reviewedBy ||
                    row.verification.endorsedBy ||
                    row.verification.reviewNote) && (
                    <div className="text-[10px] text-[var(--text-muted)] tabular-nums leading-relaxed">
                      {[
                        row.originLabel
                          ? `${row.originLabel}${row.aiModel ? ` (${row.aiModel})` : ''}`
                          : '',
                        row.aiSharePercent !== undefined
                          ? `ШІ ${row.aiSharePercent}% / Людина ${row.humanSharePercent}%`
                          : '',
                        row.humanRolesLabels.length > 0
                          ? `участь: ${row.humanRolesLabels.join(', ')}`
                          : '',
                        row.verification.reviewedBy ? `перевірено: ${row.verification.reviewedBy}` : '',
                        row.verification.endorsedBy ? `рекомендовано: ${row.verification.endorsedBy}` : '',
                        row.verification.reviewNote || '',
                        ...row.modalitySummary,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {onClose && (
        <div className="flex justify-end pt-1">
          <Button type="button" variant="primary" size="sm" onClick={onClose}>
            Закрити
          </Button>
        </div>
      )}
    </div>
  );
};

export const BookAttributionModal: React.FC<BookAttributionModalProps> = ({
  subject,
  chaptersOverride,
  isOpen,
  onClose,
}) => {
  if (!subject) return null;

  const hasExplicitLicense = Boolean(
    subject.attribution?.licenseId ||
      subject.attribution?.licenseName ||
      subject.attribution?.licenseSummary ||
      subject.attribution?.licenseUrl ||
      subject.attribution?.permissions
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${subject.iconName || '📘'} ${subject.name} — ${
        hasExplicitLicense ? 'Авторство та ліцензія' : 'Авторство та відомості'
      }`}
      maxWidthClass="max-w-2xl"
    >
      <BookAttributionContent
        subject={subject}
        chaptersOverride={chaptersOverride}
        onClose={onClose}
      />
    </Modal>
  );
};
