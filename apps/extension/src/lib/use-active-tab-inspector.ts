import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import type { InspectorState } from "./messaging";
import { onMessage, sendMessage } from "./messaging";

export type ActivationProblem = "needs-gesture" | "restricted-page" | null;

/** Errors Chrome gives for pages no extension may script (browser pages, the Web Store). */
const RESTRICTED_PAGE_ERROR =
  /cannot be scripted|chrome:\/\/|extensions gallery|Cannot access/iu;

const OFF: InspectorState = {
  canUndo: false,
  enabled: false,
  page: null,
  selection: null,
};

async function activeTabId(): Promise<number | null> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

/**
 * Follows the inspector in one tab and lets an extension page toggle it: the tab given, or the
 * current window's active tab when none is.
 */
export function useActiveTabInspector(fixedTabId: number | null = null) {
  const [tabId, setTabId] = useState<number | null>(null);
  const [state, setState] = useState<InspectorState>(OFF);
  const [problem, setProblem] = useState<ActivationProblem>(null);
  const [busy, setBusy] = useState(false);

  const currentTabId = useCallback(
    () => (fixedTabId === null ? activeTabId() : Promise.resolve(fixedTabId)),
    [fixedTabId]
  );

  const refresh = useCallback(async () => {
    const id = await currentTabId();
    setTabId(id);
    setProblem(null);
    if (id === null) {
      setState(OFF);
      return;
    }
    // Not injected yet means the inspector is off in that tab.
    setState(
      await sendMessage("inspector:get-state", undefined, id).catch(() => OFF)
    );
  }, [currentTabId]);

  useEffect(() => {
    refresh();
    const onActivated = () => refresh();
    const onUpdated = (id: number, info: { status?: string }) => {
      if (info.status === "complete") {
        currentTabId().then((active) => {
          if (active === id) {
            refresh();
          }
        });
      }
    };
    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    const stop = onMessage("inspector:state-changed", ({ data, sender }) => {
      currentTabId().then((active) => {
        if (sender.tab?.id === active) {
          setState(data);
        }
      });
    });
    return () => {
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
      stop();
    };
  }, [currentTabId, refresh]);

  const setEnabled = useCallback(
    /** Resolves true when the tab took the change. */
    async (enabled: boolean): Promise<boolean> => {
      if (tabId === null) {
        return false;
      }
      setBusy(true);
      try {
        setState(
          await sendMessage("inspector:toggle-in-tab", { tabId, enabled })
        );
        setProblem(null);
        return true;
      } catch (error) {
        const message = String(error);
        setProblem(
          RESTRICTED_PAGE_ERROR.test(message)
            ? "restricted-page"
            : "needs-gesture"
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [tabId]
  );

  return { tabId, state, problem, busy, setEnabled, refresh };
}
