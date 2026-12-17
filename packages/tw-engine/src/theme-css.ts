/**
 * Pulls the parts of a project's own stylesheet (usually globals.css) that define Tailwind
 * classes: `@theme` blocks and `@custom-variant` rules. Everything else (resets, :root values,
 * component styles) is left out: the page already has it, and the engine only needs the theme.
 */

const COMMENT = /\/\*[\s\S]*?\*\//gu;
const KEPT_AT_RULE = /^@(?:theme|custom-variant)\b/u;
const THEME_AT_RULE = /^@theme\b/u;
const DECLARATION = /(?:^|[;{\s])--[\w-]+\s*:/gu;

/** Index of the quote that closes the string starting at `start`. */
function endOfString(css: string, start: number): number {
  const quote = css.charAt(start);
  let i = start + 1;
  while (i < css.length) {
    const char = css.charAt(i);
    if (char === "\\") {
      i += 2;
    } else if (char === quote) {
      return i;
    } else {
      i += 1;
    }
  }
  return css.length - 1;
}

/** Splits CSS into its top-level statements: `@import "x";` or `selector { ... }`. */
function topLevelStatements(css: string): string[] {
  const statements: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    const char = css.charAt(i);
    if (char === '"' || char === "'") {
      i = endOfString(css, i);
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth = Math.max(0, depth - 1);
    }
    const closesBlock = char === "}" && depth === 0;
    const endsStatement = char === ";" && depth === 0;
    if (closesBlock || endsStatement) {
      statements.push(css.slice(start, i + 1));
      start = i + 1;
    }
  }
  return statements;
}

export interface ExtractedTheme {
  /** The `@theme` and `@custom-variant` rules, ready to add to the engine's input. */
  css: string;
  /** How many theme variables the `@theme` blocks declare. */
  tokens: number;
}

/** Extracts the Tailwind theme from a stylesheet's text. Returns empty css when there is none. */
export function extractThemeCss(source: string): ExtractedTheme {
  const kept = topLevelStatements(source.replace(COMMENT, ""))
    .map((statement) => statement.trim())
    .filter((statement) => KEPT_AT_RULE.test(statement));
  const tokens = kept
    .filter((statement) => THEME_AT_RULE.test(statement))
    .reduce(
      (total, statement) =>
        total +
        (statement.slice(statement.indexOf("{")).match(DECLARATION)?.length ??
          0),
      0
    );
  return { css: kept.join("\n"), tokens };
}
