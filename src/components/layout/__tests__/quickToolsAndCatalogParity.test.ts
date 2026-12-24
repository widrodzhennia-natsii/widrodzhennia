import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIFE_SKILLS_TAB,
  getQuickToolsForSurface,
} from '../quickToolsRegistry';
import { resolveSubjectShelfIcon, resolveSubjectShelfStyle } from '../subjectShelfStyle';
import { Header } from '../Header';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Stage 5: Unified quick tools, mobile header, catalog shelf styles & neutral copy', () => {
  it('exposes every core tool consistently on doors, bookshelf, and settings with a single life-skills tab', () => {
    const requiredIds = [
      'simulator_lab',
      'diary',
      'audiobook',
      'coop',
      'life_skills',
      'keepsakes',
      'music_studio',
      'author_studio',
    ];

    for (const surface of ['doors', 'bookshelf', 'settings'] as const) {
      const ids = getQuickToolsForSurface(surface).map((t) => t.id);
      for (const req of requiredIds) {
        expect(ids, `missing ${req} on ${surface}`).toContain(req);
      }
      const lifeSkills = getQuickToolsForSurface(surface).find((t) => t.id === 'life_skills');
      expect(lifeSkills?.defaultCartridgeTab).toBe(DEFAULT_LIFE_SKILLS_TAB);
    }
    expect(DEFAULT_LIFE_SKILLS_TAB).toBe('resilience');
  });

  it('resolves catalog icons and design-token palettes for chemistry, biology, geography, foreign, physics, and custom subjects', () => {
    const chem = { id: 'grade_8_chemistry', subjectCategory: 'chemistry' };
    expect(resolveSubjectShelfIcon(chem)).toBe('⚗️');
    expect(resolveSubjectShelfStyle(chem)).toEqual({
      backgroundColor: 'var(--color-science-bg)',
      borderColor: 'var(--color-science-border)',
    });

    const bio = { id: 'biology', iconName: 'BookOpen' };
    expect(resolveSubjectShelfIcon(bio)).toBe('🧬');
    expect(resolveSubjectShelfStyle(bio)).toEqual({
      backgroundColor: 'var(--color-science-bg)',
      borderColor: 'var(--color-science-border)',
    });

    const geo = { id: 'geography' };
    expect(resolveSubjectShelfIcon(geo)).toBe('🗺️');
    expect(resolveSubjectShelfStyle(geo)).toEqual({
      backgroundColor: 'var(--color-science-bg)',
      borderColor: 'var(--color-science-border)',
    });

    const eng = { id: 'foreign' };
    expect(resolveSubjectShelfIcon(eng)).toBe('🇬🇧');
    expect(resolveSubjectShelfStyle(eng)).toEqual({
      backgroundColor: 'var(--color-ukrainian-bg)',
      borderColor: 'var(--color-ukrainian-border)',
    });

    const phys = { id: 'physics' };
    expect(resolveSubjectShelfIcon(phys)).toBe('⚛️');
    expect(resolveSubjectShelfStyle(phys)).toEqual({
      backgroundColor: 'var(--color-physics-bg)',
      borderColor: 'var(--color-physics-border)',
    });

    const custom = { id: 'robotics_club', subjectCategory: 'custom' };
    expect(resolveSubjectShelfStyle(custom)).toEqual({
      backgroundColor: 'var(--color-surface)',
      borderColor: 'var(--color-border)',
    });
  });

  it('renders a streamlined mobile header with >=44px touch targets for core actions', () => {
    const html = renderToStaticMarkup(
      React.createElement(Header, {
        resources: { wood: 1, stone: 2, energy: 3 },
        isMuted: false,
        isAmbientPlaying: false,
        onToggleMute: () => {},
        onToggleAmbient: () => {},
        onOpenProfile: () => {},
        onOpenSelector: () => {},
        activeView: 'doors',
      })
    );
    expect(html).toContain('min-h-[44px] min-w-[44px]');
    expect(html).toContain('hidden sm:inline-flex');
    expect(html).toContain('Інструменти та налаштування');
  });

  it('contains no forbidden gender-marked Ukrainian wording in UI components or features', () => {
    const forbidden = /дослідник|переможець|упорався/i;
    const rootDirs = ['src/components', 'src/features'];
    const hits: string[] = [];

    for (const dir of rootDirs) {
      if (!fs.existsSync(dir)) continue;
      for (const file of collectSourceFiles(dir)) {
        const normalized = file.replace(/\\/g, '/');
        // Prompt specification modules intentionally quote forbidden words as negative rules for AI
        if (normalized.includes('src/features/author-studio/presets/')) continue;
        const content = fs.readFileSync(file, 'utf8');
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          if (forbidden.test(line)) {
            hits.push(`${normalized}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
    }

    expect(hits, `Found forbidden gender-marked words:\n${hits.join('\n')}`).toEqual([]);
  });
});
