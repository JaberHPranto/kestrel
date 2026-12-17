import type { BoxModel } from "@kestrel/inspector-core";
import type { Side, SpacingKind } from "@kestrel/tw-engine/spacing-edit";
import type { PointerEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { useInspectorStore } from "../inspector/store";

const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];
const KINDS: readonly SpacingKind[] = ["padding", "margin"];
/** Visible pill length along its edge and thickness across it, in px. */
const LONG = 22;
const THIN = 7;
/** Extra grab area around the pill, so it's easy to hit. */
const HIT = 5;
/** How far a pill sits off the edge so padding and margin pills never overlap at zero. */
const SHIFT = 6;
/** The pointer has to move this far before a drag starts, so a click never changes anything. */
const DEAD_ZONE = 3;
/** Pointer px per value px: 2 means one 4px spacing step for every 8px of movement. */
const SPEED = 2;
const SPEED_FINE = 4;
const EDGE_MARGIN = 10;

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

const clamp = (n: number, max: number) =>
  Math.min(Math.max(n, EDGE_MARGIN), max - EDGE_MARGIN);

/** Where the pill's center goes, in viewport pixels, kept inside the viewport. */
function center(box: BoxModel, kind: SpacingKind, side: Side) {
  const outer = kind === "padding" ? box.content : box.margin;
  const inward = kind === "padding" ? 1 : -1;
  const midX = box.border.x + box.border.width / 2;
  const midY = box.border.y + box.border.height / 2;
  const point = {
    top: { x: midX, y: outer.y + SHIFT * inward },
    bottom: { x: midX, y: outer.y + outer.height - SHIFT * inward },
    left: { x: outer.x + SHIFT * inward, y: midY },
    right: { x: outer.x + outer.width - SHIFT * inward, y: midY },
  }[side];
  return {
    x: clamp(point.x, window.innerWidth),
    y: clamp(point.y, window.innerHeight),
  };
}

export interface SpacingChange {
  className: string;
  px: number;
}

interface Session {
  kind: SpacingKind;
  last: number | null;
  moved: boolean;
  side: Side;
  start: number;
  startPointer: number;
}

interface SpacingHandlesProps {
  box: BoxModel;
  /** Called once when a drag gets past the dead zone, before its first change. */
  onBegin: () => void;
  /** Applies a value to the page; returns the class that now controls that side. */
  onEdit: (
    kind: SpacingKind,
    side: Side,
    px: number,
    free: boolean
  ) => SpacingChange | null;
  /** Called after each change so the HUD and panel pick up the new measurements. */
  onSettled: () => void;
  /** The value a drag starts from: the measured one, or 0 for an auto margin. */
  startValue: (kind: SpacingKind, side: Side, measured: number) => number;
}

interface HandleProps {
  box: BoxModel;
  kind: SpacingKind;
  onDown: (kind: SpacingKind, side: Side, event: PointerEvent) => void;
  onEnd: (event: PointerEvent) => void;
  onMove: (event: PointerEvent) => void;
  side: Side;
}

function Handle({ box, kind, side, onDown, onMove, onEnd }: HandleProps) {
  const { x, y } = center(box, kind, side);
  const vertical = isVertical(side);
  const width = (vertical ? LONG : THIN) + HIT * 2;
  const height = (vertical ? THIN : LONG) + HIT * 2;
  const down = useCallback(
    (event: PointerEvent) => onDown(kind, side, event),
    [kind, onDown, side]
  );
  return (
    <span
      aria-hidden="true"
      className={cn(
        "group pointer-events-auto absolute flex touch-none items-center justify-center",
        vertical ? "cursor-ns-resize" : "cursor-ew-resize"
      )}
      data-handle={`${kind}-${side}`}
      onLostPointerCapture={onEnd}
      onPointerCancel={onEnd}
      onPointerDown={down}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      style={{ left: x - width / 2, top: y - height / 2, width, height }}
    >
      <span
        className={cn(
          "border-paper rounded-full border-[1.5px] opacity-80 shadow-[0_1px_2px_rgb(29_32_38/0.25)] transition-transform group-hover:scale-125 group-hover:opacity-100",
          kind === "padding" ? "bg-box-padding" : "bg-box-margin"
        )}
        style={{
          width: vertical ? LONG : THIN,
          height: vertical ? THIN : LONG,
        }}
      />
    </span>
  );
}

/**
 * Eight drag handles around the selected element: padding on the inside, margin outside.
 * Each handle captures the pointer, so the drag ends wherever the button is released.
 */
export function SpacingHandles({
  box,
  onBegin,
  onEdit,
  onSettled,
  startValue,
}: SpacingHandlesProps) {
  const session = useRef<Session | null>(null);
  const [label, setLabel] = useState<{
    kind: SpacingKind;
    side: Side;
    text: string;
  } | null>(null);

  const onDown = useCallback(
    (kind: SpacingKind, side: Side, event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      session.current = {
        kind,
        side,
        start: startValue(kind, side, box.edges[kind][side]),
        startPointer: isVertical(side) ? event.clientY : event.clientX,
        last: null,
        moved: false,
      };
    },
    [box, startValue]
  );

  const onMove = useCallback(
    (event: PointerEvent) => {
      const { current } = session;
      if (!current) {
        return;
      }
      const pointer = isVertical(current.side) ? event.clientY : event.clientX;
      const travel = pointer - current.startPointer;
      if (!current.moved) {
        if (Math.abs(travel) < DEAD_ZONE) {
          return;
        }
        current.moved = true;
        onBegin();
        useInspectorStore.setState({ dragging: true, hovered: null });
      }
      const speed = event.shiftKey ? SPEED_FINE : SPEED;
      const raw =
        current.start +
        (travel * direction(current.kind, current.side)) / speed;
      const change = onEdit(current.kind, current.side, raw, event.shiftKey);
      if (!change || change.px === current.last) {
        return;
      }
      current.last = change.px;
      setLabel({
        kind: current.kind,
        side: current.side,
        text: `${change.className} · ${change.px}px`,
      });
      onSettled();
    },
    [onBegin, onEdit, onSettled]
  );

  const onEnd = useCallback((event: PointerEvent) => {
    if (!session.current) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    session.current = null;
    setLabel(null);
    useInspectorStore.setState({ dragging: false });
  }, []);

  const active = label ? center(box, label.kind, label.side) : null;

  return (
    <>
      {KINDS.flatMap((kind) =>
        SIDES.map((side) => (
          <Handle
            box={box}
            key={`${kind}:${side}`}
            kind={kind}
            onDown={onDown}
            onEnd={onEnd}
            onMove={onMove}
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
          style={{ left: active.x, top: Math.max(4, active.y - 32) }}
        >
          {label.text}
        </span>
      ) : null}
    </>
  );
}
