import type { CritiqueFix } from "@kestrel/inspector-core";
import type { TailwindEngine } from "@kestrel/tw-engine";
import { useCallback } from "react";
import { sendMessage } from "../../lib/messaging";
import type { CollectedArea } from "./collect";

export const GONE =
  "That element isn't on the page anymore. Ask again to point at the current page.";

/** "Suggested: remove `h-10`, add `h-11`." for a note about a fix that wasn't tried. */
export function suggestedChange(fix: CritiqueFix): string {
  const change = [
    fix.remove.length ? `remove \`${fix.remove.join(" ")}\`` : "",
    fix.add.length ? `add \`${fix.add.join(" ")}\`` : "",
  ].filter(Boolean);
  return `Suggested: ${change.join(", ")}.`;
}

/** The classes after a fix: removed ones gone, buildable new ones added at the end. */
export function withFix(
  before: readonly string[],
  fix: CritiqueFix,
  isBuildable: (name: string) => boolean
): string[] {
  const added = fix.add.filter((c) => isBuildable(c) && !before.includes(c));
  return [...before.filter((c) => !fix.remove.includes(c)), ...added];
}

/**
 * What the AI views do on the page with the elements of one collected area: point at one, set
 * its classes (built with the page's own Tailwind), and leave a note on it.
 * `onGone` hears about elements the page has replaced since.
 */
export function usePageFixes(
  tabId: number | null,
  area: CollectedArea | null,
  engine: TailwindEngine | null,
  onGone: () => void
) {
  const isBuildable = useCallback(
    (name: string) => (engine ? engine.cssFor(name) !== null : false),
    [engine]
  );

  /** CSS for every class the page didn't ship, since an element's injected CSS is replaced whole. */
  const cssFor = useCallback(
    (ref: string, classes: string[]) => {
      if (!engine) {
        return "";
      }
      const shipped = area?.originalClasses[ref] ?? [];
      const fresh = classes.filter(
        (c) => !shipped.includes(c) && engine.cssFor(c) !== null
      );
      return fresh.length ? engine.build(fresh) : "";
    },
    [area, engine]
  );

  const apply = useCallback(
    async (ref: string, classes: string[]) => {
      if (tabId === null) {
        return false;
      }
      const ok = await sendMessage(
        "critique:apply",
        { ref, classes, css: cssFor(ref, classes) },
        tabId
      ).catch(() => false);
      if (!ok) {
        onGone();
      }
      return ok;
    },
    [cssFor, onGone, tabId]
  );

  const reveal = useCallback(
    (ref: string) => {
      if (tabId === null) {
        return;
      }
      sendMessage("critique:reveal", { ref }, tabId)
        .then((ok) => {
          if (!ok) {
            onGone();
          }
        })
        .catch(onGone);
    },
    [onGone, tabId]
  );

  const note = useCallback(
    async (ref: string, text: string) => {
      if (tabId === null) {
        return false;
      }
      const ok = await sendMessage("critique:note", { ref, text }, tabId).catch(
        () => false
      );
      if (!ok) {
        onGone();
      }
      return ok;
    },
    [onGone, tabId]
  );

  return { apply, isBuildable, note, reveal };
}
