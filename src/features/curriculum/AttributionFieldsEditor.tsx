import React from 'react';
import {
  AI_INVOLVEMENT_LABELS,
  AI_INVOLVEMENT_ORDER,
  AiInvolvementKind,
  CONTENT_MODALITY_LABELS,
  CONTENT_MODALITY_ORDER,
  ContentAttribution,
  ContentModalityKey,
  HUMAN_INVOLVEMENT_ROLES_META,
  HUMAN_INVOLVEMENT_ROLE_ORDER,
  HumanInvolvementRole,
  LICENSE_PRESETS_CATALOG,
  LICENSE_PRESET_ORDER,
  ModalityAttributionItem,
  VERIFICATION_STATUS_CATALOG,
  VERIFICATION_STATUS_ORDER,
  VerificationStatusId,
} from '../../core/contracts/attribution.contract';
import { resolveLicensePresetId } from '../../core/curriculum/attributionHelper';

interface AttributionFieldsEditorProps {
  value?: ContentAttribution;
  onChange: (next: ContentAttribution | undefined) => void;
  scope: 'course' | 'chapter';
  summaryTitle?: string;
}

export const AttributionFieldsEditor: React.FC<AttributionFieldsEditorProps> = ({
  value,
  onChange,
  scope,
  summaryTitle,
}) => {
  const current = value || {};
  const resolvedPresetId = resolveLicensePresetId(current.licenseId || current.licenseName) || '';
  const creatorsText = (current.creators || []).map((c) => c.name).join(', ');
  const activeRoles = current.humanRoles || [];
  const activeModalities = current.modalityBreakdown || [];

  const patch = (partial: Partial<ContentAttribution>) => {
    const merged: ContentAttribution = { ...current, ...partial };
    const hasAny = Boolean(
      merged.authorLabel?.trim() ||
        (merged.creators && merged.creators.length > 0) ||
        merged.originKind ||
        merged.aiModel?.trim() ||
        (merged.humanRoles && merged.humanRoles.length > 0) ||
        merged.aiSharePercent !== undefined ||
        merged.humanSharePercent !== undefined ||
        (merged.modalityBreakdown && merged.modalityBreakdown.length > 0) ||
        merged.reviewStatus ||
        merged.reviewedBy?.trim() ||
        merged.endorsedBy?.trim() ||
        merged.reviewNote?.trim() ||
        merged.provenanceNote?.trim() ||
        merged.licenseId ||
        merged.licenseName?.trim() ||
        merged.licenseUrl?.trim() ||
        merged.licenseSummary?.trim() ||
        merged.sourceTitle?.trim() ||
        merged.sourceUrl?.trim()
    );
    onChange(hasAny ? merged : undefined);
  };

  const toggleRole = (role: HumanInvolvementRole) => {
    const next = activeRoles.includes(role)
      ? activeRoles.filter((r) => r !== role)
      : [...activeRoles, role];
    patch({ humanRoles: next.length > 0 ? next : undefined });
  };

  const updateModality = (
    modality: ContentModalityKey,
    partial: Partial<ModalityAttributionItem>
  ) => {
    const existing = activeModalities.find((m) => m.modality === modality);
    const updated: ModalityAttributionItem = {
      modality,
      ...existing,
      ...partial,
    };
    const isEmpty =
      !updated.originKind &&
      !updated.aiModel?.trim() &&
      updated.aiSharePercent === undefined &&
      !updated.note?.trim();

    const filtered = activeModalities.filter((m) => m.modality !== modality);
    const nextList = isEmpty ? filtered : [...filtered, updated];
    patch({ modalityBreakdown: nextList.length > 0 ? nextList : undefined });
  };

  const badgeParts: string[] = [];
  if (current.reviewStatus) {
    const meta = VERIFICATION_STATUS_CATALOG[current.reviewStatus];
    badgeParts.push(`${meta.icon} ${meta.shortLabel}`);
  }
  if (resolvedPresetId) badgeParts.push(LICENSE_PRESETS_CATALOG[resolvedPresetId].shortCode);
  else if (current.licenseName) badgeParts.push(current.licenseName);
  if (current.originKind) badgeParts.push(AI_INVOLVEMENT_LABELS[current.originKind].shortLabel);
  if (current.aiSharePercent !== undefined) badgeParts.push(`ШІ ${current.aiSharePercent}%`);
  if (scope === 'chapter' && current.authorLabel) badgeParts.push(current.authorLabel);

  return (
    <details className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs min-w-0 max-w-full">
      <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
        {summaryTitle ||
          (scope === 'chapter'
            ? '✍️ Авторство, участь ШІ, перевірка та ліцензія цієї теми (необов’язково)'
            : '📜 Авторство, частка ШІ, статус перевірки й ліцензія (необов’язково)')}
        {badgeParts.length > 0 ? ` · ${badgeParts.join(' · ')}` : ''}
      </summary>

      <div className="mt-2.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {scope === 'chapter' && (
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Автор теми (якщо інший)
              </label>
              <input
                type="text"
                value={current.authorLabel || ''}
                onChange={(e) => patch({ authorLabel: e.target.value || undefined })}
                placeholder="Напр.: Олена Ковальчук"
                className="input-field py-1.5 text-xs w-full"
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Походження / участь ШІ
            </label>
            <select
              value={current.originKind || ''}
              onChange={(e) =>
                patch({
                  originKind: e.target.value ? (e.target.value as AiInvolvementKind) : undefined,
                })
              }
              className="input-field py-1.5 text-xs w-full"
            >
              <option value="">За замовчуванням</option>
              {AI_INVOLVEMENT_ORDER.map((kind) => (
                <option key={kind} value={kind}>
                  {AI_INVOLVEMENT_LABELS[kind].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Статус перевірки та затвердження
            </label>
            <select
              value={current.reviewStatus || ''}
              onChange={(e) =>
                patch({
                  reviewStatus: e.target.value
                    ? (e.target.value as VerificationStatusId)
                    : undefined,
                })
              }
              className="input-field py-1.5 text-xs w-full"
            >
              <option value="">Автоматично (тест / за типом)</option>
              {VERIFICATION_STATUS_ORDER.map((stId) => {
                const meta = VERIFICATION_STATUS_CATALOG[stId];
                return (
                  <option key={stId} value={stId}>
                    {meta.icon} {meta.shortLabel}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Ліцензія та права
            </label>
            <select
              value={resolvedPresetId}
              onChange={(e) => {
                const nextId = e.target.value;
                patch({
                  licenseId: nextId || undefined,
                  licenseName: nextId === 'custom' ? current.licenseName : undefined,
                });
              }}
              className="input-field py-1.5 text-xs w-full"
            >
              <option value="">За замовчуванням</option>
              {LICENSE_PRESET_ORDER.map((licId) => (
                <option key={licId} value={licId}>
                  {LICENSE_PRESETS_CATALOG[licId].title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Модель ШІ (якщо залучалась)
            </label>
            <input
              type="text"
              value={current.aiModel || ''}
              onChange={(e) => patch({ aiModel: e.target.value || undefined })}
              placeholder="Напр.: Gemini, Claude..."
              className="input-field py-1.5 text-xs w-full"
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Співвідношення: % ШІ {current.aiSharePercent !== undefined ? `(Людина ${100 - current.aiSharePercent}%)` : ''}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step={5}
              value={current.aiSharePercent ?? ''}
              onChange={(e) => {
                const val = e.target.value.trim();
                if (!val) {
                  patch({ aiSharePercent: undefined, humanSharePercent: undefined });
                  return;
                }
                const pct = Math.max(0, Math.min(100, Math.round(Number(val))));
                patch({ aiSharePercent: pct, humanSharePercent: 100 - pct });
              }}
              placeholder="Напр.: 70 (означає 70% ШІ / 30% людина)"
              className="input-field py-1.5 text-xs w-full tabular-nums"
            />
          </div>
        </div>

        {/* Human roles checkboxes */}
        <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-1.5">
          <div className="font-bold text-[11px] text-[var(--text-muted)]">
            Участь людини (ролі та етапи підготовки):
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            {HUMAN_INVOLVEMENT_ROLE_ORDER.map((roleId) => (
              <label
                key={roleId}
                className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[11px]"
              >
                <input
                  type="checkbox"
                  checked={activeRoles.includes(roleId)}
                  onChange={() => toggleRole(roleId)}
                />
                <span>{HUMAN_INVOLVEMENT_ROLES_META[roleId].label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Reviewers & endorsements */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Ким перевірено / затверджено
            </label>
            <input
              type="text"
              value={current.reviewedBy || ''}
              onChange={(e) => patch({ reviewedBy: e.target.value || undefined })}
              placeholder="Напр.: О. Іваненко, вчитель"
              className="input-field py-1.5 text-xs w-full"
            />
          </div>
          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Рекомендовано установою / педрадою
            </label>
            <input
              type="text"
              value={current.endorsedBy || ''}
              onChange={(e) => patch({ endorsedBy: e.target.value || undefined })}
              placeholder="Напр.: Методична рада ліцею"
              className="input-field py-1.5 text-xs w-full"
            />
          </div>
          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Примітка перевірки або застереження
            </label>
            <input
              type="text"
              value={current.reviewNote || ''}
              onChange={(e) => patch({ reviewNote: e.target.value || undefined })}
              placeholder="Напр.: Проходить тестування у 5-А..."
              className="input-field py-1.5 text-xs w-full"
            />
          </div>
        </div>

        {/* Modality breakdown (Text vs Minigames vs Tasks vs Media vs Audio) */}
        <details className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
          <summary className="cursor-pointer font-bold text-[11px] text-[var(--primary-dark)] select-none">
            🧩 Роздільно за типом контенту (тексти, мініігри, задачі, медіа, аудіо)
            {activeModalities.length > 0 ? ` · задано: ${activeModalities.length}` : ''}
          </summary>
          <div className="mt-2 space-y-1.5">
            {CONTENT_MODALITY_ORDER.map((modKey) => {
              const modMeta = CONTENT_MODALITY_LABELS[modKey];
              const entry = activeModalities.find((m) => m.modality === modKey);
              return (
                <div
                  key={modKey}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 items-center py-1 border-b border-[var(--border)] last:border-b-0"
                >
                  <span className="font-bold text-[11px] text-[var(--text)]">
                    {modMeta.icon} {modMeta.label}
                  </span>
                  <select
                    value={entry?.originKind || ''}
                    onChange={(e) =>
                      updateModality(modKey, {
                        originKind: e.target.value
                          ? (e.target.value as AiInvolvementKind)
                          : undefined,
                      })
                    }
                    className="input-field py-1 text-[11px] w-full"
                  >
                    <option value="">Як у цілому курсі/темі</option>
                    {AI_INVOLVEMENT_ORDER.map((k) => (
                      <option key={k} value={k}>
                        {AI_INVOLVEMENT_LABELS[k].shortLabel}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    value={entry?.aiSharePercent ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      if (!val) {
                        updateModality(modKey, {
                          aiSharePercent: undefined,
                          humanSharePercent: undefined,
                        });
                        return;
                      }
                      const pct = Math.max(0, Math.min(100, Math.round(Number(val))));
                      updateModality(modKey, {
                        aiSharePercent: pct,
                        humanSharePercent: 100 - pct,
                      });
                    }}
                    placeholder="% ШІ (напр. 80)"
                    className="input-field py-1 text-[11px] w-full tabular-nums"
                  />
                </div>
              );
            })}
          </div>
        </details>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Співавтори / учасники (через кому)
            </label>
            <input
              type="text"
              value={creatorsText}
              onChange={(e) => {
                const names = e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                patch({
                  creators:
                    names.length > 0
                      ? names.map((name) => ({ name, kind: 'human' as const }))
                      : undefined,
                });
              }}
              placeholder="Напр.: І. Петренко, М. Сидоренко"
              className="input-field py-1.5 text-xs w-full"
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Першоджерело або посилання (якщо сторонній сценарій)
            </label>
            <input
              type="text"
              value={current.sourceUrl || current.sourceTitle || ''}
              onChange={(e) => {
                const val = e.target.value.trim();
                if (/^https?:\/\//i.test(val)) {
                  patch({ sourceUrl: val, sourceTitle: current.sourceTitle });
                } else {
                  patch({ sourceTitle: val || undefined, sourceUrl: undefined });
                }
              }}
              placeholder="URL (https://...) або назва джерела"
              className="input-field py-1.5 text-xs w-full"
            />
          </div>
        </div>

        {resolvedPresetId === 'custom' && (
          <div>
            <label className="block font-bold text-[var(--text-muted)] mb-1">
              Назва особливої ліцензії
            </label>
            <input
              type="text"
              value={current.licenseName || ''}
              onChange={(e) => patch({ licenseName: e.target.value || undefined })}
              placeholder="Напр.: MIT, Open Educational License, дозвіл школи..."
              className="input-field py-1.5 text-xs w-full"
            />
          </div>
        )}

        <div>
          <label className="block font-bold text-[var(--text-muted)] mb-1">
            Пояснення умов або примітка до ліцензії / авторства
          </label>
          <input
            type="text"
            value={current.licenseSummary || ''}
            onChange={(e) => patch({ licenseSummary: e.target.value || undefined })}
            placeholder="Напр.: Можна вільно адаптувати для уроків із посиланням на автора..."
            className="input-field py-1.5 text-xs w-full"
          />
        </div>
      </div>
    </details>
  );
};
