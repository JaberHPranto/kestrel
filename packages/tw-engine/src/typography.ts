import type { ThemeScales } from "./engine";
import { parseLength } from "./tokens";

/** The type settings the panel edits, each set by one Tailwind class at a time. */
export type TypeGroup = "size" | "weight" | "leading" | "tracking" | "align";

export interface TypeOption {
  className: string;
  /** What it sets, for the menu: "14px / 20px", "600", "1.25". */
  detail: string;
}

const ALIGN = ["left", "center", "right", "justify"] as const;
const TRACKING: readonly [string, string][] = [
  ["tighter", "-0.05em"],
  ["tight", "-0.025em"],
  ["normal", "0em"],
  ["wide", "0.025em"],
  ["wider", "0.05em"],
  ["widest", "0.1em"],
];
const ARBITRARY_LENGTH = /^\[(?:length:)?-?[\d.]+(?:px|rem|em|%)?\]$/u;
const ARBITRARY_NUMBER = /^\[\d+\]$/u;
const CALC_RATIO = /calc\(\s*(?<a>[\d.]+)\s*\/\s*(?<b>[\d.]+)\s*\)/u;
const SIZE_WITH_LEADING = /^(?<size>[^/]+)\/(?<leading>.+)$/u;

/** Which type setting a class (without variants) controls, or null for any other class. */
export function typeGroupOf(
  className: string,
  theme: ThemeScales
): TypeGroup | null {
  if (className.includes(":")) {
    return null;
  }
  if (className.startsWith("leading-")) {
    return "leading";
  }
  if (className.startsWith("tracking-")) {
    return "tracking";
  }
  if (className.startsWith("font-")) {
    const value = className.slice("font-".length);
    return theme.fontWeights.has(value) || ARBITRARY_NUMBER.test(value)
      ? "weight"
      : null;
  }
  if (className.startsWith("text-")) {
    const value = className.slice("text-".length);
    if ((ALIGN as readonly string[]).includes(value)) {
      return "align";
    }
    // text-sm/6 sets the size and the line height together; it counts as the size.
    const size = SIZE_WITH_LEADING.exec(value)?.groups?.size ?? value;
    if (theme.fontSizes.has(size) || ARBITRARY_LENGTH.test(size)) {
      return "size";
    }
  }
  return null;
}

/** The class that sets this group now, ignoring variant classes like md:text-lg. */
export function currentTypeClass(
  classes: readonly string[],
  group: TypeGroup,
  theme: ThemeScales
): string | null {
  // The last one wins in the class list only when Tailwind orders them so, but a list rarely
  // has two; the last is the best guess.
  const found = classes.filter((c) => typeGroupOf(c, theme) === group);
  return found.at(-1) ?? null;
}

/**
 * Replaces the class that sets `group` with `next`, in the same place, or removes it when `next`
 * is null. Variant classes (md:text-lg, hover:font-bold) are left alone.
 */
export function setTypeClass(
  classes: readonly string[],
  group: TypeGroup,
  next: string | null,
  theme: ThemeScales
): string[] {
  const at = classes.findIndex((c) => typeGroupOf(c, theme) === group);
  const kept = classes.filter((c) => typeGroupOf(c, theme) !== group);
  if (next === null) {
    return kept;
  }
  const insertAt = at === -1 ? kept.length : at;
  return [...kept.slice(0, insertAt), next, ...kept.slice(insertAt)];
}

const remToPx = (value: string) => {
  const px = parseLength(value);
  return px === null ? null : Math.round(px * 100) / 100;
};

function lineHeightPx(lineHeight: string | undefined, sizePx: number) {
  if (!lineHeight) {
    return null;
  }
  const calc = CALC_RATIO.exec(lineHeight);
  const ratio = calc?.groups
    ? Number(calc.groups.a) / Number(calc.groups.b)
    : Number(lineHeight);
  return Number.isFinite(ratio) ? Math.round(ratio * sizePx * 100) / 100 : null;
}

/** The choices for each group, smallest or lightest first. */
export function typeOptions(
  group: TypeGroup,
  theme: ThemeScales
): TypeOption[] {
  switch (group) {
    case "size":
      return [...theme.fontSizes]
        .map(([name, { size, lineHeight }]) => ({
          name,
          px: remToPx(size),
          lh: lineHeight,
        }))
        .filter((s) => s.px !== null)
        .sort((a, b) => (a.px ?? 0) - (b.px ?? 0))
        .map(({ name, px, lh }) => {
          const leading = lineHeightPx(lh, px ?? 0);
          return {
            className: `text-${name}`,
            detail: leading ? `${px}px / ${leading}px` : `${px}px`,
          };
        });
    case "weight":
      return [...theme.fontWeights]
        .sort((a, b) => Number(a[1]) - Number(b[1]))
        .map(([name, value]) => ({ className: `font-${name}`, detail: value }));
    case "leading":
      return [...theme.leadings]
        .sort((a, b) => Number(a[1]) - Number(b[1]))
        .map(([name, value]) => ({
          className: `leading-${name}`,
          detail: value,
        }));
    case "tracking":
      return TRACKING.map(([name, value]) => ({
        className: `tracking-${name}`,
        detail: value,
      }));
    default:
      return ALIGN.map((name) => ({ className: `text-${name}`, detail: name }));
  }
}
