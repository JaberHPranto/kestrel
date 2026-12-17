import { describeElement, measureElement } from "@kestral/inspector-core";
import type { ElementSnapshot } from "../../lib/snapshot";

/** Reads everything the side panel needs about one element. */
export function buildSnapshot(el: Element): ElementSnapshot {
  const style = window.getComputedStyle(el);
  return {
    description: describeElement(el),
    box: measureElement(el),
    styles: {
      display: style.display,
      position: style.position,
      gap: style.gap,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      fontWeight: style.fontWeight,
      color: style.color,
      backgroundColor: style.backgroundColor,
      borderRadius: style.borderRadius,
    },
    page: `${location.origin}${location.pathname}`,
    capturedAt: Date.now(),
  };
}
