import type { BoxModel } from "@kestrel/inspector-core";
import type { Side, SpacingKind } from "@kestrel/tw-engine/spacing-edit";
import type { PointerEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { useInspectorStore } from "../inspector/store";

const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];
const KINDS: readonly SpacingKind[] = ["padding", "margin"];
/** Pill length along its edge and thickness across it, in px. */
const LONG = 22;
const THIN = 8;
/** How far a pill sits off the edge so padding and margin pills never overlap at zero. */
const SHIFT = 6;

const isVertical = (side: Side) => side === "top" || side === "bottom";

/**
 * Which way the pointer has to move for this side to grow: padding grows toward the content,
 * margin grows away from the box.
 */
function direction(kind: SpacingKind, side: Side): 1 | -1 {
  const towardEnd = side === "bottom" || side === "right";
  const grows = kind === "padding" ? !towardEnd : towardEnd;
  return grows ? 1 : -1;
}

function currentValue(box: BoxModel, kind: SpacingKind, side: Side): number {
  return box.edges[kind][side];
}

/** Where the pill's center goes, in viewport pixels. */
function center(box: BoxModel, kind: SpacingKind, side: Side) {
  const midX = box.border.x + box.border.width / 2;
  const midY = box.border.y + box.border.height / 2;
  const inward = kind === "padding" ? 1 : -1;
  const edge =
    kind === "padding"
      ? { top: box.content.y, bottom: box.content.y + box.content.height }
      : { top: box.margin.y, bottom: box.margin.y + box.margin.height };
  const sideEdge =
    kind === "padding"
      ? { left: box.content.x, right: box.content.x + box.content.width }
      : { left: box.margin.x, right: box.margin.x + box.margin.width };
  switch (side) {
    case "top":
      return { x: midX, y: edge.top + SHIFT * inward };
    case "bottom":
      return { x: midX, y: edge.bottom - SHIFT * inward };
    case "left":
      return { x: sideEdge.left + SHIFT * inward, y: midY };
    default:
      return { x: sideEdge.right - SHIFT * inward, y: midY };
  }
}

interface Session {
  kind: SpacingKind;
  side: Side;
  start: number;
  startPointer: number;
}

interface HandleProps {
  box: BoxModel;
  kind: SpacingKind;
  onStart: (kind: SpacingKind, side: Side, event: PointerEvent) => void;
  side: Side;
}

function Handle({ box, kind, side, onStart }: HandleProps) {
  const { x, y } = center(box, kind, side);
  const vertical = isVertical(side);
  const width = vertical ? LONG : THIN;
  const height = vertical ? THIN : LONG;
  const start = useCallback(
    (event: PointerEvent) => onStart(kind, side, event),
    [kind, onStart, side]
  );
  return (
    <span
      aria-hidden="true"
      className={cn(
        "border-paper pointer-events-auto absolute rounded-full border-[1.5px] opacity-80 hover:opacity-100",
        kind === "padding" ? "bg-box-padding" : "bg-box-margin",
        vertical ? "cursor-ns-resize" : "cursor-ew-resize"
      )}
      onPointerDown={start}
      style={{ left: x - width / 2, top: y - height / 2, width, height }}
    />
  );
}

interface SpacingHandlesProps {
  box: BoxModel;
  /** Applies a value to the page and returns the class that now controls that side. */
  onEdit: (
    kind: SpacingKind,
    side: Side,
    px: number,
    free: boolean
  ) => string | null;
  /** Called after each change so the HUD and panel pick up the new measurements. */
  onSettled: () => void;
}

/** Eight drag handles around the selected element: padding on the inside, margin outside. */
export function SpacingHandles({
  box,
  onEdit,
  onSettled,
}: SpacingHandlesProps) {
  const session = useRef<Session | null>(null);
  const [label, setLabel] = useState<{
    kind: SpacingKind;
    side: Side;
    text: string;
  } | null>(null);

  const onMove = useCallback(
    (event: globalThis.PointerEvent) => {
      const { current } = session;
      if (!current) {
        return;
      }
      const pointer = isVertical(current.side) ? event.clientY : event.clientX;
      const delta =
        (pointer - current.startPointer) *
        direction(current.kind, current.side);
      const className = onEdit(
        current.kind,
        current.side,
        current.start + delta,
        event.shiftKey
      );
      if (className) {
        setLabel({ kind: current.kind, side: current.side, text: className });
        onSettled();
      }
    },
    [onEdit, onSettled]
  );

  const onEnd = useCallback(() => {
    session.current = null;
    useInspectorStore.setState({ dragging: false });
    setLabel(null);
    window.removeEventListener("pointermove", onMove, true);
    window.removeEventListener("pointerup", onEnd, true);
    window.removeEventListener("pointercancel", onEnd, true);
  }, [onMove]);

  const onStart = useCallback(
    (kind: SpacingKind, side: Side, event: PointerEvent) => {
      event.preventDefault();
      useInspectorStore.setState({ dragging: true, hovered: null });
      session.current = {
        kind,
        side,
        start: currentValue(box, kind, side),
        startPointer: isVertical(side) ? event.clientY : event.clientX,
      };
      // Listen on the window so the drag keeps working when the pointer leaves the handle.
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onEnd, true);
      window.addEventListener("pointercancel", onEnd, true);
    },
    [box, onEnd, onMove]
  );

  const active = label ? center(box, label.kind, label.side) : null;

  return (
    <>
      {KINDS.flatMap((kind) =>
        SIDES.map((side) => (
          <Handle
            box={box}
            key={`${kind}:${side}`}
            kind={kind}
            onStart={onStart}
            side={side}
          />
        ))
      )}
      {label && active ? (
        <span
          className={cn(
            "text-paper absolute flex h-5 -translate-x-1/2 items-center rounded-[5px] px-1.75 font-mono text-[11.5px] font-medium whitespace-nowrap",
            label.kind === "padding" ? "bg-box-padding" : "bg-box-margin"
          )}
          style={{ left: active.x, top: active.y - 30 }}
        >
          {label.text}
        </span>
      ) : null}
    </>
  );
}
