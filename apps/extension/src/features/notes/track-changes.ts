import { currentPage, syncChange } from "../../lib/notes-store";
import { captureTarget } from "./capture";

/** Long enough that a handle drag writes once, after it settles. */
const SETTLE_MS = 400;
const timers = new Map<Element, ReturnType<typeof setTimeout>>();

/**
 * Records that an element's classes changed (a class edit, a drag, a reset), so the notes carry
 * the change to Claude Code. Rapid changes to the same element are written once.
 */
export function trackChange(el: Element) {
  const pending = timers.get(el);
  if (pending) {
    clearTimeout(pending);
  }
  timers.set(
    el,
    setTimeout(() => {
      timers.delete(el);
      if (el.isConnected) {
        syncChange(currentPage(), captureTarget(el)).catch(() => undefined);
      }
    }, SETTLE_MS)
  );
}
