import { StudentProfile, STRENGTH_REGISTRY } from '../../core/contracts/profile.contract';
import { StoredSrsCard } from '../../core/storage/db';
import { PblProject } from './usePblPortfolioStore';
import type { WorkshopCatalogItem } from '../economy/workshopCatalog';

export interface CompetencyReportData {
  profile: StudentProfile;
  projects: PblProject[];
  srsCards: StoredSrsCard[];
  unlockedBadges?: WorkshopCatalogItem[];
  generatedAtIso: string;
}

const TRAIT_LABEL_MAP: Record<string, string> = Object.fromEntries(
  STRENGTH_REGISTRY.map((s) => [s.key, s.label])
);

const escapeHtml = (str: string): string =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildPortfolioMarkdown(data: CompetencyReportData): string {
  const { profile, projects, srsCards, generatedAtIso } = data;
  const lines: string[] = [];

  lines.push(`# Портфоліо компетентностей — ${profile.studentName}`);
  lines.push(`> Згенеровано локально: ${new Date(generatedAtIso).toLocaleString('uk-UA')}`);
  lines.push('');
  lines.push('## 1. Загальний профіль навчання');
  lines.push(`- **Рівень / Клас:** ${profile.currentGrade}`);
  lines.push(`- **Загальний досвід:** ${profile.totalXp} XP`);
  lines.push(`- **Пройдено тем / кейсів:** ${profile.completedQuestIds.length}`);
  lines.push(`- **Виконано практичних завдань:** ${profile.completedTaskIds.length}`);
  lines.push(`- **Карток повторення (FSRS) і власних пояснень:** ${srsCards.length}`);
  lines.push('');

  lines.push('## 2. Профіль компетентностей');
  Object.entries(profile.traits).forEach(([k, val]) => {
    lines.push(`- **${TRAIT_LABEL_MAP[k] || k}:** ${val} балів`);
  });
  lines.push('');

  if (profile.completedQuestIds.length > 0) {
    lines.push('## 3. Пройдені навчальні теми та кейси');
    profile.completedQuestIds.slice(0, 40).forEach((qId) => {
      lines.push(`- ✅ \`${qId}\``);
    });
    lines.push('');
  }

  lines.push('## 4. Практичні проєкти (PBL)');
  if (projects.length === 0) {
    lines.push('_Поки що немає доданих проєктів._');
  } else {
    projects.forEach((p, idx) => {
      lines.push(`### ${idx + 1}. ${p.title} (${p.domain})`);
      lines.push(`- **Статус:** ${p.completed ? '✅ Завершено' : '🛠️ В роботі'}`);
      if (p.idea) lines.push(`- **Ідея:** ${p.idea}`);
      if (p.planHypothesis) lines.push(`- **План / Гіпотеза:** ${p.planHypothesis}`);
      if (p.factsAndNotes) lines.push(`- **Факти та нотатки:**\n\n${p.factsAndNotes}\n`);
      const doneChecks = p.rubricChecks.filter((r) => r.checked).length;
      lines.push(`- **Самоперевірка за рубрикою:** ${doneChecks}/${p.rubricChecks.length}`);
      if (p.summaryConclusion) lines.push(`- **Підсумок:** ${p.summaryConclusion}`);
      lines.push('');
    });
  }

  const feynmanNotes = srsCards.filter((c) => c.feynmanNote && c.feynmanNote.trim().length > 0);
  if (feynmanNotes.length > 0) {
    lines.push('## 5. Конспекти за методом Фейнмана');
    feynmanNotes.slice(0, 20).forEach((card) => {
      lines.push(`- **${card.termTitle}**: ${card.feynmanNote.trim()}`);
    });
    lines.push('');
  }

  if (profile.journal && profile.journal.length > 0) {
    lines.push('## 6. Нотатки зі щоденника спостережень');
    profile.journal.slice(-15).reverse().forEach((entry) => {
      lines.push(
        `- **${new Date(entry.timestamp).toLocaleDateString('uk-UA')} · ${entry.taskTitle}**: ${entry.reflectionText}`
      );
    });
    lines.push('');
  }

  if (data.unlockedBadges && data.unlockedBadges.length > 0) {
    lines.push('## 7. Відзнаки та наліпки майстерні інструментів');
    data.unlockedBadges.forEach((badge) => {
      lines.push(
        `- ${badge.icon} **${badge.title}** — ${badge.certificateSubtitle || badge.description}`
      );
    });
    lines.push('');
  }

  return lines.join('\n');
}

export function buildPortfolioHtml(data: CompetencyReportData): string {
  const { profile, projects, srsCards, generatedAtIso } = data;
  const dateText = escapeHtml(new Date(generatedAtIso).toLocaleString('uk-UA'));
  const traitsHtml = Object.entries(profile.traits)
    .map(
      ([k, val]) =>
        `<div class="stat"><span>${escapeHtml(TRAIT_LABEL_MAP[k] || k)}</span><strong>${val}</strong></div>`
    )
    .join('');

  const projectsHtml = projects
    .map(
      (p) => `
      <article class="card">
        <h3>${escapeHtml(p.title)} <small>(${escapeHtml(p.domain)} · ${
        p.completed ? 'Завершено' : 'У роботі'
      })</small></h3>
        ${p.idea ? `<p><strong>Ідея:</strong> ${escapeHtml(p.idea)}</p>` : ''}
        ${p.planHypothesis ? `<p><strong>План / Гіпотеза:</strong> ${escapeHtml(p.planHypothesis)}</p>` : ''}
        ${p.factsAndNotes ? `<p><strong>Факти та нотатки:</strong> ${escapeHtml(p.factsAndNotes).replace(/\n/g, '<br/>')}</p>` : ''}
        ${p.summaryConclusion ? `<p><strong>Підсумок:</strong> ${escapeHtml(p.summaryConclusion)}</p>` : ''}
      </article>`
    )
    .join('');

  const badgesHtml =
    data.unlockedBadges && data.unlockedBadges.length > 0
      ? `<h2>Відзнаки та наліпки майстерні</h2><div class="grid">${data.unlockedBadges
          .map(
            (b) =>
              `<div class="stat"><span>${escapeHtml(b.icon)} ${escapeHtml(b.title)}</span><small>${escapeHtml(
                b.certificateSubtitle || b.description
              )}</small></div>`
          )
          .join('')}</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <title>Портфоліо компетентностей — ${escapeHtml(profile.studentName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1f2937; max-width: 840px; margin: 24px auto; padding: 0 16px; line-height: 1.5; }
    h1 { font-size: 24px; margin-bottom: 4px; color: #0f172a; }
    h2 { font-size: 17px; margin-top: 24px; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; }
    .meta { color: #64748b; font-size: 13px; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
    .stat { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; display: flex; justify-content: space-between; gap: 8px; font-size: 13px; }
    .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; margin-bottom: 12px; page-break-inside: avoid; }
    .card h3 { margin: 0 0 6px; font-size: 15px; }
    .card small { font-weight: 500; color: #475569; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <h1>Портфоліо компетентностей: ${escapeHtml(profile.studentName)}</h1>
  <div class="meta">Сформовано локально ${dateText} · Клас/Рівень: ${profile.currentGrade} · Завершено тем: ${profile.completedQuestIds.length} · Карток FSRS: ${srsCards.length}</div>
  <h2>Компетентності</h2>
  <div class="grid">${traitsHtml}</div>
  ${badgesHtml}
  <h2>Практичні проєкти (PBL)</h2>
  ${projectsHtml || '<p>Поки що немає доданих проєктів.</p>'}
</body>
</html>`;
}
