import type { ElementDescription } from "@kestrel/inspector-core";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { cssColorToHex } from "../../lib/css-color";
import { currentClassesOf } from "../editor/page-editor";
import { useInspectorStore } from "../inspector/store";
import { placeBeside } from "./place-near";
import type { Dock } from "./use-toolbar-dock";

const WIDTH = 300;
/** A first guess at the height, until the card has been measured. */
const GUESS_HEIGHT = 360;
const FIRST_FAMILY = /^\s*["']?(?<name>[^,"']+)/u;
const MAX_CLASSES_CHARS = 160;

const WEIGHT_NAMES: Record<string, string> = {
  "100": "Thin",
  "200": "Extra light",
  "300": "Light",
  "400": "Regular",
  "500": "Medium",
  "600": "Semibold",
  "700": "Bold",
  "800": "Extra bold",
  "900": "Black",
};

const round = (value: string) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? `${Math.round(n * 10) / 10}px` : value;
};

/** "8px", "8px 16px" or all four sides, the way CSS shorthand reads. */
function sides(style: CSSStyleDeclaration, kind: "padding" | "margin"): string {
  const [t, r, b, l] = ["top", "right", "bottom", "left"].map((side) =>
    round(style.getPropertyValue(`${kind}-${side}`))
  );
  if (t === r && r === b && b === l) {
    return t ?? "0px";
  }
  if (t === b && r === l) {
    return `${t} ${r}`;
  }
  return `${t} ${r} ${b} ${l}`;
}

/** "flex · row · gap 12px", "grid · 3 columns", or the display value. */
function layoutOf(style: CSSStyleDeclaration): string {
  if (style.display.includes("flex")) {
    const gap = Number.parseFloat(style.gap)
      ? ` · gap ${round(style.gap)}`
      : "";
    return `${style.display} · ${style.flexDirection}${gap}`;
  }
  if (style.display.includes("grid")) {
    const columns = style.gridTemplateColumns.split(" ").filter(Boolean).length;
    const gap = Number.parseFloat(style.gap)
      ? ` · gap ${round(style.gap)}`
      : "";
    return `${style.display} · ${columns} ${columns === 1 ? "column" : "columns"}${gap}`;
  }
  return style.display;
}

interface Row {
  label: string;
  /** Lighter, for defaults and "none". */
  muted?: boolean;
  swatch?: string;
  value: string;
  weightName?: string;
  /** Long values that should wrap rather than be cut off. */
  wrap?: boolean;
}

function rowsFor(el: Element): Row[] {
  const style = window.getComputedStyle(el);
  const color = cssColorToHex(style.color);
  const background = cssColorToHex(style.backgroundColor);
  const radius = round(style.borderTopLeftRadius);
  const border =
    Number.parseFloat(style.borderTopWidth) && style.borderTopStyle !== "none"
      ? `${round(style.borderTopWidth)} ${style.borderTopStyle} ${cssColorToHex(style.borderTopColor) ?? ""}`.trim()
      : null;
  return [
    {
      label: "Font",
      value:
        FIRST_FAMILY.exec(style.fontFamily)?.groups?.name ?? style.fontFamily,
    },
    {
      label: "Weight",
      value: style.fontWeight,
      weightName: WEIGHT_NAMES[style.fontWeight],
    },
    { label: "Size", value: round(style.fontSize) },
    {
      label: "Line height",
      value: style.lineHeight === "normal" ? "normal" : round(style.lineHeight),
      muted: style.lineHeight === "normal",
    },
    {
      label: "Letter sp.",
      value:
        style.letterSpacing === "normal" ? "0px" : round(style.letterSpacing),
      muted: style.letterSpacing === "normal",
    },
    { label: "Color", value: color ?? style.color, swatch: color ?? undefined },
    background
      ? { label: "Background", value: background, swatch: background }
      : { label: "Background", value: "none", muted: true },
    {
      label: "Padding",
      value: sides(style, "padding"),
      muted: sides(style, "padding") === "0px",
    },
    {
      label: "Margin",
      value: sides(style, "margin"),
      muted: sides(style, "margin") === "0px",
    },
    { label: "Radius", value: radius, muted: radius === "0px" },
    { label: "Border", value: border ?? "none", muted: !border, wrap: true },
    { label: "Layout", value: layoutOf(style), wrap: true },
  ];
}

interface CssCardProps {
  description: ElementDescription;
  dock: Dock;
  el: Element;
  /** Showing the selection rather than what the pointer is over. */
  isSelection: boolean;
}

