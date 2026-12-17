import { useCallback } from "react";
import { KestrelMark } from "../../components/kestrel-mark";
import type { MascotState } from "../../components/mascot";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { Kbd } from "../../components/ui/kbd";
import { BRAND_NAME, TOGGLE_SHORTCUT } from "../../lib/brand";
import { openPanelFor } from "../../lib/side-panel";
import { useActiveTabInspector } from "../../lib/use-active-tab-inspector";

export function PopupApp() {
  const { tabId, state, problem, busy, setEnabled } = useActiveTabInspector();

  const openPanel = useCallback(() => {
    if (tabId === null) {
      return;
    }
    // Must run straight from the click so Chrome treats it as a user gesture.
    openPanelFor(tabId).then(
      () => window.close(),
      () => undefined
    );
  }, [tabId]);

  const toggle = useCallback(async () => {
    // Stay open on failure so the reason shows.
    if (await setEnabled(!state.enabled)) {
      window.close();
    }
  }, [setEnabled, state.enabled]);

  const restricted = problem === "restricted-page";
  let mood: { mascot: MascotState; title: string } = {
    mascot: "idle",
    title: "Inspect this page",
  };
  if (restricted) {
    mood = { mascot: "error", title: "Can't run on this page" };
  } else if (state.enabled) {
    mood = { mascot: "inspecting", title: "Inspector is on" };
  }

  return (
    <div className="flex w-80 flex-col gap-4 p-4">
      <header className="flex items-center gap-2.5">
        <KestrelMark size={22} />
        <span className="text-base font-semibold">{BRAND_NAME}</span>
      </header>
      <div className="flex items-center gap-3">
        <Mascot size={84} state={mood.mascot} />
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-base font-semibold">{mood.title}</h1>
          <p className="text-slate m-0 text-xs">
            {restricted
              ? "Chrome keeps extensions out of browser pages and the Web Store."
              : "Box model, classes and type for any element. Hold Alt to measure."}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Button
          disabled={busy || restricted || tabId === null}
          onClick={toggle}
          variant="primary"
        >
          {state.enabled ? "Stop inspecting" : "Start inspecting"}
          <Kbd keys={TOGGLE_SHORTCUT} tone="dark" />
        </Button>
        <Button disabled={tabId === null} onClick={openPanel}>
          Open side panel
        </Button>
      </div>
    </div>
  );
}
