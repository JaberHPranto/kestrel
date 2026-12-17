import { describe, expect, it } from "vitest";
import { spacingClass, spacingStep } from "./spacing";

describe("spacingStep", () => {
  it("maps pixels to scale steps", () => {
    expect(spacingStep(24)).toBe("6");
    expect(spacingStep(32)).toBe("8");
    expect(spacingStep(6)).toBe("1.5");
    expect(spacingStep(0)).toBe("0");
  });

  it("rejects values off the scale", () => {
    expect(spacingStep(13)).toBeNull();
    expect(spacingStep(5)).toBeNull();
  });

  it("tolerates float noise from computed styles", () => {
    expect(spacingStep(23.999_999)).toBe("6");
  });
});

describe("spacingClass", () => {
  it("builds scale classes", () => {
    expect(spacingClass("p", 24)).toEqual({ className: "p-6", onScale: true });
    expect(spacingClass("gap", 32)).toEqual({
      className: "gap-8",
      onScale: true,
    });
  });

  it("uses -px for a single pixel", () => {
    expect(spacingClass("mt", 1).className).toBe("mt-px");
  });

  it("negates margins only", () => {
    expect(spacingClass("mt", -16).className).toBe("-mt-4");
  });

  it("falls back to an arbitrary value", () => {
    expect(spacingClass("p", 13)).toEqual({
      className: "p-[13px]",
      onScale: false,
    });
  });

  it("respects a custom base", () => {
    expect(spacingClass("p", 20, 5).className).toBe("p-4");
  });
});
