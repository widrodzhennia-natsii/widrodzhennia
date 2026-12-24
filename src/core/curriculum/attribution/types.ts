import {
  AiInvolvementKind,
  HumanInvolvementRole,
  LicensePermissions,
  LicensePresetId,
  ModalityAttributionItem,
  VerificationStatusId,
  VerificationStatusMeta,
} from '../../contracts/attribution.contract';

export interface ResolvedLicenseDetails {
  presetId: LicensePresetId;
  shortCode: string;
  title: string;
  summary: string;
  url?: string;
  permissions: Required<LicensePermissions>;
  isExplicit: boolean;
}

export interface ResolvedVerificationDetails {
  status: VerificationStatusId;
  meta: VerificationStatusMeta;
  reviewedBy?: string;
  endorsedBy?: string;
  reviewNote?: string;
  isExplicit: boolean;
}

export interface AggregatedContributor {
  key: string;
  name: string;
  roles: string[];
  kind: 'human' | 'ai' | 'organization' | 'hybrid';
  aiModel?: string;
  chapterRefs: Array<{ chapterId: string; chapterTitle: string }>;
  isCourseWide: boolean;
}

export interface ChapterAttributionRow {
  chapterId: string;
  chapterTitle: string;
  chapterIndex: number;
  authorDisplay: string;
  originLabel?: string;
  aiModel?: string;
  aiSharePercent?: number;
  humanSharePercent?: number;
  humanRolesLabels: string[];
  modalitySummary: string[];
  verification: ResolvedVerificationDetails;
  licenseShortCode?: string;
  licenseUrl?: string;
  licenseSummary?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  hasOwnAttribution: boolean;
  hasDifferentLicense: boolean;
}

export interface AggregatedSubjectAttribution {
  courseAuthorDisplay: string;
  originKind: AiInvolvementKind;
  originLabel: string;
  originDescription: string;
  aiModel?: string;
  humanRoles: HumanInvolvementRole[];
  humanRolesLabels: string[];
  aiSharePercent?: number;
  humanSharePercent?: number;
  modalityBreakdown: ModalityAttributionItem[];
  verification: ResolvedVerificationDetails;
  provenanceNote?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  version?: string;
  updatedYear?: string;
  license: ResolvedLicenseDetails;
  contributors: AggregatedContributor[];
  chapterRows: ChapterAttributionRow[];
  hasChapterOverrides: boolean;
  hasMixedLicenses: boolean;
  unverifiedChapterCount: number;
  compactBannerBadge: string;
}
