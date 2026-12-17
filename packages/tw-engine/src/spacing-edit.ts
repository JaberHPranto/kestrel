import type { SpacingUtility } from "./spacing";
import { DEFAULT_SPACING_PX, spacingClass } from "./spacing";

export type SpacingKind = "padding" | "margin";
export type Side = "top" | "right" | "bottom" | "left";

const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];
const KIND_LETTER = { padding: "p", margin: "m" } as const;
const SIDE_LETTER = { top: "t", right: "r", bottom: "b", left: "l" } as const;

/** Which sides each utility suffix covers: "" is all four, "x" is left and right, and so on. */
const SUFFIX_SIDES: Record<string, readonly Side[]> = {
  "": SIDES,
  x: ["left", "right"],
  y: ["top", "bottom"],
  t: ["top"],
  r: ["right"],
  b: ["bottom"],
  l: ["left"],
};

/** Tailwind emits all-sides first, then axis, then single sides, so later ones win. */
const SUFFIX_RANK: Record<string, number> = {
  "": 0,
  x: 1,
  y: 1,
  t: 2,
  r: 2,
  b: 2,
  l: 2,
};

// Classes with a variant (md:, hover:) contain a colon and never match: they are left alone.
const SPACING_CLASS =
  /^(?<neg>-)?(?<kind>[pm])(?<suffix>[xytrbl]?)-(?<value>[^\s:]+)$/u;
const LEADING_UTILITY = /^-?[a-z]+-/u;
const ARBITRARY = /^\[(?<inner>.+)\]$/u;
const CSS_SPECIAL = /[^\w-]/gu;

interface ParsedSpacing {
  kind: SpacingKind;
  suffix: string;
  /** The class value with its sign: "4", "-4", "px", "auto", "[13px]". */
  value: string;
}

function parse(name: string): ParsedSpacing | null {
  const groups = SPACING_CLASS.exec(name)?.groups;
  if (!groups) {
    return null;
  }
  const kind = groups.kind === "p" ? "padding" : "margin";
  const neg = groups.neg === "-";
  // Tailwind has no negative padding, so "-p-4" is not a spacing class.
  if (neg && kind === "padding") {
    return null;
  }
  return {
    kind,
    suffix: groups.suffix ?? "",
    value: `${neg ? "-" : ""}${groups.value}`,
  };
}

const classFor = (utility: string, value: string) =>
  value.startsWith("-")
    ? `-${utility}-${value.slice(1)}`
    : `${utility}-${value}`;

type SideValues = Partial<Record<Side, string>>;

/** The value each side currently gets from these classes, applying Tailwind's override order. */
function sideValues(kind: SpacingKind, classes: string[]): SideValues {
  const parsed = classes
    .map(parse)
    .filter((p): p is ParsedSpacing => p !== null && p.kind === kind)
    .sort(
      (a, b) => (SUFFIX_RANK[a.suffix] ?? 0) - (SUFFIX_RANK[b.suffix] ?? 0)
    );
  const values: SideValues = {};
  for (const p of parsed) {
    for (const side of SUFFIX_SIDES[p.suffix] ?? []) {
      values[side] = p.value;
    }
  }
  return values;
}

/** The fewest classes that express these side values: p-4, or px-4 py-2, or pt-6 pb-2. */
function emit(kind: SpacingKind, values: SideValues): string[] {
  const letter = KIND_LETTER[kind];
  const { top, right, bottom, left } = values;
  if (top !== undefined && top === right && top === bottom && top === left) {
    return [classFor(letter, top)];
  }
  const out: string[] = [];
  const x = left !== undefined && left === right;
  const y = top !== undefined && top === bottom;
  if (x) {
    out.push(classFor(`${letter}x`, left));
  }
  if (y) {
    out.push(classFor(`${letter}y`, top));
  }
  for (const side of SIDES) {
    const covered =
      (x && (side === "left" || side === "right")) ||
      (y && (side === "top" || side === "bottom"));
    const value = values[side];
    if (!covered && value !== undefined) {
      out.push(classFor(`${letter}${SIDE_LETTER[side]}`, value));
    }
  }
  return out;
}

