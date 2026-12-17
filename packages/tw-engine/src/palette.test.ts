import { describe, expect, it } from "vitest";
import {
  hexToLab,
  nearestInPalette,
  oklchToLab,
  parseThemePalette,
} from "./palette";
import { testSources } from "./test-sources";

const palette = parseThemePalette(testSources.theme);

describe("palette", () => {
  it("reads every color in Tailwind's theme", () => {
    expect(palette.size).toBeGreaterThan(240);
    expect(palette.has("blue-600")).toBe(true);
    expect(palette.has("white")).toBe(true);
  });

  it("converts white and black", () => {
    expect(hexToLab("#fff")?.l).toBeCloseTo(1, 3);
    expect(hexToLab("#000000")?.l).toBeCloseTo(0, 3);
    expect(oklchToLab("oklch(100% 0 0)")?.l).toBe(1);
  });

  it("finds the Tailwind color for its own hex", () => {
    // blue-600 is oklch(54.6% 0.245 262.881), #155dfc in sRGB.
    const match = nearestInPalette("#155dfc", palette);
    expect(match?.name).toBe("blue-600");
    expect(match?.distance).toBeLessThan(0.012);
  });

  it("finds a near color for an off-palette hex", () => {
    const match = nearestInPalette("#2f5bff", palette);
    expect(match?.name.startsWith("blue")).toBe(true);
  });

  it("returns null for values it can't read", () => {
    expect(nearestInPalette("var(--x)", palette)).toBeNull();
  });
});
