import { bottom, centerX, centerY, contains, right } from "./rect";
import type { Measurement, Rect } from "./types";

function line(
  axis: "x" | "y",
  from: number,
  to: number,
  at: number
): Measurement {
  return {
    axis,
    from,
    to,
    at,
    length: Math.round(Math.abs(to - from) * 100) / 100,
  };
}

/** Midpoint of the overlap of two ranges, or the midpoint of the first range when they don't overlap. */
function overlapMid(a0: number, a1: number, b0: number, b1: number): number {
  const lo = Math.max(a0, b0);
  const hi = Math.min(a1, b1);
  return lo <= hi ? (lo + hi) / 2 : (a0 + a1) / 2;
}

/** Which of two rects sits inside the other, if either does. */
function nestedPair(a: Rect, b: Rect): { inner: Rect; outer: Rect } | null {
  if (contains(b, a)) {
    return { inner: a, outer: b };
  }
  if (contains(a, b)) {
    return { inner: b, outer: a };
  }
  return null;
}

/**
 * Distances between a selected rect and a hovered rect, as Figma shows them with Alt held.
 * - One inside the other: the gap from each inner edge to the matching outer edge.
 * - Apart: the horizontal and/or vertical gap between the nearest edges.
 * Zero-length gaps are left out.
 */
export function measureBetween(a: Rect, b: Rect): Measurement[] {
  const result: Measurement[] = [];

  const nested = nestedPair(a, b);
  if (nested) {
    const { inner, outer } = nested;
    result.push(
      line("y", outer.y, inner.y, centerX(inner)),
      line("x", right(inner), right(outer), centerY(inner)),
      line("y", bottom(inner), bottom(outer), centerX(inner)),
      line("x", outer.x, inner.x, centerY(inner))
    );
    return result.filter((m) => m.length > 0);
  }

  const ay = overlapMid(a.y, bottom(a), b.y, bottom(b));
  if (right(a) <= b.x) {
    result.push(line("x", right(a), b.x, ay));
  } else if (right(b) <= a.x) {
    result.push(line("x", right(b), a.x, ay));
  }

  const ax = overlapMid(a.x, right(a), b.x, right(b));
  if (bottom(a) <= b.y) {
    result.push(line("y", bottom(a), b.y, ax));
  } else if (bottom(b) <= a.y) {
    result.push(line("y", bottom(b), a.y, ax));
  }

  return result.filter((m) => m.length > 0);
}
