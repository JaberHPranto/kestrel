import type { Edges, Rect } from "./types";

export const right = (r: Rect) => r.x + r.width;
export const bottom = (r: Rect) => r.y + r.height;
export const centerX = (r: Rect) => r.x + r.width / 2;
export const centerY = (r: Rect) => r.y + r.height / 2;

/** Grows a rect outward by edges. Negative edges shrink it; size never goes below zero. */
export function outset(r: Rect, e: Edges): Rect {
  return {
    x: r.x - e.left,
    y: r.y - e.top,
    width: Math.max(0, r.width + e.left + e.right),
    height: Math.max(0, r.height + e.top + e.bottom),
  };
}

/** Shrinks a rect inward by edges; size never goes below zero. */
export function inset(r: Rect, e: Edges): Rect {
  return {
    x: r.x + e.left,
    y: r.y + e.top,
    width: Math.max(0, r.width - e.left - e.right),
    height: Math.max(0, r.height - e.top - e.bottom),
  };
}

/** True when `inner` lies fully inside `outer` (edges may touch). */
export function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    right(inner) <= right(outer) &&
    bottom(inner) <= bottom(outer)
  );
}

export function toRect(r: Pick<DOMRect, "x" | "y" | "width" | "height">): Rect {
  return { x: r.x, y: r.y, width: r.width, height: r.height };
}
