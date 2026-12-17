import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { onMessage, sendMessage } from "../lib/messaging";
import { openPanelFor } from "../lib/side-panel";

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

  browser.commands.onCommand.addListener((command, tab) => {
    if (command === "toggle-inspector" && tab?.id !== undefined) {
      toggleInTab(tab.id).catch((error: unknown) =>
        console.warn("[kestrel] could not toggle the inspector", error)
      );
    }
  });
});
