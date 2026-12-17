/**
 * shadcn/ui keeps its design tokens as CSS variables on :root (and .dark), and maps them into
 * Tailwind with `@theme inline`. Kestrel detects which of them a page defines and rebuilds that
 * mapping, so classes like `bg-primary` compile against the page's own values.
 */
export const SHADCN_COLOR_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const;

/** shadcn derives four radius steps from one --radius value. Offsets in px from --radius. */
export const SHADCN_RADIUS_STEPS = { sm: -4, md: -2, lg: 0, xl: 4 } as const;

/** The tokens a page defines, with the values it resolves them to. */
export interface TokenProfile {
  /** Token name (without --) → its CSS color value, e.g. "primary" → "oklch(0.205 0 0)". */
  colors: Record<string, string>;
  /** Value of --radius in px, or null when the page doesn't define it. */
  radiusPx: number | null;
  /** `@theme` rules from the project's own stylesheet, when the user imported it. */
  themeCss?: string;
}

export const EMPTY_PROFILE: TokenProfile = { colors: {}, radiusPx: null };

type ReadVar = (name: string) => string;

/** Builds a profile by reading custom properties, e.g. from getComputedStyle(document.documentElement). */
export function readTokenProfile(read: ReadVar): TokenProfile {
  const colors: Record<string, string> = {};
  for (const token of SHADCN_COLOR_TOKENS) {
    const value = read(`--${token}`).trim();
    if (value) {
      colors[token] = value;
    }
  }
  const radius = read("--radius").trim();
  return { colors, radiusPx: radius ? parseLength(radius) : null };
}

const LENGTH = /^(?<n>-?[\d.]+)(?<unit>px|rem)?$/u;

/** Parses "0.625rem" or "10px" to px (16px per rem). Unknown units give null. */
export function parseLength(value: string, rootFontSize = 16): number | null {
  const groups = LENGTH.exec(value.trim())?.groups;
  if (!groups) {
    return null;
  }
  const n = Number(groups.n);
  return groups.unit === "rem" ? n * rootFontSize : n;
}

/** The `@theme inline` block that maps a page's tokens into Tailwind utilities. */
export function tokenThemeCss(profile: TokenProfile): string {
  const lines = Object.keys(profile.colors).map(
    (name) => `  --color-${name}: var(--${name});`
  );
  if (profile.radiusPx !== null) {
    for (const [step, offset] of Object.entries(SHADCN_RADIUS_STEPS)) {
      const value =
        offset === 0
          ? "var(--radius)"
          : `calc(var(--radius) ${offset < 0 ? "-" : "+"} ${Math.abs(offset)}px)`;
      lines.push(`  --radius-${step}: ${value};`);
    }
  }
  return lines.length > 0 ? `@theme inline {\n${lines.join("\n")}\n}` : "";
}
