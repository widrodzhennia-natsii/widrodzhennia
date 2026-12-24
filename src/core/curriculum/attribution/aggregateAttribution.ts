import {
  AI_INVOLVEMENT_LABELS,
  AiInvolvementKind,
  CONTENT_MODALITY_LABELS,
  CONTENT_MODALITY_ORDER,
  ContentAttribution,
  ContributorEntry,
  HUMAN_INVOLVEMENT_ROLES_META,
  ModalityAttributionItem,
} from '../../contracts/attribution.contract';
import type { Chapter, SubjectConfig } from '../../../curriculum/types';
import {
  getSafeExternalHttpUrl,
  resolveLicenseDetails,
  resolveVerificationDetails,
} from './licenseAndVerification';
import { resolveShareSplit } from './normalizePrimitives';
import type {
  AggregatedContributor,
  AggregatedSubjectAttribution,
  ChapterAttributionRow,
} from './types';

function getContributorDisplayFromAttr(attr?: ContentAttribution, fallback?: string): string {
  if (attr?.authorLabel) return attr.authorLabel;
  if (attr?.creators && attr.creators.length > 0) {
    return attr.creators.map((c) => c.name).join(', ');
  }
  return fallback || '';
}

function formatModalityLine(item: ModalityAttributionItem): string {
  const modMeta = CONTENT_MODALITY_LABELS[item.modality];
  const originLabel = item.originKind
    ? AI_INVOLVEMENT_LABELS[item.originKind].shortLabel
    : undefined;
  const parts = [
    `${modMeta.icon} ${modMeta.shortLabel}:`,
    originLabel || '',
    item.aiModel ? `(${item.aiModel})` : '',
    item.aiSharePercent !== undefined
      ? `ШІ ${item.aiSharePercent}% / Людина ${item.humanSharePercent ?? 100 - item.aiSharePercent}%`
      : '',
  ].filter(Boolean);
  return parts.join(' ');
}

