import type { Side, SpacingKind } from "@kestrel/tw-engine/spacing-edit";
import {
  setSpacingSide,
  spacingRule,
  spacingSideValue,
} from "@kestrel/tw-engine/spacing-edit";
import { trackChange } from "../notes/track-changes";
import {
  applyDraggedClasses,
  checkpoint,
  currentClassesOf,
} from "./page-editor";

/** A whole drag is one undo step: remember the element as it was when the drag began. */
export function beginDrag(el: Element) {
  checkpoint(el);
}

/** Tailwind's spacing unit on this page: 0.25rem, so a quarter of the root font size. */
export function spacingBase(): number {
  const root = Number.parseFloat(
    window.getComputedStyle(document.documentElement).fontSize
  );
  return (Number.isFinite(root) && root > 0 ? root : 16) / 4;
}

/**
 * Where a drag on this side starts. An auto margin (mx-auto) measures as whatever space is left
 * over, which is no useful starting point, so it starts from 0.
 */
export function dragStart(
  el: Element,
  kind: SpacingKind,
  side: Side,
  measured: number
): number {
  return spacingSideValue(currentClassesOf(el), kind, side) === "auto"
    ? 0
    : measured;
}

/**
 * Sets one side of the element's padding or margin to `px` by editing its classes, and returns
 * the class that now controls that side (for the drag label).
 */
export function dragSpacing(
  el: Element,
  kind: SpacingKind,
  side: Side,
  px: number
): string {
  const base = spacingBase();
  const before = currentClassesOf(el);
  const edit = setSpacingSide(before, kind, side, px, base);
  const rules = new Map<string, string>();
  for (const name of edit.classes) {
    if (!before.includes(name)) {
      const rule = spacingRule(name, base);
      if (rule) {
        rules.set(name, rule);
      }
    }
  }
  applyDraggedClasses(el, edit.classes, rules);
  trackChange(el);
  return edit.className;
}

/** Rounds a dragged value to the spacing scale, or to whole pixels while Shift is held. */
export function snapSpacing(px: number, free: boolean): number {
  const value = Math.max(0, px);
  if (free) {
    return Math.round(value);
  }
  return Math.round(value / spacingBase()) * spacingBase();
}
