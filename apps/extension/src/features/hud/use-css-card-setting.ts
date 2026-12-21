import { useEffect } from "react";
import { browser } from "wxt/browser";
import { useInspectorStore } from "../inspector/store";

const KEY = "kestrel:hud:css-card";

/** Remembers whether the CSS card is on, across pages and sessions. */
export function useCssCardSetting() {
  useEffect(() => {
    let live = true;
    browser.storage.local
      .get(KEY)
      .then((found) => {
        if (live && typeof found[KEY] === "boolean") {
          useInspectorStore.setState({ showCss: found[KEY] });
        }
      })
      .catch(() => undefined);
    const unsubscribe = useInspectorStore.subscribe((state, before) => {
      if (state.showCss !== before.showCss) {
        browser.storage.local
          .set({ [KEY]: state.showCss })
          .catch(() => undefined);
      }
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, []);
}
