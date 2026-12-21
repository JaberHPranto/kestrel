import type { Dock } from "./use-toolbar-dock";

const GAP = 8;
const EDGE = 12;
/** Room the toolbar and its hint take at their edge of the viewport. */
const TOOLBAR_ROOM = 130;

/**
 * Where a card about an element goes: below it when there's room, else above it. Always inside
 * the viewport and clear of the toolbar, whichever edge it's docked to.
 */
export function placeNear(
  el: Element,
  size: { height: number; width: number },
  dock: Dock
) {
  const rect = el.getBoundingClientRect();
  const minTop = dock === "top" ? TOOLBAR_ROOM : EDGE;
  const maxBottom =
    window.innerHeight - (dock === "bottom" ? TOOLBAR_ROOM : EDGE);
  const fitsBelow = rect.bottom + GAP + size.height <= maxBottom;
  const wanted = fitsBelow ? rect.bottom + GAP : rect.top - GAP - size.height;
  return {
    top: Math.max(minTop, Math.min(wanted, maxBottom - size.height)),
    left: Math.min(
      Math.max(EDGE, rect.left),
      window.innerWidth - size.width - EDGE
    ),
  };
}

/**
 * Where a card goes so it never covers its element: below, above, right or left of it, the
 * first side with room. When none has room (a huge element), it goes inside the viewport on the
 * side with the most space.
 */
export function placeBeside(
  el: Element,
  size: { height: number; width: number },
  dock: Dock
) {
  const rect = el.getBoundingClientRect();
  const minTop = dock === "top" ? TOOLBAR_ROOM : EDGE;
  const maxBottom =
    window.innerHeight - (dock === "bottom" ? TOOLBAR_ROOM : EDGE);
  const maxRight = window.innerWidth - EDGE;
  const clampTop = (top: number) =>
    Math.max(minTop, Math.min(top, maxBottom - size.height));
  const clampLeft = (left: number) =>
    Math.max(EDGE, Math.min(left, maxRight - size.width));

  if (rect.bottom + GAP + size.height <= maxBottom) {
    return { top: rect.bottom + GAP, left: clampLeft(rect.left) };
  }
  if (rect.top - GAP - size.height >= minTop) {
    return { top: rect.top - GAP - size.height, left: clampLeft(rect.left) };
  }
  if (rect.right + GAP + size.width <= maxRight) {
    return { top: clampTop(rect.top), left: rect.right + GAP };
  }
  if (rect.left - GAP - size.width >= EDGE) {
    return { top: clampTop(rect.top), left: rect.left - GAP - size.width };
  }
  // Bigger than the room around it: sit in the corner farthest from its middle.
  const roomRight = maxRight - rect.right;
  const roomLeft = rect.left - EDGE;
  return {
    top: clampTop(rect.top),
    left: roomRight >= roomLeft ? maxRight - size.width : EDGE,
  };
}
