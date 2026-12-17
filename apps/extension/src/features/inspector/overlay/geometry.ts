import type { Rect } from "@kestral/inspector-core";

/** The four strips between an outer and an inner rect (top, right, bottom, left), skipping empty ones. */
export function ringStrips(outer: Rect, inner: Rect): Rect[] {
  const strips: Rect[] = [
    { x: outer.x, y: outer.y, width: outer.width, height: inner.y - outer.y },
    {
      x: inner.x + inner.width,
      y: inner.y,
      width: outer.x + outer.width - (inner.x + inner.width),
      height: inner.height,
    },
    {
      x: outer.x,
      y: inner.y + inner.height,
      width: outer.width,
      height: outer.y + outer.height - (inner.y + inner.height),
    },
    { x: outer.x, y: inner.y, width: inner.x - outer.x, height: inner.height },
  ];
  return strips.filter((s) => s.width > 0.5 && s.height > 0.5);
}

export const px = (n: number) => `${Math.round(n * 10) / 10}`;

export const rectStyle = (r: Rect) => ({
  left: r.x,
  top: r.y,
  width: r.width,
  height: r.height,
});
