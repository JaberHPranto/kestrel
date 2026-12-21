import type { Note } from "@kestrel/inspector-core";
import { measureBetween } from "@kestrel/inspector-core";
import type { Side, SpacingKind } from "@kestrel/tw-engine/spacing-edit";
import { useCallback, useState } from "react";
import { cn } from "../../lib/cn";
import { sendMessage } from "../../lib/messaging";
import { currentPage, useNotes } from "../../lib/notes-store";
import { ColorCard } from "../color/color-card";
import { pickColor } from "../color/pick";
import {
  beginDrag,
  dragSpacing,
  dragStart,
  snapSpacing,
} from "../editor/spacing-drag";
import { SpacingHandles } from "../editor/spacing-handles";
import type { InspectorController } from "../inspector/controller";
import { BoxOverlay } from "../inspector/overlay/box-overlay";
import { MeasureOverlay } from "../inspector/overlay/measure-overlay";
import type { Tool } from "../inspector/store";
import { useInspectorStore } from "../inspector/store";
import { NoteComposer } from "../notes/note-composer";
import { NotePins } from "../notes/note-pins";
import { YoinkCard } from "../yoink/yoink-card";
import { CssCardLayer } from "./css-card";
import { Toolbar } from "./toolbar";
import { TypeReadout } from "./type-readout";
import { useCssCardSetting } from "./use-css-card-setting";
import { useToolbarDock } from "./use-toolbar-dock";

const PANEL_FALLBACK_HINT =
  "Click the Kestrel button in Chrome's toolbar to open the panel.";

function noteHint(count: number, composing: boolean): string {
  if (composing) {
    return "Enter adds the note. Esc cancels.";
  }
  if (count === 0) {
    return "Click an element to leave a note on it. Esc goes back to inspecting.";
  }
  const notes = count === 1 ? "1 note" : `${count} notes`;
  return `${notes} on this page. Click another element to add one, or copy them all from the panel's Notes tab.`;
}

function hintFor(
  tool: Tool,
  hasSelection: boolean,
  measuring: boolean
): string {
  if (tool === "type") {
    return "Point at text to read its font, size, weight and color. Click to select it, then change it in the panel's Tailwind tab.";
  }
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
  useCssCardSetting();
  const {
    enabled,
    hovered,
    selected,
    measuring,
    dragging,
    tool,
    composer,
    showCss,
    showSpacing,
    picked,
    yoinkFor,
    capturing,
  } = useInspectorStore();
  const notes = useNotes(enabled ? currentPage() : null);
  const [panelHint, setPanelHint] = useState<string | null>(null);

  const openPanel = useCallback(() => {
    sendMessage("panel:open")
      .then(({ opened }) => setPanelHint(opened ? null : PANEL_FALLBACK_HINT))
      .catch(() => setPanelHint(PANEL_FALLBACK_HINT));
  }, []);
  const close = useCallback(() => controller.setEnabled(false), [controller]);
  const { dock, toggle: moveDock } = useToolbarDock();
  const [noEyedropper, setNoEyedropper] = useState(false);
  const pick = useCallback(() => {
    pickColor()
      .then((available) => setNoEyedropper(!available))
      .catch(() => undefined);
  }, []);
  const closeColor = useCallback(
    () => useInspectorStore.setState({ picked: null }),
    []
  );
  const toggleYoink = useCallback(
    () =>
      controller.setTool(
        useInspectorStore.getState().tool === "yoink" ? "inspect" : "yoink"
      ),
    [controller]
  );
  const toggleType = useCallback(
    () =>
      controller.setTool(
        useInspectorStore.getState().tool === "type" ? "inspect" : "type"
      ),
    [controller]
  );
  const toggleNotes = useCallback(
    () =>
      controller.setTool(
        useInspectorStore.getState().tool === "note" ? "inspect" : "note"
      ),
    [controller]
  );
  const useInspect = useCallback(
    () => controller.setTool("inspect"),
    [controller]
  );
  const toggleSpacing = useCallback(
    () => useInspectorStore.setState((s) => ({ showSpacing: !s.showSpacing })),
    []
  );
  const toggleCss = useCallback(
    () => useInspectorStore.setState((s) => ({ showCss: !s.showCss })),
    []
  );
  const openNote = useCallback(
    (el: Element, note: Note) => {
      controller.select(el);
      controller.compose(el, { id: note.id, text: note.text });
    },
    [controller]
  );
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
  const begin = useCallback(() => {
    const el = controller.selectedElement();
    if (el) {
      beginDrag(el);
    }
  }, [controller]);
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
    <div
      className={cn(
        "text-graphite pointer-events-none fixed inset-0 font-sans text-sm antialiased",
        capturing && "opacity-0"
      )}
    >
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
      {selected && !measuring && showSpacing && tool === "inspect" ? (
        <SpacingHandles
          box={selected.box}
          onBegin={begin}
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
      {tool === "type" && (hovered ?? selected) ? (
        <TypeReadout el={(hovered ?? selected)?.el as Element} />
      ) : null}
      <NotePins notes={notes} onOpen={openNote} />
      <CssCardLayer dock={dock} />
      {yoinkFor?.isConnected ? <YoinkCard dock={dock} el={yoinkFor} /> : null}
      {composer?.el.isConnected ? (
        <NoteComposer composer={composer} dock={dock} key={composer.openedAt} />
      ) : null}
      <Toolbar
        card={
          picked ? <ColorCard matches={picked} onClose={closeColor} /> : null
        }
        dock={dock}
        hint={
          panelHint ??
          (noEyedropper
            ? "This Chrome has no eyedropper. Update Chrome to pick colors."
            : null) ??
          (tool === "note"
            ? noteHint(notes.length, composer !== null)
            : hintFor(tool, selected !== null, measuring))
        }
        measuring={measuring}
        noteCount={notes.length}
        onClose={close}
        onMoveDock={moveDock}
        onOpenPanel={openPanel}
        onPickColor={pick}
        onToggleCss={toggleCss}
        onToggleNotes={toggleNotes}
        onToggleSpacing={toggleSpacing}
        onToggleType={toggleType}
        onToggleYoink={toggleYoink}
        onUseInspect={useInspect}
        showCss={showCss}
        showSpacing={showSpacing}
        tool={tool}
      />
    </div>
  );
}
