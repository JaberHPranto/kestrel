import { measureBetween } from "@kestrel/inspector-core";
import type { Side, SpacingKind } from "@kestrel/tw-engine/spacing-edit";
import { useCallback, useState } from "react";
import { sendMessage } from "../../lib/messaging";
import { dragSpacing, dragStart, snapSpacing } from "../editor/spacing-drag";
import { SpacingHandles } from "../editor/spacing-handles";
import type { InspectorController } from "../inspector/controller";
import { BoxOverlay } from "../inspector/overlay/box-overlay";
import { MeasureOverlay } from "../inspector/overlay/measure-overlay";
import { useInspectorStore } from "../inspector/store";
import { Toolbar } from "./toolbar";
import { useToolbarDock } from "./use-toolbar-dock";

const PANEL_FALLBACK_HINT =
  "Click the Kestrel button in Chrome's toolbar to open the panel.";

function hintFor(hasSelection: boolean, measuring: boolean): string {
  if (measuring) {
    return hasSelection
      ? "Point at another element to see the distance."
      : "Select an element first, then hold Alt.";
  }
  if (hasSelection) {
    return "Drag the green and orange handles to change padding and margin. Hold Alt to measure.";
  }
  return "Click an element to select it. Esc turns the inspector off.";
}

/** Root of the on-page HUD. Everything is drawn in viewport coordinates over the page. */
export function HudApp({ controller }: { controller: InspectorController }) {
  const { enabled, hovered, selected, measuring, dragging } =
    useInspectorStore();
  const [panelHint, setPanelHint] = useState<string | null>(null);

  const openPanel = useCallback(() => {
    sendMessage("panel:open")
      .then(({ opened }) => setPanelHint(opened ? null : PANEL_FALLBACK_HINT))
      .catch(() => setPanelHint(PANEL_FALLBACK_HINT));
  }, []);
  const close = useCallback(() => controller.setEnabled(false), [controller]);
  const { dock, toggle: moveDock } = useToolbarDock();
  const editSpacing = useCallback(
    (kind: SpacingKind, side: Side, px: number, free: boolean) => {
      const el = controller.selectedElement();
      if (!el) {
        return null;
      }
      const value = snapSpacing(px, free);
      return { className: dragSpacing(el, kind, side, value), px: value };
    },
    [controller]
  );
  const startValue = useCallback(
    (kind: SpacingKind, side: Side, measured: number) => {
      const el = controller.selectedElement();
      return el ? dragStart(el, kind, side, measured) : measured;
    },
    [controller]
  );
  const settle = useCallback(() => {
    const el = controller.selectedElement();
    if (el) {
      controller.select(el);
    }
  }, [controller]);

  if (!enabled) {
    return null;
  }

  const showMeasure =
    measuring && selected && hovered && hovered.el !== selected.el;
  const showHover =
    hovered && hovered.el !== selected?.el && !showMeasure && !dragging;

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
      {selected && !measuring ? (
        <SpacingHandles
          box={selected.box}
          onEdit={editSpacing}
          onSettled={settle}
          startValue={startValue}
        />
      ) : null}
      {showMeasure ? (
        <MeasureOverlay
          measurements={measureBetween(selected.box.border, hovered.box.border)}
          target={hovered.box.border}
        />
      ) : null}
      <Toolbar
        dock={dock}
        hint={panelHint ?? hintFor(selected !== null, measuring)}
        measuring={measuring}
        onClose={close}
        onMoveDock={moveDock}
        onOpenPanel={openPanel}
      />
    </div>
  );
}
