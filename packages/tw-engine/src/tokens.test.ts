import { describe, expect, it } from "vitest";
import { parseLength, readTokenProfile, tokenThemeCss } from "./tokens";

describe("readTokenProfile", () => {
  it("keeps only the shadcn tokens a page defines", () => {
    const vars: Record<string, string> = {
      "--primary": " oklch(0.205 0 0)",
      "--muted-foreground": "oklch(0.556 0 0)",
      "--radius": "0.625rem",
      "--brand": "red",
    };
    const profile = readTokenProfile((name) => vars[name] ?? "");
    expect(profile.colors).toEqual({
      primary: "oklch(0.205 0 0)",
      "muted-foreground": "oklch(0.556 0 0)",
    });
    expect(profile.radiusPx).toBe(10);
  });
});

describe("parseLength", () => {
  it("reads px and rem", () => {
    expect(parseLength("12px")).toBe(12);
    expect(parseLength("0.625rem")).toBe(10);
    expect(parseLength("1rem", 10)).toBe(10);
    expect(parseLength("50%")).toBeNull();
  });
});

describe("tokenThemeCss", () => {
  it("maps tokens and radius steps into an inline theme", () => {
    const css = tokenThemeCss({ colors: { primary: "x" }, radiusPx: 10 });
    expect(css).toContain("--color-primary: var(--primary);");
    expect(css).toContain("--radius-lg: var(--radius);");
    expect(css).toContain("--radius-sm: calc(var(--radius) - 4px);");
  });

  it("is empty for a page without tokens", () => {
    expect(tokenThemeCss({ colors: {}, radiusPx: null })).toBe("");
  });
});