export function aggregateSubjectAttribution(
  subject: SubjectConfig,
  chaptersOverride?: Chapter[]
): AggregatedSubjectAttribution {
  const subjAttr = subject.attribution;
  const chapters = chaptersOverride || subject.chapters || [];

  const fallbackAuthor = subject.isCustom
    ? 'Авторський імпортований курс'
    : 'Базова програма платформи';
  const courseAuthorDisplay =
    getContributorDisplayFromAttr(subjAttr, subject.authorLabel) || fallbackAuthor;

  const originKind: AiInvolvementKind =
    subjAttr?.originKind || (subject.isCustom ? 'third_party' : 'ai_assisted');
  const originMeta = AI_INVOLVEMENT_LABELS[originKind];

  const humanRoles = subjAttr?.humanRoles || [];
  const humanRolesLabels = humanRoles.map((r) => HUMAN_INVOLVEMENT_ROLES_META[r].label);
  const shareSplit = resolveShareSplit(subjAttr?.aiSharePercent, subjAttr?.humanSharePercent);
  const modalityBreakdown = [...(subjAttr?.modalityBreakdown || [])].sort(
    (a, b) =>
      CONTENT_MODALITY_ORDER.indexOf(a.modality) - CONTENT_MODALITY_ORDER.indexOf(b.modality)
  );
  const verification = resolveVerificationDetails(subjAttr, {
    isCustom: subject.isCustom,
    originKind,
  });

  const license = resolveLicenseDetails(subjAttr, subject.isCustom);

  const contributorMap = new Map<string, AggregatedContributor>();
  const registerContributor = (
    entry: ContributorEntry,
    opts: { chapterRef?: { chapterId: string; chapterTitle: string }; isCourseWide?: boolean }
  ) => {
    const cleanName = entry.name.trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    const existing = contributorMap.get(key);
    if (!existing) {
      contributorMap.set(key, {
        key,
        name: cleanName,
        roles: entry.role ? [entry.role] : [],
        kind: entry.kind || 'human',
        aiModel: entry.aiModel,
        chapterRefs: opts.chapterRef ? [opts.chapterRef] : [],
        isCourseWide: Boolean(opts.isCourseWide),
      });
      return;
    }
    if (entry.role && !existing.roles.includes(entry.role)) {
      existing.roles.push(entry.role);
    }
    if (entry.aiModel && !existing.aiModel) {
      existing.aiModel = entry.aiModel;
    }
    if (opts.isCourseWide) existing.isCourseWide = true;
    if (
      opts.chapterRef &&
      !existing.chapterRefs.some((r) => r.chapterId === opts.chapterRef!.chapterId)
    ) {
      existing.chapterRefs.push(opts.chapterRef);
    }
  };

  if (subjAttr?.creators && subjAttr.creators.length > 0) {
    subjAttr.creators.forEach((c) => registerContributor(c, { isCourseWide: true }));
  } else if (courseAuthorDisplay) {
    registerContributor(
      {
        name: courseAuthorDisplay,
        role: humanRolesLabels[0] || 'Основне авторство / редакція курсу',
        kind: subjAttr?.originKind === 'ai_generated' ? 'ai' : 'human',
        aiModel: subjAttr?.aiModel,
      },
      { isCourseWide: true }
    );
  }

  let hasChapterOverrides = false;
  let hasMixedLicenses = false;
  let unverifiedChapterCount = 0;

  const chapterRows: ChapterAttributionRow[] = chapters.map((ch, idx) => {
    const chAttr = ch.attribution;
    const chAuthorRaw = getContributorDisplayFromAttr(chAttr, ch.authorLabel);
    const hasOwnCreators = Boolean(chAttr?.creators && chAttr.creators.length > 0);
    const hasOwnAuthor = Boolean(chAuthorRaw && chAuthorRaw !== courseAuthorDisplay);
    const hasOwnOrigin = Boolean(
      chAttr?.originKind ||
        chAttr?.aiModel ||
        chAttr?.aiSharePercent !== undefined ||
        chAttr?.humanSharePercent !== undefined ||
        (chAttr?.humanRoles && chAttr.humanRoles.length > 0) ||
        (chAttr?.modalityBreakdown && chAttr.modalityBreakdown.length > 0)
    );
    const hasOwnVerification = Boolean(
      chAttr?.reviewStatus || chAttr?.reviewedBy || chAttr?.endorsedBy
    );
    const hasOwnLic = Boolean(
      chAttr?.licenseId ||
        chAttr?.licenseName ||
        chAttr?.licenseSummary ||
        chAttr?.licenseUrl ||
        chAttr?.permissions
    );

    if (hasOwnCreators) {
      chAttr!.creators!.forEach((c) =>
        registerContributor(c, {
          chapterRef: { chapterId: ch.id, chapterTitle: ch.title },
        })
      );
    } else if (chAuthorRaw) {
      registerContributor(
        {
          name: chAuthorRaw,
          role: 'Співавтор глави',
          kind: chAttr?.originKind === 'ai_generated' ? 'ai' : 'human',
          aiModel: chAttr?.aiModel,
        },
        { chapterRef: { chapterId: ch.id, chapterTitle: ch.title } }
      );
    }

    const chVerification = resolveVerificationDetails(chAttr, {
      isCustom: subject.isCustom,
      originKind: chAttr?.originKind || originKind,
      fallback: verification,
    });
    if (chVerification.meta.isWarning) {
      unverifiedChapterCount++;
    }

    const resolvedChLic = hasOwnLic ? resolveLicenseDetails(chAttr, subject.isCustom) : undefined;
    const hasDifferentLicense = Boolean(
      resolvedChLic &&
        (resolvedChLic.presetId !== license.presetId ||
          resolvedChLic.shortCode !== license.shortCode)
    );

    const hasOwnAttribution = Boolean(
      hasOwnCreators ||
        hasOwnAuthor ||
        hasOwnOrigin ||
        hasOwnVerification ||
        hasOwnLic ||
        chAttr?.sourceTitle ||
        chAttr?.sourceUrl
    );
    if (hasOwnAttribution) hasChapterOverrides = true;
    if (hasDifferentLicense) hasMixedLicenses = true;

    const chOriginLabel = chAttr?.originKind
      ? AI_INVOLVEMENT_LABELS[chAttr.originKind].label
      : undefined;
    const chSplit = resolveShareSplit(chAttr?.aiSharePercent, chAttr?.humanSharePercent);
    const chHumanRolesLabels = (chAttr?.humanRoles || []).map(
      (r) => HUMAN_INVOLVEMENT_ROLES_META[r].shortLabel
    );
    const modalitySummary = (chAttr?.modalityBreakdown || []).map(formatModalityLine);

    return {
      chapterId: ch.id,
      chapterTitle: ch.title,
      chapterIndex: idx,
      authorDisplay: chAuthorRaw || courseAuthorDisplay,
      originLabel: chOriginLabel,
      aiModel: chAttr?.aiModel,
      ...chSplit,
      humanRolesLabels: chHumanRolesLabels,
      modalitySummary,
      verification: chVerification,
      licenseShortCode: resolvedChLic?.shortCode,
      licenseUrl: getSafeExternalHttpUrl(resolvedChLic?.url),
      licenseSummary: chAttr?.licenseSummary,
      sourceTitle: chAttr?.sourceTitle,
      sourceUrl: getSafeExternalHttpUrl(chAttr?.sourceUrl),
      hasOwnAttribution,
      hasDifferentLicense,
    };
  });

  const contributors = Array.from(contributorMap.values());
  const parts: string[] = [];
  if (shareSplit.aiSharePercent !== undefined) {
    parts.push(`ШІ ${shareSplit.aiSharePercent}% / Людина ${shareSplit.humanSharePercent}%`);
  } else if (
    subjAttr?.originKind === 'ai_generated' ||
    subjAttr?.originKind === 'ai_assisted' ||
    subjAttr?.originKind === 'ai_generated_reviewed'
  ) {
    parts.push(subjAttr.aiModel ? `ШІ: ${subjAttr.aiModel}` : 'за участі ШІ');
  }
  if (license.isExplicit) parts.push(license.shortCode);
  if (contributors.length > 1 || hasChapterOverrides) {
    parts.push(`співавторів: ${contributors.length}`);
  }

  return {
    courseAuthorDisplay,
    originKind,
    originLabel: originMeta.label,
    originDescription: originMeta.description,
    aiModel: subjAttr?.aiModel,
    humanRoles,
    humanRolesLabels,
    ...shareSplit,
    modalityBreakdown,
    verification,
    provenanceNote: subjAttr?.provenanceNote,
    sourceTitle: subjAttr?.sourceTitle,
    sourceUrl: getSafeExternalHttpUrl(subjAttr?.sourceUrl),
    version: subjAttr?.version,
    updatedYear: subjAttr?.updatedYear,
    license,
    contributors,
    chapterRows,
    hasChapterOverrides,
    hasMixedLicenses,
    unverifiedChapterCount,
    compactBannerBadge: parts.join(' · '),
  };
}
