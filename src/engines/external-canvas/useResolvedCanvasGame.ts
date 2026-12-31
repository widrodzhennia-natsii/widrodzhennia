import { useEffect, useMemo, useState } from 'react';
import type {
  CanvasGamePassport,
  CanvasGameThemePolicy,
} from '../../core/contracts/canvasGame.contract';
import type { SandboxPaletteMode } from '../../core/contracts/campaign.contract';
import { db } from '../../core/storage/db';
import {
  findBundledCanvasGame,
  registerImportedCanvasGame,
  type BundledCanvasGameEntry,
} from '../../core/ingestion/bundledCanvasGamesIndex';
import { hasImportedCanvasGame } from '../../core/ingestion/canvasGameAvailabilityStore';

export interface ResolvedCanvasGame {
  engineId: string;
  sourceKind: 'imported' | 'bundled';
  htmlContent: string;
  passport: CanvasGamePassport;
  sandboxPalette: SandboxPaletteMode;
  themePolicy: CanvasGameThemePolicy;
  supportsCompactCard: boolean;
}

function toBundledResolvedGame(entry: BundledCanvasGameEntry): ResolvedCanvasGame {
  return {
    engineId: entry.engineId,
    sourceKind: 'bundled',
    htmlContent: entry.htmlContent,
    passport: entry.passport,
    sandboxPalette: entry.sandboxPalette,
    themePolicy: entry.themePolicy,
    supportsCompactCard: entry.supportsCompactCard,
  };
}

/**
 * Computes the synchronous initial state for a Canvas game lookup.
 *
 * Priority rule:
 * 1) Imported overrides in IndexedDB always win over bundled games.
 * 2) When no imported override is registered in `canvasGameAvailabilityStore`,
 *    bundled games resolve synchronously on frame 0 (`isLoading: false`) so no
 *    loading spinner flashes while opening a step or switching slides.
 */
export function resolveInitialCanvasGameState(
  bundled: BundledCanvasGameEntry | null,
  hasKnownImportedOverride: boolean,
  hasValidLookup: boolean
): { resolvedGame: ResolvedCanvasGame | null; isLoading: boolean } {
  if (!hasValidLookup) {
    return { resolvedGame: null, isLoading: false };
  }
  if (bundled && !hasKnownImportedOverride) {
    return { resolvedGame: toBundledResolvedGame(bundled), isLoading: false };
  }
  return { resolvedGame: null, isLoading: true };
}

/**
 * Resolves a Canvas game outside the native React EngineRegistry:
 * 1) Imported games stored in IndexedDB (`db.canvasGames` + `db.assets`)
 * 2) Subject-colocated bundled games (`content/grades/**\/games/`)
 *
 * Bundled games without a registered imported override start synchronously
 * (`isLoading: false`). IndexedDB is checked in the background solely to keep
 * the override registry warm without restarting an already active bundled iframe.
 */
export function useResolvedCanvasGame(
  engineId: string | undefined,
  subjectId: string | undefined,
  skipLookup: boolean
): { resolvedGame: ResolvedCanvasGame | null; isLoading: boolean } {
  const cleanId = String(engineId || '').trim().toLowerCase();
  const hasValidLookup = Boolean(cleanId && !skipLookup);
  const lookupKey = hasValidLookup ? `${cleanId}::${String(subjectId || '').trim().toLowerCase()}` : '';

  const bundledEntry = useMemo(
    () => (hasValidLookup ? findBundledCanvasGame(cleanId, subjectId) : null),
    [hasValidLookup, cleanId, subjectId]
  );
  const bundledResolved = useMemo(
    () => (bundledEntry ? toBundledResolvedGame(bundledEntry) : null),
    [bundledEntry]
  );
  const hasKnownOverride = useMemo(
    () => (hasValidLookup ? hasImportedCanvasGame(cleanId) : false),
    [hasValidLookup, cleanId]
  );

  const [asyncResult, setAsyncResult] = useState<{
    key: string;
    game: ResolvedCanvasGame | null;
  }>({ key: '', game: null });

  useEffect(() => {
    if (!hasValidLookup) {
      return;
    }

    let cancelled = false;
    const startedWithBundled = Boolean(bundledResolved && !hasKnownOverride);

    (async () => {
      try {
        const stored = await db.getCanvasGame(cleanId);
        if (stored && !cancelled) {
          const blob = await db.getAssetBlob(stored.assetPath);
          if (blob) {
            const htmlContent = await blob.text();
            if (!cancelled && htmlContent) {
              if (!hasKnownOverride) {
                registerImportedCanvasGame({
                  engineId: stored.engineId,
                  title: stored.title,
                  subjectId: stored.subjectId,
                });
              }
              // Never tear down an already running bundled iframe mid-play when an
              // unindexed override is discovered lazily; the registered override will
              // apply cleanly on the next launch.
              if (startedWithBundled) {
                return;
              }
              setAsyncResult({
                key: lookupKey,
                game: {
                  engineId: stored.engineId,
                  sourceKind: 'imported',
                  htmlContent,
                  passport: stored.passport,
                  sandboxPalette: stored.sandboxPalette,
                  themePolicy: stored.themePolicy,
                  supportsCompactCard: stored.supportsCompactCard,
                },
              });
              return;
            }
          }
        }
      } catch {
        // Fall through to bundled resource games lookup
      }

      if (!cancelled && !startedWithBundled) {
        setAsyncResult({
          key: lookupKey,
          game: bundledResolved,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hasValidLookup, cleanId, lookupKey, bundledResolved, hasKnownOverride]);

  if (!hasValidLookup) {
    return { resolvedGame: null, isLoading: false };
  }

  if (bundledResolved && !hasKnownOverride) {
    return { resolvedGame: bundledResolved, isLoading: false };
  }

  if (asyncResult.key === lookupKey) {
    return { resolvedGame: asyncResult.game, isLoading: false };
  }

  return resolveInitialCanvasGameState(bundledEntry, hasKnownOverride, hasValidLookup);
}
