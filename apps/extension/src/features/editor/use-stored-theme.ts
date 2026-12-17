import { extractThemeCss } from "@kestrel/tw-engine";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";

/** The theme rules a user imported for one site, kept in the browser's local storage. */
export interface StoredTheme {
  css: string;
  tokens: number;
}

const keyFor = (page: string) => {
  try {
    return `kestrel:theme:${new URL(page).origin}`;
  } catch {
    return `kestrel:theme:${page}`;
  }
};

/**
 * The imported theme for the page's site. `ready` turns true once storage has answered, so the
 * engine isn't built twice.
 */
export function useStoredTheme(page: string) {
  const key = keyFor(page);
  const [state, setState] = useState<{
    key: string;
    theme: StoredTheme | null;
  } | null>(null);

  useEffect(() => {
    let live = true;
    browser.storage.local
      .get(key)
      .then((found) => {
        if (live) {
          const value = found[key] as StoredTheme | undefined;
          setState({ key, theme: value ?? null });
        }
      })
      .catch(() => {
        if (live) {
          setState({ key, theme: null });
        }
      });
    return () => {
      live = false;
    };
  }, [key]);

  /** Reads the theme out of a stylesheet's text and keeps it. Returns false when it has none. */
  const save = useCallback(
    async (source: string) => {
      const { css, tokens } = extractThemeCss(source);
      if (!css) {
        return false;
      }
      const theme: StoredTheme = { css, tokens };
      await browser.storage.local.set({ [key]: theme });
      setState({ key, theme });
      return true;
    },
    [key]
  );

  const clear = useCallback(async () => {
    await browser.storage.local.remove(key);
    setState({ key, theme: null });
  }, [key]);

  const ready = state?.key === key;
  return { ready, theme: ready ? state.theme : null, save, clear };
}
