import { beforeAll, describe, expect, it } from "vitest";
import { createTailwindEngine } from "./engine";
import { stepClass } from "./step";
import { testSources } from "./test-sources";

let names: string[] = [];

beforeAll(async () => {
  const engine = await createTailwindEngine(testSources);
  names = engine.classNames();
});

describe("stepClass", () => {
  it("steps spacing up and down", () => {
    expect(stepClass("gap-3", 1, names)).toBe("gap-4");
    expect(stepClass("gap-4", -1, names)).toBe("gap-3");
    expect(stepClass("mt-1", -1, names)).toBe("mt-0");
    expect(stepClass("gap-x-3", 1, names)).toBe("gap-x-4");
    expect(stepClass("p-1.5", 1, names)).toBe("p-2");
  });

  it("keeps variants and negatives", () => {
    expect(stepClass("md:p-4", 1, names)).toBe("md:p-5");
    expect(stepClass("-mt-2", 1, names)).toBe("-mt-3");
  });

  it("steps named scales", () => {
    expect(stepClass("text-xs", 1, names)).toBe("text-sm");
    expect(stepClass("font-medium", 1, names)).toBe("font-semibold");
    expect(stepClass("rounded-md", -1, names)).toBe("rounded-sm");
  });

  it("steps color shades", () => {
    expect(stepClass("bg-red-500", 1, names)).toBe("bg-red-600");
  });

  it("returns null when there is no scale or no next step", () => {
    expect(stepClass("text-[#667085]", 1, names)).toBeNull();
    expect(stepClass("flex", 1, names)).toBeNull();
    expect(stepClass("p-0", -1, names)).toBeNull();
  });
});
