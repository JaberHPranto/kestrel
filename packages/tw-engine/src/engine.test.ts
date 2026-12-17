import { describe, expect, it } from "vitest";
import { createTailwindEngine } from "./engine";
import { testSources } from "./test-sources";

describe("createTailwindEngine", () => {
  it("knows the default utilities", async () => {
    const engine = await createTailwindEngine(testSources);
    expect(engine.classNames()).toContain("p-6");
    expect(engine.cssFor("p-6")).toContain("padding");
    expect(engine.cssFor("not-a-class")).toBeNull();
  });

  it("builds unlayered CSS with values inlined, so it can be injected into any page", async () => {
    const engine = await createTailwindEngine(testSources);
    const css = engine.build(["bg-red-500", "hover:underline"]);
    expect(css).toContain("oklch(63.7% 0.237 25.331)");
    expect(css).not.toContain("@layer");
    expect(css).not.toContain("--color-red-500");
    expect(css).toContain(":hover");
  });

  it("adds shadcn token utilities from the page profile", async () => {
    const engine = await createTailwindEngine(testSources, {
      colors: { primary: "oklch(0.2 0 0)" },
      radiusPx: 10,
    });
    expect(engine.classNames()).toContain("bg-primary");
    expect(engine.build(["bg-primary"])).toContain("var(--primary)");
    expect(engine.build(["rounded-lg"])).toContain("var(--radius)");
  });

  it("exposes the theme scales used for reverse mapping", async () => {
    const engine = await createTailwindEngine(testSources);
    expect(engine.theme.fontSizes.get("sm")?.size).toBe("0.875rem");
    expect(engine.theme.colors.get("red-500")).toBe(
      "oklch(63.7% 0.237 25.331)"
    );
  });
});