/** The class value that sets one side now ("4", "-2", "auto"), or undefined when no class does. */
export function spacingSideValue(
  classes: string[],
  kind: SpacingKind,
  side: Side
): string | undefined {
  return sideValues(kind, classes)[side];
}

export interface SpacingEdit {
  /** The full class list after the edit. */
  classes: string[];
  /** The side's own class after the edit, e.g. "pt-6". */
  className: string;
}

/**
 * Sets one side of an element's padding or margin to a pixel value and returns the new class
 * list. Shorthands are split as needed (p-4 plus a new top becomes px-4 pb-4 pt-6) and joined
 * again when sides match. Classes with a variant, such as md:p-8, are never touched.
 */
export function setSpacingSide(
  classes: string[],
  kind: SpacingKind,
  side: Side,
  px: number,
  base = DEFAULT_SPACING_PX
): SpacingEdit {
  const utility = `${KIND_LETTER[kind]}${SIDE_LETTER[side]}` as SpacingUtility;
  const sideClass = spacingClass(utility, px, base).className;
  const negative = sideClass.startsWith("-");
  const bare = sideClass.replace(LEADING_UTILITY, "");
  const value = negative ? `-${bare}` : bare;

  const values = { ...sideValues(kind, classes), [side]: value };
  const emitted = emit(kind, values);

  const firstOld = classes.findIndex((c) => parse(c)?.kind === kind);
  const kept = classes.filter((c) => parse(c)?.kind !== kind);
  // Nothing of this kind comes before the first one, so its index is also its place in `kept`.
  const insertAt = firstOld === -1 ? kept.length : firstOld;
  const next = [
    ...kept.slice(0, insertAt),
    ...emitted,
    ...kept.slice(insertAt),
  ];
  return { classes: next, className: classFor(utility, value) };
}

const PROPERTIES: Record<SpacingKind, Record<string, readonly string[]>> = {
  padding: {
    "": ["padding"],
    x: ["padding-left", "padding-right"],
    y: ["padding-top", "padding-bottom"],
    t: ["padding-top"],
    r: ["padding-right"],
    b: ["padding-bottom"],
    l: ["padding-left"],
  },
  margin: {
    "": ["margin"],
    x: ["margin-left", "margin-right"],
    y: ["margin-top", "margin-bottom"],
    t: ["margin-top"],
    r: ["margin-right"],
    b: ["margin-bottom"],
    l: ["margin-left"],
  },
};

function cssValue(value: string, base: number): string | null {
  const negative = value.startsWith("-");
  const bare = negative ? value.slice(1) : value;
  const sign = negative ? "-" : "";
  if (bare === "auto") {
    return "auto";
  }
  if (bare === "px") {
    return `${sign}1px`;
  }
  const arbitrary = ARBITRARY.exec(bare)?.groups?.inner;
  if (arbitrary) {
    return `${sign}${arbitrary}`;
  }
  const step = Number(bare);
  return Number.isFinite(step) ? `${sign}${step * base}px` : null;
}

/**
 * A CSS rule that makes one spacing class work on a page that doesn't have it, or null when the
 * class isn't a plain padding or margin class. It is marked !important so a drag shows up even
 * when the page's own selectors are more specific.
 */
export function spacingRule(
  className: string,
  base = DEFAULT_SPACING_PX
): string | null {
  const parsed = parse(className);
  if (!parsed) {
    return null;
  }
  const value = cssValue(parsed.value, base);
  const properties = PROPERTIES[parsed.kind][parsed.suffix];
  if (value === null || !properties) {
    return null;
  }
  const selector = className.replace(CSS_SPECIAL, (c) => `\\${c}`);
  const body = properties.map((p) => `${p}:${value} !important`).join(";");
  return `.${selector}{${body}}`;
}
