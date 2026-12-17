/** An axis-aligned rectangle in viewport pixels. */
export interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** Four side values in pixels, in CSS order. */
export interface Edges {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/** The four nested boxes of the CSS box model, outermost first. */
export interface BoxModel {
  border: Rect;
  content: Rect;
  edges: {
    margin: Edges;
    border: Edges;
    padding: Edges;
  };
  margin: Rect;
  padding: Rect;
}

/** One measured distance, drawn as a line along `axis` from `from` to `to` at cross-axis position `at`. */
export interface Measurement {
  at: number;
  axis: "x" | "y";
  from: number;
  length: number;
  to: number;
}
