import { useThemeStore } from '../core/state/useThemeStore';
import { resolveEffectiveDualCoding, useComfortStore } from '../core/state/useComfortStore';

/**
 * Returns a stable composite key representing all active visual tokens (theme + CVD + High Contrast + Dual Coding)
 * so Canvas engines and dynamic SVG views redraw immediately on any accessibility mode change.
 */
export const useVisualThemeKey = (): string => {
  const themeMode = useThemeStore((s) => s.themeMode);
  const cvdMode = useComfortStore((s) => s.cvdMode);
  const highContrast = useComfortStore((s) => s.highContrast);
  const dualCodingMode = useComfortStore((s) => s.dualCodingMode);
  const isDualActive = resolveEffectiveDualCoding({
    theme: themeMode,
    cvdMode,
    highContrast,
    dualCodingMode,
  });
  return `${themeMode}|${cvdMode}|${highContrast ? 'hc' : 'std'}|${isDualActive ? 'dc1' : 'dc0'}`;
};
