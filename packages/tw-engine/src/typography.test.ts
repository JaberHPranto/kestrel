import { beforeAll, describe, expect, it } from "vitest";
import type { ThemeScales } from "./engine";
import { createTailwindEngine } from "./engine";
import { testSources } from "./test-sources";
import {
  currentTypeClass,
  setTypeClass,
  typeGroupOf,
  typeOptions,
} from "./typography";

let theme: ThemeScales;

beforeAll(async () => {
  ({ theme } = await createTailwindEngine(testSources));
});

describe("typeGroupOf", () => {
  it("tells size from color and alignment", () => {
    expect(typeGroupOf("text-sm", theme)).toBe("size");
    expect(typeGroupOf("text-sm/6", theme)).toBe("size");
    expect(typeGroupOf("text-[15px]", theme)).toBe("size");
    expect(typeGroupOf("text-center", theme)).toBe("align");
    expect(typeGroupOf("text-red-500", theme)).toBeNull();
    expect(typeGroupOf("text-[#667085]", theme)).toBeNull();
  });

  it("tells weight from font family", () => {
    expect(typeGroupOf("font-semibold", theme)).toBe("weight");
    expect(typeGroupOf("font-[550]", theme)).toBe("weight");
    expect(typeGroupOf("font-mono", theme)).toBeNull();
  });

  it("ignores classes with variants", () => {
    expect(typeGroupOf("md:text-lg", theme)).toBeNull();
  });
});

describe("setTypeClass", () => {
  it("replaces in place", () => {
    const classes = ["text-muted", "text-sm", "font-bold"];
    expect(setTypeClass(classes, "size", "text-lg", theme)).toEqual([
      "text-muted",
      "text-lg",
      "font-bold",
    ]);
  });

  it("adds at the end when the group isn't set", () => {
    expect(setTypeClass(["p-4"], "weight", "font-medium", theme)).toEqual([
      "p-4",
      "font-medium",
    ]);
  });

  it("removes with null and keeps variants", () => {
    expect(
      setTypeClass(["text-sm", "md:text-lg"], "size", null, theme)
    ).toEqual(["md:text-lg"]);
  });

  it("finds the current class", () => {
    expect(
      currentTypeClass(["text-[#111]", "text-base", "leading-7"], "size", theme)
    ).toBe("text-base");
  });
});

describe("typeOptions", () => {
  it("lists sizes smallest first with px and default line height", () => {
    const sizes = typeOptions("size", theme);
    expect(sizes[0]?.className).toBe("text-xs");
    expect(sizes.find((s) => s.className === "text-sm")?.detail).toBe(
      "14px / 20px"
    );
  });

  it("lists weights lightest first", () => {
    const weights = typeOptions("weight", theme).map((o) => o.className);
    expect(weights.indexOf("font-normal")).toBeLessThan(
      weights.indexOf("font-bold")
    );
  });
});
