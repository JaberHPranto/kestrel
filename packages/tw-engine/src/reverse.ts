import {
  isTransparent,
  NEAR_COLOR,
  nearestColor,
  SAME_COLOR,
  toHex,
} from "./color";
import type { ThemeScales } from "./engine";
import type { SpacingUtility } from "./spacing";
import { spacingClass } from "./spacing";
import type { TokenProfile } from "./tokens";
import { parseLength, SHADCN_RADIUS_STEPS } from "./tokens";

export interface Edges {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/** The computed values the mapping reads. Lengths in px; colors as the browser reports them. */
export interface ComputedInput {
  alignItems: string;
  backgroundColor: string;
  borderColor: string;
  borderRadius: number;
  borderWidth: number;
  color: string;
  display: string;
  flexDirection: string;
  fontSize: number;
  fontWeight: string;
  gap: number | null;
  justifyContent: string;
  /** px, or null for "normal" */
  lineHeight: number | null;
  margin: Edges;
  padding: Edges;
}

export interface Suggestion {
  className: string;
  /** "exact": same value as the class. "near": closest class, slightly off. "arbitrary": no class fits. */
  fit: "exact" | "near" | "arbitrary";
  /** What it describes, for grouping in the UI. */
  property: "layout" | "spacing" | "type" | "color" | "border";
}

export interface ReverseContext {
  profile: TokenProfile;
  /** The page's root font size in px; rem-based scales are converted with it. */
  rootFontSize?: number;
  theme: ThemeScales;
}

const round = (n: number) => Math.round(n * 100) / 100;

function edgeClasses(edges: Edges, kind: "p" | "m"): Suggestion[] {
  const { top, right, bottom, left } = edges;
  const make = (utility: SpacingUtility, px: number): Suggestion => {
    const match = spacingClass(utility, px);
    return {
      className: match.className,
      fit: match.onScale ? "exact" : "arbitrary",
      property: "spacing",
    };
  };
  if (top === right && right === bottom && bottom === left) {
    return top === 0 ? [] : [make(kind, top)];
  }
  const out: Suggestion[] = [];
  if (left === right) {
    if (left !== 0) {
      out.push(make(`${kind}x` as SpacingUtility, left));
    }
  } else {
    if (left !== 0) {
      out.push(make(`${kind}l` as SpacingUtility, left));
    }
    if (right !== 0) {
      out.push(make(`${kind}r` as SpacingUtility, right));
    }
  }
  if (top === bottom) {
    if (top !== 0) {
      out.push(make(`${kind}y` as SpacingUtility, top));
    }
  } else {
    if (top !== 0) {
      out.push(make(`${kind}t` as SpacingUtility, top));
    }
    if (bottom !== 0) {
      out.push(make(`${kind}b` as SpacingUtility, bottom));
    }
  }
  return out;
}

const DISPLAY: Record<string, string> = {
  flex: "flex",
  grid: "grid",
  "inline-flex": "inline-flex",
  "inline-grid": "inline-grid",
  "inline-block": "inline-block",
  none: "hidden",
};
const ITEMS: Record<string, string> = {
  center: "items-center",
  "flex-start": "items-start",
  start: "items-start",
  "flex-end": "items-end",
  end: "items-end",
  baseline: "items-baseline",
};
const JUSTIFY: Record<string, string> = {
  center: "justify-center",
  "space-between": "justify-between",
  "flex-end": "justify-end",
  end: "justify-end",
  "space-around": "justify-around",
  "space-evenly": "justify-evenly",
};

function layoutClasses(input: ComputedInput): Suggestion[] {
  const out: Suggestion[] = [];
  const display = DISPLAY[input.display];
  if (display) {
    out.push({ className: display, fit: "exact", property: "layout" });
  }
  const flexy = input.display.includes("flex");
  if (flexy && input.flexDirection === "column") {
    out.push({ className: "flex-col", fit: "exact", property: "layout" });
  }
  if (flexy || input.display.includes("grid")) {
    const items = ITEMS[input.alignItems];
    const justify = JUSTIFY[input.justifyContent];
    if (items) {
      out.push({ className: items, fit: "exact", property: "layout" });
    }
    if (justify) {
      out.push({ className: justify, fit: "exact", property: "layout" });
    }
    if (input.gap) {
      const match = spacingClass("gap", input.gap);
      out.push({
        className: match.className,
        fit: match.onScale ? "exact" : "arbitrary",
        property: "spacing",
      });
    }
  }
  return out;
}

/** Palette for color matching: page tokens first (resolved values), then the default palette. */
function colorCandidates(ctx: ReverseContext): [string, string][] {
  const tokens = Object.entries(ctx.profile.colors);
  const palette = [...ctx.theme.colors].filter(
    ([, v]) => !v.startsWith("var(")
  );
  return [...tokens, ...palette];
}

function colorClass(
  prefix: "bg" | "text" | "border",
  value: string,
  ctx: ReverseContext
): Suggestion | null {
  if (isTransparent(value)) {
    return null;
  }
  const tokenMatch = nearestColor(value, Object.entries(ctx.profile.colors));
  if (tokenMatch && tokenMatch.distance <= SAME_COLOR) {
    return {
      className: `${prefix}-${tokenMatch.name}`,
      fit: "exact",
      property: "color",
    };
  }
  const match = nearestColor(value, colorCandidates(ctx));
  if (match && match.distance <= SAME_COLOR) {
    return {
      className: `${prefix}-${match.name}`,
      fit: "exact",
      property: "color",
    };
  }
  if (match && match.distance <= NEAR_COLOR) {
    return {
      className: `${prefix}-${match.name}`,
      fit: "near",
      property: "color",
    };
  }
  const hex = toHex(value);
  return hex
    ? { className: `${prefix}-[${hex}]`, fit: "arbitrary", property: "color" }
    : null;
}

function typeClasses(input: ComputedInput, ctx: ReverseContext): Suggestion[] {
  const root = ctx.rootFontSize ?? 16;
  const out: Suggestion[] = [];
  let sizeName: string | null = null;
  let defaultLeading: number | null = null;

  for (const [name, { size, lineHeight }] of ctx.theme.fontSizes) {
    const px = parseLength(size, root);
    if (px !== null && Math.abs(px - input.fontSize) < 0.5) {
      sizeName = name;
      defaultLeading = lineHeight ? evalRatio(lineHeight) * px : null;
      break;
    }
  }
  out.push(
    sizeName
      ? { className: `text-${sizeName}`, fit: "exact", property: "type" }
      : {
          className: `text-[${round(input.fontSize)}px]`,
          fit: "arbitrary",
          property: "type",
        }
  );

  if (
    input.lineHeight !== null &&
    !(
      defaultLeading !== null &&
      Math.abs(defaultLeading - input.lineHeight) < 0.5
    )
  ) {
    out.push(leadingClass(input.lineHeight, input.fontSize, ctx));
  }

  for (const [name, weight] of ctx.theme.fontWeights) {
    if (weight === input.fontWeight && weight !== "400") {
      out.push({ className: `font-${name}`, fit: "exact", property: "type" });
      break;
    }
  }
  return out;
}

const CALC_RATIO = /calc\(\s*(?<a>[\d.]+)\s*\/\s*(?<b>[\d.]+)\s*\)/u;
const HEIGHT_PREFIX = /^h-/u;

/** Evaluates theme line heights such as "1.5" or "calc(1.25 / 0.875)". */
function evalRatio(value: string): number {
  const calc = CALC_RATIO.exec(value)?.groups;
  if (calc) {
    return Number(calc.a) / Number(calc.b);
  }
  return Number(value);
}

function leadingClass(
  lineHeight: number,
  fontSize: number,
  ctx: ReverseContext
): Suggestion {
  const ratio = lineHeight / fontSize;
  for (const [name, value] of ctx.theme.leadings) {
    if (Math.abs(evalRatio(value) - ratio) < 0.01) {
      return { className: `leading-${name}`, fit: "exact", property: "type" };
    }
  }
  const match = spacingClass("h", lineHeight);
  return match.onScale
    ? {
        className: match.className.replace(HEIGHT_PREFIX, "leading-"),
        fit: "exact",
        property: "type",
      }
    : {
        className: `leading-[${round(lineHeight)}px]`,
        fit: "arbitrary",
        property: "type",
      };
}

function radiusClass(px: number, ctx: ReverseContext): Suggestion | null {
  if (px <= 0) {
    return null;
  }
  if (px >= 999) {
    return { className: "rounded-full", fit: "exact", property: "border" };
  }
  if (ctx.profile.radiusPx !== null) {
    for (const [step, offset] of Object.entries(SHADCN_RADIUS_STEPS)) {
      if (Math.abs(ctx.profile.radiusPx + offset - px) < 0.5) {
        return {
          className: `rounded-${step}`,
          fit: "exact",
          property: "border",
        };
      }
    }
  }
  const root = ctx.rootFontSize ?? 16;
  for (const [name, value] of ctx.theme.radii) {
    const r = parseLength(value, root);
    if (r !== null && Math.abs(r - px) < 0.5) {
      return { className: `rounded-${name}`, fit: "exact", property: "border" };
    }
  }
  return {
    className: `rounded-[${round(px)}px]`,
    fit: "arbitrary",
    property: "border",
  };
}

/** Suggests Tailwind classes that reproduce an element's computed styles. */
export function suggestClasses(
  input: ComputedInput,
  ctx: ReverseContext
): Suggestion[] {
  const out: Suggestion[] = [
    ...layoutClasses(input),
    ...edgeClasses(input.padding, "p"),
    ...edgeClasses(input.margin, "m"),
  ];
  out.push(...typeClasses(input, ctx));

  const text = colorClass("text", input.color, ctx);
  const bg = colorClass("bg", input.backgroundColor, ctx);
  if (bg) {
    out.push(bg);
  }
  if (text) {
    out.push(text);
  }

  const radius = radiusClass(input.borderRadius, ctx);
  if (radius) {
    out.push(radius);
  }
  if (input.borderWidth > 0) {
    out.push({
      className:
        input.borderWidth === 1
          ? "border"
          : `border-[${round(input.borderWidth)}px]`,
      fit: input.borderWidth === 1 ? "exact" : "arbitrary",
      property: "border",
    });
    const borderColor = colorClass("border", input.borderColor, ctx);
    if (borderColor) {
      out.push(borderColor);
    }
  }
  return out;
}
