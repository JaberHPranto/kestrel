import { converter, formatHex, parse } from "culori";

const toOklab = converter("oklab");

export interface ColorMatch {
  /** Euclidean distance in OKLab. Under ~0.01 is indistinguishable; over ~0.04 is clearly different. */
  distance: number;
  name: string;
}

/** Distance below which two colors count as the same. */
export const SAME_COLOR = 0.012;
/** Distance up to which the nearest palette color is still a reasonable suggestion. */
export const NEAR_COLOR = 0.04;

function lab(value: string) {
  const parsed = parse(value);
  if (!parsed) {
    return null;
  }
  const c = toOklab(parsed);
  return { l: c.l, a: c.a ?? 0, b: c.b ?? 0, alpha: parsed.alpha ?? 1 };
}

export function isTransparent(value: string): boolean {
  const c = lab(value);
  return c === null || c.alpha === 0;
}

/** The candidate closest to `value`. Candidates whose value can't be parsed (such as var()) are skipped. */
export function nearestColor(
  value: string,
  candidates: Iterable<[string, string]>
): ColorMatch | null {
  const target = lab(value);
  if (!target) {
    return null;
  }
  let best: ColorMatch | null = null;
  for (const [name, candidate] of candidates) {
    const c = lab(candidate);
    if (!c || Math.abs(c.alpha - target.alpha) > 0.01) {
      continue;
    }
    const distance = Math.hypot(c.l - target.l, c.a - target.a, c.b - target.b);
    if (!best || distance < best.distance) {
      best = { name, distance };
    }
  }
  return best;
}

/** Hex for arbitrary values, e.g. bg-[#1d2026]. */
export function toHex(value: string): string | null {
  const parsed = parse(value);
  return parsed ? formatHex(parsed) : null;
}
