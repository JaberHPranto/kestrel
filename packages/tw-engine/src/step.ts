/**
 * Moves a class one step along its scale: gap-3 → gap-4, text-xs → text-sm, bg-red-500 →
 * bg-red-600, md:p-4 → md:p-5. The steps come from the engine's class list, so only classes that
 * exist are offered.
 */

const NAMED_SCALES: readonly (readonly string[])[] = [
  [
    "3xs",
    "2xs",
    "xs",
    "sm",
    "base",
    "md",
    "lg",
    "xl",
    "2xl",
    "3xl",
    "4xl",
    "5xl",
    "6xl",
    "7xl",
    "8xl",
    "9xl",
  ],
  [
    "thin",
    "extralight",
    "light",
    "normal",
    "medium",
    "semibold",
    "bold",
    "extrabold",
    "black",
  ],
  ["tighter", "tight", "normal", "wide", "wider", "widest"],
  ["none", "tight", "snug", "normal", "relaxed", "loose"],
];

const CLASS_PARTS = /^(?<root>[a-z][\w-]*?)-(?<value>[^-]+)$/u;
const NUMBER = /^\d+(?:\.\d+)?$/u;

function numericRank(value: string): number | null {
  if (value === "px") {
    return 0.25;
  }
  return NUMBER.test(value) ? Number(value) : null;
}

interface Parsed {
  negative: boolean;
  root: string;
  value: string;
  variant: string;
}

function parse(name: string): Parsed | null {
  // Arbitrary values and important markers have no scale to step along.
  if (name.includes("[") || name.includes("!")) {
    return null;
  }
  const colon = name.lastIndexOf(":");
  const variant = name.slice(0, colon + 1);
  let body = name.slice(colon + 1);
  const negative = body.startsWith("-");
  if (negative) {
    body = body.slice(1);
  }
  const groups = CLASS_PARTS.exec(body)?.groups;
  if (!(groups?.root && groups.value)) {
    return null;
  }
  return { variant, negative, root: groups.root, value: groups.value };
}

/** The values the class list has for `root`, ranked, in the same kind of scale as `current`. */
function scaleFor(
  root: string,
  current: string,
  classNames: readonly string[]
): { rank: (value: string) => number | null; values: string[] } | null {
  const named = NAMED_SCALES.find((scale) => scale.includes(current));
  const rank = named
    ? (value: string) => {
        const i = named.indexOf(value);
        return i === -1 ? null : i;
      }
    : numericRank;
  if (rank(current) === null) {
    return null;
  }
  const prefix = `${root}-`;
  const values = new Set<string>();
  for (const name of classNames) {
    if (name.startsWith(prefix)) {
      const value = name.slice(prefix.length);
      if (!value.includes("-") && rank(value) !== null) {
        values.add(value);
      }
    }
  }
  const sorted = [...values].sort((a, b) => (rank(a) ?? 0) - (rank(b) ?? 0));
  return { rank, values: sorted };
}

/** The next class up (+1) or down (-1) the scale, or null at either end or for classes without one. */
export function stepClass(
  name: string,
  direction: 1 | -1,
  classNames: readonly string[]
): string | null {
  const parsed = parse(name);
  if (!parsed) {
    return null;
  }
  const scale = scaleFor(parsed.root, parsed.value, classNames);
  if (!scale) {
    return null;
  }
  const currentRank = scale.rank(parsed.value) ?? 0;
  // From a whole value, step through whole values (gap-3 → gap-4); half steps and px only
  // come up when you start from one.
  const whole = Number.isInteger(currentRank) && parsed.value !== "px";
  const usable = scale.values.filter(
    (v) => !whole || (v !== "px" && Number.isInteger(scale.rank(v)))
  );
  const candidates =
    direction === 1
      ? usable.filter((v) => (scale.rank(v) ?? 0) > currentRank)
      : usable.filter((v) => (scale.rank(v) ?? 0) < currentRank);
  const next = direction === 1 ? candidates[0] : candidates.at(-1);
  if (next === undefined) {
    return null;
  }
  return `${parsed.variant}${parsed.negative ? "-" : ""}${parsed.root}-${next}`;
}
