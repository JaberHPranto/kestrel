import type { Lab, PaletteMatch } from "@kestrel/tw-engine/palette";
import {
  hexToLab,
  nearestInPalette,
  parseThemePalette,
} from "@kestrel/tw-engine/palette";
import themeCss from "tailwindcss/theme.css?raw";
import { cssColorToHex } from "./css-color";

/** Matches closer than this look the same; up to NEAR they're a reasonable suggestion. */
export const SAME = 0.012;
export const NEAR = 0.04;

export interface ColorMatches {
  hex: string;
  /** The nearest default Tailwind color, e.g. "blue-600". */
  tailwind: PaletteMatch | null;
  /** The nearest of the page's own tokens (shadcn's --primary and friends), when close. */
  token: PaletteMatch | null;
}

let tailwind: Map<string, Lab> | null = null;
const tailwindPalette = () => {
  tailwind ??= parseThemePalette(themeCss);
  return tailwind;
};

/**
 * A matcher for one page: the page's own color tokens first, then Tailwind's palette. Token
 * values can be any CSS color (oklch, hsl, a var), so they're read through the browser.
 */
export function createColorMatcher(tokens: Record<string, string>) {
  const tokenPalette = new Map<string, Lab>();
  for (const [name, value] of Object.entries(tokens)) {
    const hex = cssColorToHex(value);
    const lab = hex ? hexToLab(hex) : null;
    if (lab) {
      tokenPalette.set(name, lab);
    }
  }
  return (color: string): ColorMatches | null => {
    const hex = color.startsWith("#")
      ? color.toLowerCase()
      : cssColorToHex(color);
    if (!hex) {
      return null;
    }
    const token = nearestInPalette(hex, tokenPalette);
    return {
      hex,
      token: token && token.distance <= NEAR ? token : null,
      tailwind: nearestInPalette(hex, tailwindPalette()),
    };
  };
}

/** The class name to suggest: the token when it's the same color, else Tailwind's. */
export function bestName(matches: ColorMatches): string | null {
  if (matches.token && matches.token.distance <= SAME) {
    return matches.token.name;
  }
  if (matches.tailwind && matches.tailwind.distance <= NEAR) {
    return matches.tailwind.name;
  }
  return null;
}
