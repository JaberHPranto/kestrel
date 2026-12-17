import { __unstable__loadDesignSystem, compile } from "tailwindcss";
import type { TokenProfile } from "./tokens";
import { EMPTY_PROFILE, tokenThemeCss } from "./tokens";

/** The two stylesheets the engine needs, passed in so this package works in Node and in the browser. */
export interface TailwindSources {
  /** Contents of tailwindcss/theme.css */
  theme: string;
  /** Contents of tailwindcss/utilities.css */
  utilities: string;
}

export interface ThemeScales {
  /** Name → CSS color value, e.g. "red-500" → "oklch(63.7% 0.237 25.331)". Tokens use var(). */
  colors: Map<string, string>;
  /** Name → [font size in rem, default line height as a ratio or calc()]. */
  fontSizes: Map<string, { size: string; lineHeight: string | undefined }>;
  fontWeights: Map<string, string>;
  /** Named line heights, e.g. "tight" → "1.25". */
  leadings: Map<string, string>;
  radii: Map<string, string>;
}

export interface TailwindEngine {
  /**
   * CSS for a set of classes, ready to inject into a page: values are inlined (no theme variables)
   * and the rules are unlayered, so they win over the page's own layered utilities.
   */
  build: (classes: string[]) => string;
  /** Every utility class name the design system knows, without variants. */
  classNames: () => string[];
  /** CSS for one class, or null when it isn't a valid Tailwind class. */
  cssFor: (className: string) => string | null;
  profile: TokenProfile;
  theme: ThemeScales;
}

/** The license banner Tailwind prepends to its output. */
const BANNER = /^\/\*![^*]*\*\/\s*/u;

function input(profile: TokenProfile): string {
  return [
    '@import "tailwindcss/theme.css" theme(reference inline);',
    '@import "tailwindcss/utilities.css";',
    tokenThemeCss(profile),
    // The project's own theme comes last, so its values win over the detected ones.
    profile.themeCss ?? "",
  ].join("\n");
}

function namespace(
  ds: Awaited<ReturnType<typeof __unstable__loadDesignSystem>>,
  ns: string
): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of ds.theme.namespace(ns)) {
    if (key !== null && value !== undefined) {
      result.set(key, value);
    }
  }
  return result;
}

export async function createTailwindEngine(
  sources: TailwindSources,
  profile: TokenProfile = EMPTY_PROFILE
): Promise<TailwindEngine> {
  const sheets: Record<string, string> = {
    "tailwindcss/theme.css": sources.theme,
    "tailwindcss/utilities.css": sources.utilities,
  };
  const loadStylesheet = (id: string) => {
    const content = sheets[id];
    if (content === undefined) {
      return Promise.reject(
        new Error(`Kestrel's Tailwind engine can't load "${id}"`)
      );
    }
    return Promise.resolve({ path: id, base: "/", content });
  };
  const css = input(profile);
  const [ds, compiler] = await Promise.all([
    __unstable__loadDesignSystem(css, { loadStylesheet }),
    compile(css, { loadStylesheet }),
  ]);

  const text = namespace(ds, "--text");
  const fontSizes = new Map<
    string,
    { size: string; lineHeight: string | undefined }
  >();
  for (const [key, size] of text) {
    if (!key.includes("--")) {
      fontSizes.set(key, { size, lineHeight: text.get(`${key}--line-height`) });
    }
  }

  let names: string[] | null = null;
  const cache = new Map<string, string | null>();

  return {
    profile,
    theme: {
      colors: namespace(ds, "--color"),
      fontSizes,
      fontWeights: namespace(ds, "--font-weight"),
      leadings: namespace(ds, "--leading"),
      radii: namespace(ds, "--radius"),
    },
    classNames() {
      names ??= ds.getClassList().map(([name]) => name);
      return names;
    },
    cssFor(className) {
      if (!cache.has(className)) {
        cache.set(className, ds.candidatesToCss([className])[0] ?? null);
      }
      return cache.get(className) ?? null;
    },
    build(classes) {
      return compiler.build(classes).replace(BANNER, "");
    },
  };
}