/**
 * The element's computed CSS in a card beside it, like DevTools' tooltip but readable: type,
 * colors, spacing, radius, layout and its classes. Follows the pointer, or shows the selection.
 */
export function CssCard({ description, dock, el, isSelection }: CssCardProps) {
  const card = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(GUESS_HEIGHT);
  useLayoutEffect(() => {
    const measured = card.current?.offsetHeight;
    if (measured && measured !== height) {
      setHeight(measured);
    }
  });

  const rect = el.getBoundingClientRect();
  const { top, left } = placeBeside(el, { width: WIDTH, height }, dock);
  const rows = rowsFor(el);
  const classes = currentClassesOf(el).join(" ");
  const shownClasses =
    classes.length > MAX_CLASSES_CHARS
      ? `${classes.slice(0, MAX_CLASSES_CHARS)}…`
      : classes;
  const name =
    description.label === description.tag ? description.tag : description.label;

  return (
    <div
      aria-label={`CSS of ${name}`}
      className="bg-paper text-graphite absolute flex flex-col overflow-hidden rounded-xl text-[12.5px] shadow-[0_0_0_1px_rgb(29_32_38/0.08),0_14px_36px_-10px_rgb(29_32_38/0.35)]"
      data-css-card=""
      ref={card}
      role="note"
      style={{ top, left, width: WIDTH }}
    >
      <div className="bg-mist/70 flex items-baseline gap-2 px-3.5 py-2.5">
        <span className="text-slate text-[11px]">
          {isSelection ? "Selected" : "Element"}
        </span>
        <span className="min-w-0 flex-1 truncate font-semibold">
          {name}
          {name === description.tag ? null : (
            <span className="text-slate ml-1 font-mono text-[11px] font-normal">{`<${description.tag}>`}</span>
          )}
        </span>
        <span className="text-slate shrink-0 font-mono text-[11px]">
          {Math.round(rect.width * 10) / 10}×{Math.round(rect.height * 10) / 10}
        </span>
      </div>
      <dl className="m-0 grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-1.5 px-3.5 py-3">
        {rows.map((row) => (
          <div className="contents" key={row.label}>
            <dt className="text-slate">{row.label}</dt>
            <dd
              className={cn(
                "m-0 flex min-w-0 items-center gap-1.5 font-mono text-[12px]",
                row.muted && "text-slate"
              )}
            >
              {row.swatch ? (
                <span
                  className="size-3 shrink-0 rounded-[3px] shadow-[inset_0_0_0_1px_rgb(29_32_38/0.18)]"
                  style={{ background: row.swatch }}
                />
              ) : null}
              <span
                className={row.wrap ? "break-words" : "truncate"}
                title={row.value}
              >
                {row.weightName ? (
                  <>
                    <span className="font-sans font-medium">
                      {row.weightName}
                    </span>{" "}
                    <span className="text-slate">({row.value})</span>
                  </>
                ) : (
                  row.value
                )}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {classes ? (
        <p
          className="text-slate m-0 line-clamp-2 px-3.5 pb-3 font-mono text-[11px] leading-[1.5] break-all"
          title={classes}
        >
          {shownClasses}
        </p>
      ) : null}
      <p className="text-slate m-0 px-3.5 py-2 text-[11px] shadow-[inset_0_1px_0_var(--color-hairline-soft)]">
        {isSelection
          ? "↑↓ parent / child · I hides this card"
          : "Click to select · I hides this card"}
      </p>
    </div>
  );
}

/**
 * Where the CSS card goes: beside what the pointer is over, else the selection. Hidden while
 * another tool, a card, a measurement or a drag has the floor.
 */
export function CssCardLayer({ dock }: { dock: Dock }) {
  const target = useInspectorStore((state) => {
    const busy =
      state.measuring ||
      state.dragging ||
      state.composer !== null ||
      state.yoinkFor !== null;
    if (!state.showCss || busy || state.tool !== "inspect") {
      return null;
    }
    const hovering = state.hovered && state.hovered.el !== state.selected?.el;
    const candidate = hovering ? state.hovered : state.selected;
    return candidate?.el.isConnected ? candidate : null;
  });
  const selected = useInspectorStore((state) => state.selected);
  if (!target) {
    return null;
  }
  return (
    <CssCard
      description={target.description}
      dock={dock}
      el={target.el}
      isSelection={target === selected}
    />
  );
}
