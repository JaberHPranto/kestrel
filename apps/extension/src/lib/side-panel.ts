import { browser } from "wxt/browser";

/**
 * Opens the side panel for one tab only, so it doesn't follow you to other tabs. The panel's
 * page gets the tab's id in its URL and follows that tab.
 *
 * Neither call is awaited first: Chrome only allows open() as part of the click that asked for it.
 */
export function openPanelFor(tabId: number): Promise<void> {
  browser.sidePanel
    .setOptions({
      tabId,
      path: `sidepanel.html?tabId=${tabId}`,
      enabled: true,
    })
    .catch(() => undefined);
  return browser.sidePanel.open({ tabId });
}

/** The tab a side panel page was opened for, or null when it was opened without one. */
export function panelTabId(): number | null {
  const value = Number(new URLSearchParams(location.search).get("tabId"));
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** The side panel holds a port named this, plus its tab id, while it's open. */
export const PANEL_PORT = "kestrel-panel";

/**
 * Tells the background worker this panel is open for `tabId`, and closes the panel when the
 * worker asks (the toggle shortcut). Returns a function that disconnects.
 */
export function announcePanel(tabId: number): () => void {
  const port = browser.runtime.connect({ name: `${PANEL_PORT}:${tabId}` });
  port.onMessage.addListener((message) => {
    if (message === "close") {
      window.close();
    }
  });
  return () => port.disconnect();
}
