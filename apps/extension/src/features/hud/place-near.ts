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
