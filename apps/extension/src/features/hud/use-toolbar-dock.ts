import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";

export type Dock = "top" | "bottom";

const KEY = "kestrel:toolbar-dock";

/**
 * Which edge of the page the toolbar sits on. Some sites keep a tab bar or chat button at the
 * bottom, so the choice is kept (for every site) once you switch it.
 */
export function useToolbarDock() {
  const [dock, setDock] = useState<Dock>("bottom");

  useEffect(() => {
    let live = true;
    browser.storage.local
      .get(KEY)
      .then((found) => {
        if (live && found[KEY] === "top") {
          setDock("top");
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const toggle = useCallback(() => {
    setDock((current) => {
      const next: Dock = current === "bottom" ? "top" : "bottom";
      browser.storage.local.set({ [KEY]: next }).catch(() => undefined);
      return next;
    });
  }, []);

  return { dock, toggle };
}
