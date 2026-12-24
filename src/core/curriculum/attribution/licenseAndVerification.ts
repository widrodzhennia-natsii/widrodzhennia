import {
  AiInvolvementKind,
  ContentAttribution,
  LICENSE_PRESETS_CATALOG,
  LicensePermissions,
  LicensePresetId,
  VERIFICATION_STATUS_CATALOG,
  VerificationStatusId,
} from '../../contracts/attribution.contract';
import type { Chapter, SubjectConfig } from '../../../curriculum/types';
import {
  normalizeReviewStatus,
  resolveLicensePresetId,
} from './normalizePrimitives';
import type {
  ResolvedLicenseDetails,
  ResolvedVerificationDetails,
} from './types';

export function getSafeExternalHttpUrl(rawUrl?: string): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return undefined;
}

export function resolveLicenseDetails(
  attr?: ContentAttribution,
  isCustomSubject?: boolean
): ResolvedLicenseDetails {
  const matched = resolveLicensePresetId(attr?.licenseId || attr?.licenseName);
  const presetId: LicensePresetId =
    matched ||
    (attr?.licenseName || attr?.licenseSummary || attr?.permissions
      ? 'custom'
      : isCustomSubject
      ? 'custom'
      : 'educational_free');

  const preset = LICENSE_PRESETS_CATALOG[presetId];
  const explicitPerms = attr?.permissions || {};
  const mergedPermissions: Required<LicensePermissions> = {
    canCopy: explicitPerms.canCopy ?? preset.permissions.canCopy,
    canModify: explicitPerms.canModify ?? preset.permissions.canModify,
    canCommercialUse: explicitPerms.canCommercialUse ?? preset.permissions.canCommercialUse,
    requiresAttribution:
      explicitPerms.requiresAttribution ?? preset.permissions.requiresAttribution,
    shareAlike: explicitPerms.shareAlike ?? preset.permissions.shareAlike,
  };

  const title = attr?.licenseName || preset.title;
  const shortCode = attr?.licenseName || preset.shortCode;
  const summary =
    attr?.licenseSummary ||
    (matched
      ? preset.summary
      : isCustomSubject
      ? 'Ліцензія стороннього або авторського курсу не вказана окремо — уточнюйте умови в автора чи джерела.'
      : preset.summary);

  return {
    presetId,
    shortCode,
    title,
    summary,
    url: getSafeExternalHttpUrl(attr?.licenseUrl),
    permissions: mergedPermissions,
    isExplicit: Boolean(
      attr?.licenseId ||
        attr?.licenseName ||
        attr?.licenseSummary ||
        attr?.licenseUrl ||
        attr?.permissions
    ),
  };
}

export function resolveVerificationDetails(
  attr?: ContentAttribution,
  opts?: {
    isCustom?: boolean;
    originKind?: AiInvolvementKind;
    fallback?: ResolvedVerificationDetails;
  }
): ResolvedVerificationDetails {
  const explicitStatus = attr?.reviewStatus
    ? normalizeReviewStatus(attr.reviewStatus)
    : undefined;
  const effectiveOrigin = attr?.originKind || opts?.originKind;

  let status: VerificationStatusId;
  if (explicitStatus) {
    status = explicitStatus;
  } else if (attr?.endorsedBy) {
    status = 'institution_endorsed';
  } else if (attr?.reviewedBy) {
    status = 'expert_approved';
  } else if (effectiveOrigin === 'ai_generated') {
    status = 'unverified';
  } else if (
    effectiveOrigin === 'ai_generated_reviewed' ||
    effectiveOrigin === 'ai_assisted' ||
    effectiveOrigin === 'third_party'
  ) {
    status = opts?.fallback?.status || 'testing';
  } else if (opts?.fallback) {
    status = opts.fallback.status;
  } else if (opts?.isCustom) {
    status = 'testing';
  } else {
    status = 'testing';
  }

  return {
    status,
    meta: VERIFICATION_STATUS_CATALOG[status],
    reviewedBy: attr?.reviewedBy || opts?.fallback?.reviewedBy,
    endorsedBy: attr?.endorsedBy || opts?.fallback?.endorsedBy,
    reviewNote: attr?.reviewNote || opts?.fallback?.reviewNote,
    isExplicit: Boolean(explicitStatus || attr?.reviewedBy || attr?.endorsedBy),
  };
}

export function resolveChapterVerificationMarker(
  chapter: Chapter,
  subject?: SubjectConfig
): ResolvedVerificationDetails {
  const courseOrigin =
    subject?.attribution?.originKind || (subject?.isCustom ? 'third_party' : 'ai_assisted');
  const courseVerif = subject
    ? resolveVerificationDetails(subject.attribution, {
        isCustom: subject.isCustom,
        originKind: courseOrigin,
      })
    : undefined;

  return resolveVerificationDetails(chapter.attribution, {
    isCustom: subject?.isCustom,
    originKind: chapter.attribution?.originKind || courseOrigin,
    fallback: courseVerif,
  });
}
