import { measureBetween } from "@kestral/inspector-core";
import { useCallback, useState } from "react";
import { sendMessage } from "../../lib/messaging";
import type { InspectorController } from "../inspector/controller";
import { BoxOverlay } from "../inspector/overlay/box-overlay";
import { MeasureOverlay } from "../inspector/overlay/measure-overlay";
import { useInspectorStore } from "../inspector/store";
import { Toolbar } from "./toolbar";

const PANEL_FALLBACK_HINT =
  "Click the Kestral button in Chrome's toolbar to open the panel.";

function hintFor(hasSelection: boolean, measuring: boolean): string {
  if (measuring) {
    return hasSelection
      ? "Point at another element to see the distance."
      : "Select an element first, then hold Alt.";
  }
  if (hasSelection) {
    return "Hold Alt to measure. Up and down arrows move to the parent or child. Esc clears.";
  }
  return "Click an element to select it. Esc turns the inspector off.";
}

/** Root of the on-page HUD. Everything is drawn in viewport coordinates over the page. */
export function HudApp({ controller }: { controller: InspectorController }) {
  const { enabled, hovered, selected, measuring } = useInspectorStore();
  const [panelHint, setPanelHint] = useState<string | null>(null);

  const openPanel = useCallback(() => {
    sendMessage("panel:open")
      .then(({ opened }) => setPanelHint(opened ? null : PANEL_FALLBACK_HINT))
      .catch(() => setPanelHint(PANEL_FALLBACK_HINT));
  }, []);
  const close = useCallback(() => controller.setEnabled(false), [controller]);

  if (!enabled) {
    return null;
  }

  const showMeasure =
    measuring && selected && hovered && hovered.el !== selected.el;
  const showHover = hovered && hovered.el !== selected?.el && !showMeasure;

  return (
    <div className="text-graphite pointer-events-none fixed inset-0 font-sans text-sm antialiased">
      {showHover ? (
        <BoxOverlay
          box={hovered.box}
          description={hovered.description}
          variant="hover"
        />
      ) : null}
      {selected ? (
        <BoxOverlay
          box={selected.box}
          description={selected.description}
          variant="selected"
        />
      ) : null}
      {showMeasure ? (
        <MeasureOverlay
          measurements={measureBetween(selected.box.border, hovered.box.border)}
          target={hovered.box.border}
        />
      ) : null}
      <Toolbar
        hint={panelHint ?? hintFor(selected !== null, measuring)}
        measuring={measuring}
        onClose={close}
        onOpenPanel={openPanel}
      />
    </div>
  );
}
