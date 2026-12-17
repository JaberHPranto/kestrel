import { cssColorToHex } from "../../lib/css-color";

export type ColorRole = "text" | "background" | "border" | "icon";

export interface PageColor {
  count: number;
  hex: string;
  roles: ColorRole[];
}

export interface PageFont {
  count: number;
  family: string;
  /** Font sizes in px, smallest first. */
  sizes: number[];
  weights: string[];
}

export interface PageAnalysis {
  colors: PageColor[];
  fonts: PageFont[];
}

/** Enough to see a page's palette without freezing a huge one. */
const MAX_ELEMENTS = 5000;
const MAX_COLORS = 48;
const FIRST_FAMILY = /^\s*["']?(?<name>[^,"']+)/u;

function hasOwnText(el: Element): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      return true;
    }
  }
  return false;
}

function isVisible(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.visibility === "hidden" || style.display === "none") {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

type ColorTally = Map<string, { count: number; roles: Set<ColorRole> }>;
type FontTally = Map<
  string,
  { count: number; sizes: Set<number>; weights: Set<string> }
>;

function addColor(colors: ColorTally, value: string, role: ColorRole) {
  const hex = cssColorToHex(value);
  if (!hex) {
    return;
  }
  const entry = colors.get(hex) ?? { count: 0, roles: new Set<ColorRole>() };
  entry.count += 1;
  entry.roles.add(role);
  colors.set(hex, entry);
}

function addFont(fonts: FontTally, style: CSSStyleDeclaration) {
  const family = FIRST_FAMILY.exec(style.fontFamily)?.groups?.name ?? "";
  const font = fonts.get(family) ?? {
    count: 0,
    sizes: new Set<number>(),
    weights: new Set<string>(),
  };
  font.count += 1;
  font.sizes.add(Math.round(Number.parseFloat(style.fontSize) * 10) / 10);
  font.weights.add(style.fontWeight);
  fonts.set(family, font);
}

/** Tallies one element's background, border, icon and text colors, and its font. */
function tally(
  el: Element,
  style: CSSStyleDeclaration,
  colors: ColorTally,
  fonts: FontTally
) {
  addColor(colors, style.backgroundColor, "background");
  const bordered =
    Number.parseFloat(style.borderTopWidth) > 0 &&
    style.borderTopStyle !== "none";
  if (bordered) {
    addColor(colors, style.borderTopColor, "border");
  }
  if (el instanceof SVGElement) {
    for (const paint of [style.fill, style.stroke]) {
      if (paint && paint !== "none") {
        addColor(colors, paint, "icon");
      }
    }
  }
  if (hasOwnText(el)) {
    addColor(colors, style.color, "text");
    addFont(fonts, style);
  }
}

/**
 * Every color and font the page shows, counted by how many elements use them. Kestrel's own
 * HUD is skipped.
 */
export function analyzePage(host: Element | null): PageAnalysis {
  const colors: ColorTally = new Map();
  const fonts: FontTally = new Map();
  let seen = 0;
  for (const el of document.body.querySelectorAll("*")) {
    if (seen >= MAX_ELEMENTS) {
      break;
    }
    if (el === host || host?.contains(el)) {
      continue;
    }
    const style = window.getComputedStyle(el);
    if (isVisible(el, style)) {
      seen += 1;
      tally(el, style, colors, fonts);
    }
  }

  return {
    colors: [...colors]
      .map(([hex, { count, roles }]) => ({ hex, count, roles: [...roles] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, MAX_COLORS),
    fonts: [...fonts]
      .map(([family, { count, sizes, weights }]) => ({
        family,
        count,
        sizes: [...sizes].sort((a, b) => a - b),
        weights: [...weights].sort((a, b) => Number(a) - Number(b)),
      }))
      .sort((a, b) => b.count - a.count),
  };
}
