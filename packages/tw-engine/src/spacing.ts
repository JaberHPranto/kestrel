/** Tailwind v4's default spacing unit: --spacing is 0.25rem, which is 4px at a 16px root. */
export const DEFAULT_SPACING_PX = 4;

export type SpacingUtility =
  | "p"
  | "px"
  | "py"
  | "pt"
  | "pr"
  | "pb"
  | "pl"
  | "m"
  | "mx"
  | "my"
  | "mt"
  | "mr"
  | "mb"
  | "ml"
  | "gap"
  | "gap-x"
  | "gap-y"
  | "w"
  | "h"
  | "size";

export interface SpacingMatch {
  /** The full class, e.g. "p-6", "-mt-4", "gap-[13px]". */
  className: string;
  /** True when the value sits on the spacing scale, false for an arbitrary value. */
  onScale: boolean;
}

/** Rounds tiny float noise from computed styles, e.g. 23.9999px. */
const clean = (n: number) => Math.round(n * 100) / 100;

/**
 * The scale step for a pixel value, or null when it is not on the scale.
 * Whole and half steps count (p-6, p-1.5); quarter steps are valid in v4 but read poorly, so they fall back to arbitrary.
 */
export function spacingStep(
  px: number,
  base = DEFAULT_SPACING_PX
): string | null {
  const step = clean(Math.abs(px) / base);
  if (Number.isInteger(step) || Number.isInteger(step * 2)) {
    return String(step);
  }
  return null;
}

/** The Tailwind class for a spacing value: spacingClass("p", 24) → "p-6", spacingClass("mt", -16) → "-mt-4". */
export function spacingClass(
  utility: SpacingUtility,
  px: number,
  base = DEFAULT_SPACING_PX
): SpacingMatch {
  const value = clean(px);
  const sign = value < 0 && utility.startsWith("m") ? "-" : "";
  const abs = Math.abs(value);
  if (abs === 1) {
    return { className: `${sign}${utility}-px`, onScale: true };
  }
  const step = spacingStep(abs, base);
  if (step !== null) {
    return { className: `${sign}${utility}-${step}`, onScale: true };
  }
  return { className: `${sign}${utility}-[${abs}px]`, onScale: false };
}
