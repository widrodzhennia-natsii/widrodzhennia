import {
  ContentAttribution,
  LicensePermissions,
} from '../../contracts/attribution.contract';
import {
  normalizeCreatorsList,
  normalizeHumanRolesList,
  normalizeModalityBreakdown,
  normalizeOriginKind,
  normalizeReviewStatus,
  resolveLicensePresetId,
  resolveShareSplit,
} from './normalizePrimitives';

export function normalizeAttribution(raw: any): ContentAttribution | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const nested =
    raw.attribution && typeof raw.attribution === 'object' ? raw.attribution : undefined;
  const src = nested ? { ...raw, ...nested } : raw;

  const rawCreators =
    src.creators ?? src.contributors ?? src.coAuthors ?? src.authors ?? undefined;
  const creators = normalizeCreatorsList(rawCreators);

  const authorLabelRaw =
    src.authorLabel ??
    (typeof src.author === 'string' ? src.author : undefined) ??
    undefined;
  const authorLabel = authorLabelRaw ? String(authorLabelRaw).trim() : undefined;

  let originKind = normalizeOriginKind(src.originKind ?? src.provenance ?? src.createdByKind);
  const aiModel = src.aiModel ? String(src.aiModel).trim() : undefined;
  if (!originKind) {
    if (src.aiGenerated === true) originKind = 'ai_generated';
    else if (src.aiAssisted === true || aiModel) originKind = 'ai_assisted';
  }

  const humanRoles = normalizeHumanRolesList(
    src.humanRoles ?? src.humanInvolvement ?? src.humanContributions
  );
  const shareSplit = resolveShareSplit(
    src.aiSharePercent ?? src.aiPercent,
    src.humanSharePercent ?? src.humanPercent
  );
  const modalityBreakdown = normalizeModalityBreakdown(
    src.modalityBreakdown ?? src.modalities ?? src.componentsOrigin
  );

  const reviewStatus = normalizeReviewStatus(
    src.reviewStatus ?? src.verificationStatus ?? src.status
  );
  const reviewedBy = src.reviewedBy ? String(src.reviewedBy).trim() : undefined;
  const endorsedBy = src.endorsedBy ? String(src.endorsedBy).trim() : undefined;
  const reviewNote = src.reviewNote ? String(src.reviewNote).trim() : undefined;

  const rawLicenseField = src.licenseId ?? src.license;
  let licenseId: string | undefined;
  let licenseName = src.licenseName ? String(src.licenseName).trim() : undefined;
  let licenseUrl = src.licenseUrl ? String(src.licenseUrl).trim() : undefined;
  let licenseSummary = src.licenseSummary ? String(src.licenseSummary).trim() : undefined;
  let permissions: LicensePermissions | undefined =
    src.permissions && typeof src.permissions === 'object'
      ? {
          canCopy:
            typeof src.permissions.canCopy === 'boolean'
              ? src.permissions.canCopy
              : undefined,
          canModify:
            typeof src.permissions.canModify === 'boolean'
              ? src.permissions.canModify
              : undefined,
          canCommercialUse:
            typeof src.permissions.canCommercialUse === 'boolean'
              ? src.permissions.canCommercialUse
              : undefined,
          requiresAttribution:
            typeof src.permissions.requiresAttribution === 'boolean'
              ? src.permissions.requiresAttribution
              : undefined,
          shareAlike:
            typeof src.permissions.shareAlike === 'boolean'
              ? src.permissions.shareAlike
              : undefined,
        }
      : undefined;

  if (typeof rawLicenseField === 'string' && rawLicenseField.trim()) {
    const trimmed = rawLicenseField.trim();
    const matched = resolveLicensePresetId(trimmed);
    if (matched) {
      licenseId = matched;
    } else {
      licenseId = 'custom';
      if (!licenseName) licenseName = trimmed;
    }
  } else if (rawLicenseField && typeof rawLicenseField === 'object') {
    const licObj = rawLicenseField;
    const rawCode = licObj.id || licObj.code || licObj.type || licObj.name;
    const matched = resolveLicensePresetId(rawCode ? String(rawCode) : undefined);
    licenseId = matched || (rawCode ? 'custom' : undefined);
    if (!licenseName && licObj.name) licenseName = String(licObj.name).trim();
    if (!licenseUrl && licObj.url) licenseUrl = String(licObj.url).trim();
    if (!licenseSummary && licObj.summary) licenseSummary = String(licObj.summary).trim();
    if (!permissions && licObj.permissions && typeof licObj.permissions === 'object') {
      permissions = {
        canCopy:
          typeof licObj.permissions.canCopy === 'boolean' ? licObj.permissions.canCopy : undefined,
        canModify:
          typeof licObj.permissions.canModify === 'boolean' ? licObj.permissions.canModify : undefined,
        canCommercialUse:
          typeof licObj.permissions.canCommercialUse === 'boolean'
            ? licObj.permissions.canCommercialUse
            : undefined,
        requiresAttribution:
          typeof licObj.permissions.requiresAttribution === 'boolean'
            ? licObj.permissions.requiresAttribution
            : undefined,
        shareAlike:
          typeof licObj.permissions.shareAlike === 'boolean'
            ? licObj.permissions.shareAlike
            : undefined,
      };
    }
  }

  const provenanceNote = src.provenanceNote ? String(src.provenanceNote).trim() : undefined;
  const sourceTitle = src.sourceTitle
    ? String(src.sourceTitle).trim()
    : typeof src.source === 'string'
    ? src.source.trim()
    : undefined;
  const sourceUrl = src.sourceUrl ? String(src.sourceUrl).trim() : undefined;
  const version = src.version ? String(src.version).trim() : undefined;
  const updatedYear = src.updatedYear ? String(src.updatedYear).trim() : undefined;

  if (
    !authorLabel &&
    !creators &&
    !originKind &&
    !aiModel &&
    !humanRoles &&
    shareSplit.aiSharePercent === undefined &&
    !modalityBreakdown &&
    !reviewStatus &&
    !reviewedBy &&
    !endorsedBy &&
    !reviewNote &&
    !provenanceNote &&
    !licenseId &&
    !licenseName &&
    !licenseUrl &&
    !licenseSummary &&
    !permissions &&
    !sourceTitle &&
    !sourceUrl &&
    !version &&
    !updatedYear
  ) {
    return undefined;
  }

  return {
    authorLabel,
    creators,
    originKind,
    aiModel,
    humanRoles,
    ...shareSplit,
    modalityBreakdown,
    reviewStatus,
    reviewedBy,
    endorsedBy,
    reviewNote,
    provenanceNote,
    licenseId,
    licenseName,
    licenseUrl,
    licenseSummary,
    permissions,
    sourceTitle,
    sourceUrl,
    version,
    updatedYear,
  };
}

export function mergeContentAttributions(
  base?: ContentAttribution,
  override?: ContentAttribution
): ContentAttribution | undefined {
  if (!base && !override) return undefined;
  if (!base) return override;
  if (!override) return base;

  const stripUndefined = (obj: ContentAttribution): Partial<ContentAttribution> => {
    const out: Record<string, any> = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (v !== undefined) out[k] = v;
    });
    return out as Partial<ContentAttribution>;
  };

  const mergedPermissions =
    base.permissions || override.permissions
      ? {
          ...(base.permissions || {}),
          ...(override.permissions || {}),
        }
      : undefined;

  return {
    ...stripUndefined(base),
    ...stripUndefined(override),
    ...(mergedPermissions ? { permissions: mergedPermissions } : {}),
  };
}
