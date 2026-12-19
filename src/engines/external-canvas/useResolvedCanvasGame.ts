import { useEffect, useState } from 'react';
import type {
  CanvasGamePassport,
  CanvasGameThemePolicy,
} from '../../core/contracts/canvasGame.contract';
import type { SandboxPaletteMode } from '../../core/contracts/campaign.contract';
import { db } from '../../core/storage/db';
import { findBundledCanvasGame } from '../../core/ingestion/bundledCanvasGamesIndex';

export interface ResolvedCanvasGame {
  engineId: string;
  sourceKind: 'imported' | 'bundled';
  htmlContent: string;
  passport: CanvasGamePassport;
  sandboxPalette: SandboxPaletteMode;
  themePolicy: CanvasGameThemePolicy;
  supportsCompactCard: boolean;
}

/**
 * Resolves a Canvas game outside the native React EngineRegistry:
 * 1) Imported games stored in IndexedDB (`db.canvasGames` + `db.assets`)
 * 2) Subject-colocated bundled games (`content/grades/**\/games/`)
 */
export function useResolvedCanvasGame(
  engineId: string | undefined,
  subjectId: string | undefined,
  skipLookup: boolean
): { resolvedGame: ResolvedCanvasGame | null; isLoading: boolean } {
  const cleanId = String(engineId || '').trim().toLowerCase();
  const [resolvedGame, setResolvedGame] = useState<ResolvedCanvasGame | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!cleanId || skipLookup) {
      setResolvedGame(null);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    (async () => {
      try {
        const stored = await db.getCanvasGame(cleanId);
        if (stored && !cancelled) {
          const blob = await db.getAssetBlob(stored.assetPath);
          if (blob) {
            const htmlContent = await blob.text();
            if (!cancelled && htmlContent) {
              setResolvedGame({
                engineId: stored.engineId,
                sourceKind: 'imported',
                htmlContent,
                passport: stored.passport,
                sandboxPalette: stored.sandboxPalette,
                themePolicy: stored.themePolicy,
                supportsCompactCard: stored.supportsCompactCard,
              });
              setIsLoading(false);
              return;
            }
          }
        }
      } catch {
        // Fall through to bundled resource games lookup
      }

      const bundled = findBundledCanvasGame(cleanId, subjectId);
      if (!cancelled) {
        if (bundled) {
          setResolvedGame({
            engineId: bundled.engineId,
            sourceKind: 'bundled',
            htmlContent: bundled.htmlContent,
            passport: bundled.passport,
            sandboxPalette: bundled.sandboxPalette,
            themePolicy: bundled.themePolicy,
            supportsCompactCard: bundled.supportsCompactCard,
          });
        } else {
          setResolvedGame(null);
        }
        setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cleanId, subjectId, skipLookup]);

  return { resolvedGame, isLoading };
}
