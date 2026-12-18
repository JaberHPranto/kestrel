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

/** Wait before reconnecting, so a worker that is shutting down has time to finish. */
const RECONNECT_MS = 250;

/**
 * Tells the background worker this panel is open for `tabId`, and closes the panel when the
 * worker asks (the toggle shortcut). Chrome stops an idle worker and forgets the port with it,
 * so the panel connects again whenever the port drops. Returns a function that disconnects.
 */
export function announcePanel(tabId: number): () => void {
  let port: ReturnType<typeof browser.runtime.connect> | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const connect = () => {
    port = browser.runtime.connect({ name: `${PANEL_PORT}:${tabId}` });
    port.onMessage.addListener((message) => {
      if (message === "close") {
        window.close();
      }
    });
    port.onDisconnect.addListener(() => {
      if (!stopped) {
        timer = setTimeout(connect, RECONNECT_MS);
      }
    });
  };
  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    port?.disconnect();
  };
}
