import { beforeAll, describe, expect, it } from "vitest";
import type { TailwindEngine } from "./engine";
import { createTailwindEngine } from "./engine";
import type { ComputedInput } from "./reverse";
import { suggestClasses } from "./reverse";
import { testSources } from "./test-sources";

const zero = { top: 0, right: 0, bottom: 0, left: 0 };
const base: ComputedInput = {
  display: "block",
  flexDirection: "row",
  alignItems: "normal",
  justifyContent: "normal",
  padding: zero,
  margin: zero,
  gap: null,
  fontSize: 16,
  lineHeight: 24,
  fontWeight: "400",
  color: "rgb(0, 0, 0)",
  backgroundColor: "rgba(0, 0, 0, 0)",
  borderRadius: 0,
  borderWidth: 0,
  borderColor: "rgb(0, 0, 0)",
};

let engine: TailwindEngine;
beforeAll(async () => {
  engine = await createTailwindEngine(testSources);
});

const classes = (input: Partial<ComputedInput>, profile = engine.profile) =>
  suggestClasses({ ...base, ...input }, { theme: engine.theme, profile }).map(
    (s) => s.className
  );

describe("suggestClasses", () => {
  it("rebuilds a shadcn-style card", () => {
    const result = classes({
      display: "flex",
      flexDirection: "column",
      gap: 12,
      padding: { top: 24, right: 24, bottom: 24, left: 24 },
      fontSize: 14,
      lineHeight: 20,
      backgroundColor: "rgb(255, 255, 255)",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "rgb(228, 228, 231)",
    });
    expect(result).toEqual(
      expect.arrayContaining([
        "flex",
        "flex-col",
        "gap-3",
        "p-6",
        "text-sm",
        "bg-white",
        "rounded-xl",
        "border",
        "border-zinc-200",
      ])
    );
    expect(result).not.toContain("leading-5");
  });

  it("splits uneven padding into axes", () => {
    expect(
      classes({ padding: { top: 8, right: 16, bottom: 8, left: 16 } })
    ).toEqual(expect.arrayContaining(["px-4", "py-2"]));
  });

  it("prefers the page's tokens over the palette", () => {
    const profile = {
      colors: { "muted-foreground": "oklch(0.556 0 0)" },
      radiusPx: 10,
    };
    const result = classes(
      { color: "oklch(0.556 0 0)", borderRadius: 10 },
      profile
    );
    expect(result).toContain("text-muted-foreground");
    expect(result).toContain("rounded-lg");
  });

  it("falls back to arbitrary values off the scale", () => {
    const result = classes({
      fontSize: 13,
      lineHeight: 19,
      backgroundColor: "rgb(18, 52, 86)",
    });
    expect(result).toContain("text-[13px]");
    expect(result).toContain("leading-[19px]");
    expect(result.some((c) => c.startsWith("bg-"))).toBe(true);
  });

  it("names line heights that differ from the size's default", () => {
    expect(classes({ fontSize: 14, lineHeight: 24 })).toContain("leading-6");
  });

  it("skips transparent backgrounds and normal weight", () => {
    const result = classes({});
    expect(result.some((c) => c.startsWith("bg-"))).toBe(false);
    expect(result).not.toContain("font-normal");
  });
});
