import { EducationDomainId, getSubjectDisplayInfo } from '../../core/curriculum/educationSubjectCatalog';

export function getSubjectCategoryName(
  subjectCategory?: string,
  subjectDomain?: EducationDomainId
): string {
  const key = String(subjectCategory || '').trim();
  if (!key || key.toLowerCase() === 'custom' || key.toLowerCase() === 'general') {
    return key.toLowerCase() === 'custom' ? 'Власні матеріали' : 'Навчальний предмет';
  }
  return getSubjectDisplayInfo(key, subjectDomain).label;
}

export function getFallbackSubjectLabel(
  subjectId: string,
  subjectDomain?: EducationDomainId
): { name: string; icon: string; desc: string } {
  const info = getSubjectDisplayInfo(subjectId, subjectDomain);
  return {
    name: info.label,
    icon: info.icon,
    desc: info.defaultDescription,
  };
}
