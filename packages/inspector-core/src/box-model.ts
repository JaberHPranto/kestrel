import { inset, outset, toRect } from "./rect";
import type { BoxModel, Edges, Rect } from "./types";

type StyleReader = Pick<CSSStyleDeclaration, "getPropertyValue">;

/** Parses a computed pixel value such as "12.5px". Anything unparseable counts as 0. */
export function parsePx(value: string): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

const SIDES = ["top", "right", "bottom", "left"] as const;

/** Reads margin, padding or border widths from a computed style. */
export function readEdges(
  style: StyleReader,
  kind: "margin" | "padding" | "border"
): Edges {
  const suffix = kind === "border" ? "-width" : "";
  const [top, right, bottom, left] = SIDES.map((side) =>
    parsePx(style.getPropertyValue(`${kind}-${side}${suffix}`))
  ) as [number, number, number, number];
  return { top, right, bottom, left };
}

/** Builds the box model from an element's border box and its edge widths. */
export function computeBoxModel(
  borderBox: Rect,
  margin: Edges,
  border: Edges,
  padding: Edges
): BoxModel {
  const paddingBox = inset(borderBox, border);
  return {
    margin: outset(borderBox, margin),
    border: borderBox,
    padding: paddingBox,
    content: inset(paddingBox, padding),
    edges: { margin, border, padding },
  };
}

/** Measures a live element. Coordinates are relative to the viewport. */
export function measureElement(el: Element, view: Window = window): BoxModel {
  const style = view.getComputedStyle(el);
  return computeBoxModel(
    toRect(el.getBoundingClientRect()),
    readEdges(style, "margin"),
    readEdges(style, "border"),
    readEdges(style, "padding")
  );
}
