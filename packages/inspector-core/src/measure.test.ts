import { describe, expect, it } from "vitest";
import { measureBetween } from "./measure";

describe("measureBetween", () => {
  it("measures the horizontal gap between side-by-side boxes", () => {
    const a = { x: 0, y: 0, width: 100, height: 100 };
    const b = { x: 132, y: 0, width: 100, height: 100 };
    expect(measureBetween(a, b)).toEqual([
      { axis: "x", from: 100, to: 132, at: 50, length: 32 },
    ]);
  });

  it("measures the vertical gap from a heading down to a card", () => {
    const heading = { x: 400, y: 196, width: 480, height: 24 };
    const card = { x: 480, y: 268, width: 320, height: 300 };
    expect(measureBetween(heading, card)).toEqual([
      { axis: "y", from: 220, to: 268, at: 640, length: 48 },
    ]);
  });

  it("measures both axes for diagonal boxes", () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    const b = { x: 20, y: 30, width: 10, height: 10 };
    const result = measureBetween(a, b);
    expect(result.map((m) => [m.axis, m.length])).toEqual([
      ["x", 10],
      ["y", 20],
    ]);
  });

  it("measures inner edges when one box contains the other", () => {
    const outer = { x: 0, y: 0, width: 320, height: 300 };
    const inner = { x: 24, y: 24, width: 272, height: 252 };
    expect(measureBetween(inner, outer).map((m) => m.length)).toEqual([
      24, 24, 24, 24,
    ]);
  });

  it("returns nothing for touching or overlapping boxes with no gap", () => {
    const a = { x: 0, y: 0, width: 100, height: 100 };
    expect(measureBetween(a, { x: 100, y: 0, width: 50, height: 100 })).toEqual(
      []
    );
    expect(
      measureBetween(a, { x: 50, y: 50, width: 100, height: 100 })
    ).toEqual([]);
  });
});
