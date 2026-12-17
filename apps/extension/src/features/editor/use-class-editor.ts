import type { TailwindEngine } from "@kestrel/tw-engine";
import { useCallback, useMemo, useState } from "react";
import { sendMessage } from "../../lib/messaging";
import type { ElementSnapshot } from "../../lib/snapshot";

export type ChipStatus = "original" | "added" | "off" | "invalid";

export interface Chip {
  name: string;
  status: ChipStatus;
}

/**
 * Class editing for the selected element. The page holds the truth (the element's class
 * attribute); this hook only remembers which classes were switched off so they can come back.
 */
export function useClassEditor(
  snapshot: ElementSnapshot,
  engine: TailwindEngine | null,
  tabId: number | null
) {
  const key = `${snapshot.page}|${snapshot.description.selector}`;
  // Switched-off classes belong to one element; selecting another starts fresh.
  const [offState, setOffState] = useState<{ key: string; names: string[] }>({
    key,
    names: [],
  });
  const off = offState.key === key ? offState.names : [];
  const setOff = useCallback(
    (update: (names: string[]) => string[]) =>
      setOffState((prev) => ({
        key,
        names: update(prev.key === key ? prev.names : []),
      })),
    [key]
  );

  const applied = snapshot.description.classes;
  const original = snapshot.originalClasses;

  const chips = useMemo<Chip[]>(() => {
    const order = [...new Set([...original, ...applied, ...off])];
    return order
      .filter((name) => applied.includes(name) || off.includes(name))
      .map((name) => {
        if (!applied.includes(name)) {
          return { name, status: "off" };
        }
        if (original.includes(name)) {
          return { name, status: "original" };
        }
        return {
          name,
          status: engine && engine.cssFor(name) === null ? "invalid" : "added",
        };
      });
  }, [applied, original, off, engine]);

  const commit = useCallback(
    (next: string[]) => {
      if (tabId === null || !engine) {
        return;
      }
      // The page already styles its own classes; only new ones need CSS.
      const fresh = next.filter(
        (name) => !original.includes(name) && engine.cssFor(name) !== null
      );
      const css = fresh.length > 0 ? engine.build(fresh) : "";
      sendMessage("editor:apply", { classes: next, css }, tabId).catch(
        () => undefined
      );
    },
    [engine, original, tabId]
  );

  const add = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean || applied.includes(clean)) {
        return;
      }
      setOff((list) => list.filter((n) => n !== clean));
      commit([...applied, clean]);
    },
    [applied, commit, setOff]
  );

  const remove = useCallback(
    (name: string) => {
      setOff((list) => list.filter((n) => n !== name));
      if (applied.includes(name)) {
        commit(applied.filter((n) => n !== name));
      }
    },
    [applied, commit, setOff]
  );

  const toggle = useCallback(
    (name: string) => {
      if (applied.includes(name)) {
        setOff((list) => [...list, name]);
        commit(applied.filter((n) => n !== name));
        return;
      }
      setOff((list) => list.filter((n) => n !== name));
      // Put it back where it was in the chip order.
      const order = chips.map((c) => c.name);
      commit(order.filter((n) => n === name || applied.includes(n)));
    },
    [applied, chips, commit, setOff]
  );

  /** Swaps one class for another in the same place, e.g. gap-3 for gap-4. */
  const replace = useCallback(
    (from: string, to: string) => {
      if (!applied.includes(from) || from === to) {
        return;
      }
      setOff((list) => list.filter((n) => n !== to));
      commit(
        applied
          .map((n) => (n === from ? to : n))
          .filter((n, i, list) => list.indexOf(n) === i)
      );
    },
    [applied, commit, setOff]
  );

  const reset = useCallback(() => {
    setOff(() => []);
    if (tabId !== null) {
      sendMessage("editor:reset", undefined, tabId).catch(() => undefined);
    }
  }, [setOff, tabId]);

  const changed = applied.join(" ") !== original.join(" ");
  const diff = changed ? `- ${original.join(" ")}\n+ ${applied.join(" ")}` : "";

  return {
    chips,
    applied,
    original,
    changed,
    diff,
    add,
    remove,
    toggle,
    replace,
    reset,
    /** Sets the whole class list at once, e.g. after a type setting changes. */
    setClasses: commit,
  };
}
