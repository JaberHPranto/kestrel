import type { TailwindEngine } from "@kestrel/tw-engine";

const COLOR_DECL =
  /(?:^|[\s;{])(?:background-color|color|border-color|fill|stroke|outline-color|text-decoration-color):\s*(?<value>[^;]+);/u;
const SPACING_CALC = /calc\(0\.25rem \* (?<n>-?[\d.]+)\)/gu;
const VAR_REF = /^var\(--(?<name>[\w-]+)\)$/u;
const COLOR_PREFIX = /^color-/u;
const FIRST_DECL = /\{\s*(?<prop>[\w-]+):\s*(?<value>[^;]+);/u;

/** A swatch color for a color utility, resolving page tokens through the engine's profile. */
export function swatchFor(engine: TailwindEngine, css: string): string | null {
  const value = COLOR_DECL.exec(css)?.groups?.value?.trim();
  if (!value) {
    return null;
  }
  const token = VAR_REF.exec(value)?.groups?.name;
  if (token) {
    // shadcn tokens come from the page; theme colors (--color-brand) from the engine's scales.
    return (
      engine.profile.colors[token] ??
      engine.theme.colors.get(token.replace(COLOR_PREFIX, "")) ??
      null
    );
  }
  return value.startsWith("var(") ? null : value;
}

/** A short, readable value for a class, e.g. "padding 24px". */
export function describeCss(css: string): string | null {
  const groups = FIRST_DECL.exec(css)?.groups;
  if (!groups) {
    return null;
  }
  const value = (groups.value ?? "")
    .replace(SPACING_CALC, (_, n: string) => `${Number(n) * 4}px`)
    .trim();
  const short = value.length > 28 ? `${value.slice(0, 27)}…` : value;
  return `${groups.prop} ${short}`;
}
