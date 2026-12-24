import React from 'react';
import { EngineAdapter, EngineProps } from '../adapter';
import {
  EducationDomainId,
  getDomainFallbackEngineSubjects,
} from '../../core/curriculum/educationSubjectCatalog';
import { canonicalizeSubjectKey } from '../../core/pedagogy/subjectIdentity';
import { ALL_ENGINE_METADATA } from './metadata';
import { ENGINE_COMPONENT_LOADERS } from './loaders';

export class EngineRegistry {
  private static registry = new Map<string, EngineAdapter>();

  public static registerEngine(adapter: EngineAdapter): void {
    this.registry.set(adapter.engineId, adapter);
  }

  public static getEngine(engineId: string): EngineAdapter | undefined {
    return this.registry.get(engineId);
  }

  public static hasEngine(engineId: string): boolean {
    return this.registry.has(engineId);
  }

  public static getComponent(engineId: string): React.ComponentType<EngineProps> | null {
    const adapter = this.getEngine(engineId);
    return adapter ? adapter.component : null;
  }

  public static getAllEngines(): EngineAdapter[] {
    return Array.from(this.registry.values());
  }

  public static getEnginesBySubjectAndGrade(
    subjectKey: string,
    gradeNum: number
  ): EngineAdapter[] {
    const canon = canonicalizeSubjectKey(subjectKey);
    const all = this.getAllEngines().filter(
      (eng) => eng.engineId !== 'measurement-scales' && eng.engineId !== 'khortytsia-cannon'
    );
    return all.filter((eng) => {
      const meta = eng.meta;
      if (!meta) return true;
      const gradeOk =
        !Number.isFinite(gradeNum) ||
        gradeNum <= 0 ||
        meta.grades.includes(gradeNum);
      const subjectOk =
        canon === 'all' ||
        canon === 'general' ||
        meta.subjects.includes('*') ||
        meta.subjects.includes(canon);
      return gradeOk && subjectOk;
    });
  }

  public static getRecommendedEnginesWithFallbacks(
    subjectKey: string,
    gradeNum: number,
    subjectDomain?: EducationDomainId
  ): {
    engines: EngineAdapter[];
    matchScope: 'exact' | 'domain_fallback' | 'grade_only';
  } {
    const canon = canonicalizeSubjectKey(subjectKey);
    const all = this.getAllEngines().filter(
      (eng) => eng.engineId !== 'measurement-scales' && eng.engineId !== 'khortytsia-cannon'
    );
    const gradeMatches = all.filter((eng) => {
      const meta = eng.meta;
      if (!meta) return true;
      return !Number.isFinite(gradeNum) || gradeNum <= 0 || meta.grades.includes(gradeNum);
    });

    if (canon === 'all' || canon === 'general') {
      return { engines: gradeMatches, matchScope: 'grade_only' };
    }

    const exact = gradeMatches.filter(
      (eng) => eng.meta && eng.meta.subjects.includes(canon)
    );
    if (exact.length > 0) {
      return { engines: exact, matchScope: 'exact' };
    }

    const fallbackSubjects = getDomainFallbackEngineSubjects(subjectKey, subjectDomain);
    const domainMatches = gradeMatches.filter(
      (eng) =>
        eng.meta &&
        (eng.meta.subjects.some((s) => fallbackSubjects.includes(s)) ||
          eng.meta.subjects.includes('*'))
    );
    if (domainMatches.length > 0) {
      return { engines: domainMatches, matchScope: 'domain_fallback' };
    }

    return { engines: gradeMatches, matchScope: 'grade_only' };
  }
}

for (const entry of ALL_ENGINE_METADATA) {
  const component = ENGINE_COMPONENT_LOADERS[entry.engineId];
  if (component) {
    EngineRegistry.registerEngine({
      ...entry,
      component,
    });
  }
}
