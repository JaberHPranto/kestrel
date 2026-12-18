import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { onMessage, sendMessage } from "../lib/messaging";
import { openPanelFor, PANEL_PORT } from "../lib/side-panel";

type Port = ReturnType<typeof browser.runtime.connect>;

/** Tabs whose side panel is open right now, with the port to reach it. */
const openPanels = new Map<number, Port>();

/** Injects the inspector into a tab unless it is already there. Uses the activeTab grant. */
async function ensureInjected(tabId: number) {
  try {
    await sendMessage("inspector:ping", undefined, tabId);
  } catch {
    await browser.scripting.executeScript({
      target: { tabId },
      files: ["/content-scripts/content.js"],
    });
  }
}

async function toggleInTab(tabId: number, enabled?: boolean) {
  await ensureInjected(tabId);
  return sendMessage("inspector:set-enabled", { enabled }, tabId);
}

export default defineBackground(() => {
  // The toolbar button opens the popup; the panel opens from the popup or the HUD.
  browser.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: false })
    .catch(() => undefined);
  // No panel by default: each tab gets its own when you open it there (see openPanelFor).
  browser.sidePanel.setOptions({ enabled: false }).catch(() => undefined);

  onMessage("inspector:toggle-in-tab", ({ data }) =>
    toggleInTab(data.tabId, data.enabled)
  );

  onMessage("capture:visible", ({ sender }) => {
    const { tab } = sender;
    if (tab?.windowId === undefined) {
      throw new Error("Only a tab can ask for a capture.");
    }
    // Chrome captures whichever tab is showing in the window, so a background tab would get a
    // picture of some other page.
    if (!tab.active) {
      throw new Error("Switch to this tab to capture it.");
    }
    return browser.tabs.captureVisibleTab(tab.windowId, { format: "png" });
  });

  onMessage("panel:open", ({ sender }) => {
    const tabId = sender.tab?.id;
    if (tabId === undefined) {
      return { opened: false };
    }
    // Called without awaiting first, so Chrome still counts it as part of the user's click.
    return openPanelFor(tabId).then(
      () => ({ opened: true }),
      () => ({ opened: false })
    );
  });

  browser.runtime.onConnect.addListener((port) => {
    const [name, id] = port.name.split(":");
    const tabId = Number(id);
    if (name !== PANEL_PORT || !Number.isInteger(tabId)) {
      return;
    }
    openPanels.set(tabId, port);
    port.onDisconnect.addListener(() => {
      if (openPanels.get(tabId) === port) {
        openPanels.delete(tabId);
      }
    });
  });

  /**
   * Opens the tab's panel, or closes it when it's open. Must run inside the key press or click
   * that asked for it, without awaiting anything first, or Chrome refuses to open the panel.
   */
  const togglePanel = (tabId: number): Promise<{ opened: boolean }> => {
    const open = openPanels.get(tabId);
    if (open) {
      open.postMessage("close");
      return Promise.resolve({ opened: false });
    }
    return openPanelFor(tabId).then(
      () => ({ opened: true }),
      (error: unknown) => {
        console.warn("[kestrel] could not open the side panel", error);
        return { opened: false };
      }
    );
  };

  onMessage("panel:toggle", ({ sender }) => {
    const tabId = sender.tab?.id;
    return tabId === undefined ? { opened: false } : togglePanel(tabId);
  });

  browser.commands.onCommand.addListener((command, tab) => {
    if (command === "toggle-panel" && tab?.id !== undefined) {
      togglePanel(tab.id).catch(() => undefined);
      return;
    }
    if (command === "toggle-inspector" && tab?.id !== undefined) {
      toggleInTab(tab.id).catch((error: unknown) =>
        console.warn("[kestrel] could not toggle the inspector", error)
      );
    }
  });
});
