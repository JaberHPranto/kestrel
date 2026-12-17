import { describe, expect, it } from "vitest";
import { computeBoxModel, parsePx, readEdges } from "./box-model";

const style = (values: Record<string, string>) => ({
  getPropertyValue: (name: string) => values[name] ?? "",
});

describe("parsePx", () => {
  it("parses pixel strings and treats junk as zero", () => {
    expect(parsePx("12.5px")).toBe(12.5);
    expect(parsePx("-8px")).toBe(-8);
    expect(parsePx("auto")).toBe(0);
    expect(parsePx("")).toBe(0);
  });
});

describe("readEdges", () => {
  it("reads padding sides", () => {
    const s = style({
      "padding-top": "24px",
      "padding-right": "16px",
      "padding-bottom": "24px",
      "padding-left": "16px",
    });
    expect(readEdges(s, "padding")).toEqual({
      top: 24,
      right: 16,
      bottom: 24,
      left: 16,
    });
  });

  it("reads border widths from the -width properties", () => {
    const s = style({
      "border-top-width": "1px",
      "border-right-width": "1px",
      "border-bottom-width": "2px",
      "border-left-width": "1px",
    });
    expect(readEdges(s, "border")).toEqual({
      top: 1,
      right: 1,
      bottom: 2,
      left: 1,
    });
  });
});

describe("computeBoxModel", () => {
  const border = { top: 1, right: 1, bottom: 1, left: 1 };
  const padding = { top: 24, right: 24, bottom: 24, left: 24 };

  it("nests margin, border, padding and content boxes", () => {
    const box = computeBoxModel(
      { x: 100, y: 50, width: 320, height: 300 },
      { top: 8, right: 0, bottom: 8, left: 0 },
      border,
      padding
    );
    expect(box.margin).toEqual({ x: 100, y: 42, width: 320, height: 316 });
    expect(box.padding).toEqual({ x: 101, y: 51, width: 318, height: 298 });
    expect(box.content).toEqual({ x: 125, y: 75, width: 270, height: 250 });
  });

  it("shrinks the margin box for negative margins", () => {
    const box = computeBoxModel(
      { x: 0, y: 0, width: 100, height: 100 },
      { top: -10, right: 0, bottom: 0, left: 0 },
      border,
      padding
    );
    expect(box.margin).toEqual({ x: 0, y: 10, width: 100, height: 90 });
  });

  it("never produces a negative content size", () => {
    const box = computeBoxModel(
      { x: 0, y: 0, width: 20, height: 20 },
      { top: 0, right: 0, bottom: 0, left: 0 },
      border,
      padding
    );
    expect(box.content.width).toBe(0);
    expect(box.content.height).toBe(0);
  });
});
