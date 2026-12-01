import * as yaml from 'js-yaml';
import { Blueprint, BlueprintSchema as BlueprintZodSchema } from '../../core/contracts/blueprint.schema';

export class YamlBlueprintParser {
  public static parseBlueprintContent(rawText: string, fallbackFileName: string = 'blueprint.yaml'): Blueprint {
    let doc: any = null;
    try {
      doc = yaml.load(rawText, { json: true });
    } catch {
      doc = null;
    }

    const fallbackId = fallbackFileName.replace(/\.[^/.]+$/, '');

    if (doc && typeof doc === 'object') {
      const candidate = {
        id: String(doc.id || fallbackId),
        title: String(doc.title || 'Інженерне креслення'),
        subjectId: doc.subjectId || doc.subject ? String(doc.subjectId || doc.subject) : undefined,
        gradeId: doc.gradeId ?? doc.grade,
        category: doc.category || 'custom',
        description: String(doc.description || 'Технічне креслення або схема побудови.'),
        totalSpanMeters: doc.totalSpanMeters !== undefined ? Number(doc.totalSpanMeters) : undefined,
        loadCapacityTons: doc.loadCapacityTons !== undefined ? Number(doc.loadCapacityTons) : undefined,
        material: doc.material ? String(doc.material) : undefined,
        geometry: typeof doc.geometry === 'object' && doc.geometry ? doc.geometry : {},
        materials: typeof doc.materials === 'object' && doc.materials ? doc.materials : {},
        hints: Array.isArray(doc.hints) ? doc.hints.map(String) : [],
        dimensions: doc.dimensions,
        components: Array.isArray(doc.components) ? doc.components : [],
        assets: Array.isArray(doc.assets) ? doc.assets : [],
        rawText,
      };
      const parsed = BlueprintZodSchema.safeParse(candidate);
      if (parsed.success) {
        return parsed.data;
      }
      return {
        ...candidate,
        category: 'custom',
        components: [],
        assets: [],
      };
    }

    return {
      id: fallbackId,
      title: 'Інженерне креслення',
      category: 'custom',
      description: 'Технічне креслення або схема побудови.',
      geometry: {},
      materials: {},
      hints: [],
      components: [],
      assets: [],
      rawText,
    };
  }
}
