import type { CSSProperties } from 'react';
import { SubjectConfig } from '../../curriculum/types';
import {
  EducationDomainId,
  findEducationSubject,
  getSubjectDisplayInfo,
} from '../../core/curriculum/educationSubjectCatalog';

type SubjectCardPalette = {
  backgroundColor: string;
  borderColor: string;
};

const DOMAIN_PALETTES: Record<EducationDomainId, SubjectCardPalette> = {
  math: {
    backgroundColor: 'var(--color-math-bg)',
    borderColor: 'var(--color-math-border)',
  },
  languages: {
    backgroundColor: 'var(--color-ukrainian-bg)',
    borderColor: 'var(--color-ukrainian-border)',
  },
  science: {
    backgroundColor: 'var(--color-science-bg)',
    borderColor: 'var(--color-science-border)',
  },
  social: {
    backgroundColor: 'var(--color-history-bg)',
    borderColor: 'var(--color-history-border)',
  },
  informatics: {
    backgroundColor: 'var(--color-informatics-bg)',
    borderColor: 'var(--color-informatics-border)',
  },
  arts_health: {
    backgroundColor: 'var(--color-history-bg)',
    borderColor: 'var(--color-history-border)',
  },
  custom: {
    backgroundColor: 'var(--color-surface)',
    borderColor: 'var(--color-border)',
  },
};

const SUBJECT_PALETTE_OVERRIDES: Record<string, SubjectCardPalette> = {
  physics: {
    backgroundColor: 'var(--color-physics-bg)',
    borderColor: 'var(--color-physics-border)',
  },
  astronomy: {
    backgroundColor: 'var(--color-physics-bg)',
    borderColor: 'var(--color-physics-border)',
  },
  art: {
    backgroundColor: 'var(--color-ukrainian-bg)',
    borderColor: 'var(--color-ukrainian-border)',
  },
  health: {
    backgroundColor: 'var(--color-science-bg)',
    borderColor: 'var(--color-science-border)',
  },
};

const isEmojiGlyph = (value?: string): boolean => {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Reject ASCII Lucide icon identifiers (e.g. "BookOpen") so emoji icons come from the catalog
  return !/^[A-Za-z0-9_-]+$/.test(trimmed);
};

export function resolveSubjectShelfIcon(
  subject: Pick<SubjectConfig, 'id' | 'subjectCategory' | 'subjectDomain'> & { iconName?: string }
): string {
  if (isEmojiGlyph(subject.iconName)) {
    return subject.iconName!.trim();
  }
  const key = subject.subjectCategory || subject.id;
  const info = getSubjectDisplayInfo(key, subject.subjectDomain);
  return info.icon || '📘';
}

export function resolveSubjectShelfStyle(subject: Pick<SubjectConfig, 'id' | 'subjectCategory' | 'subjectDomain'>): CSSProperties {
  const key = subject.subjectCategory || subject.id;
  const catalogEntry = findEducationSubject(key);
  if (catalogEntry && SUBJECT_PALETTE_OVERRIDES[catalogEntry.id]) {
    return SUBJECT_PALETTE_OVERRIDES[catalogEntry.id];
  }
  const info = getSubjectDisplayInfo(key, subject.subjectDomain);
  return DOMAIN_PALETTES[info.domain] || DOMAIN_PALETTES.custom;
}
