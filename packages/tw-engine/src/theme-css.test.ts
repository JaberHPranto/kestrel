import { describe, expect, it } from "vitest";
import { createTailwindEngine } from "./engine";
import { testSources } from "./test-sources";
import { extractThemeCss } from "./theme-css";

const GLOBALS = `
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;
  --primary: oklch(0.205 0 0);
}

/* the mapping shadcn generates */
@theme inline {
  --color-primary: var(--primary);
  --color-brand: #ff5a1f;
  --font-display: "Fraunces", serif;
}

@theme {
  --breakpoint-3xl: 120rem;
}

@layer base {
  * { @apply border-border; }
}
`;

describe("extractThemeCss", () => {
  it("keeps @theme blocks and @custom-variant, drops everything else", () => {
    const { css, tokens } = extractThemeCss(GLOBALS);
    expect(css).toContain("@theme inline");
    expect(css).toContain("--color-brand: #ff5a1f");
    expect(css).toContain("@theme {");
    expect(css).toContain("@custom-variant dark");
    expect(css).not.toContain(":root");
    expect(css).not.toContain("@import");
    expect(css).not.toContain("@layer");
    expect(tokens).toBe(4);
  });

  it("returns nothing for a stylesheet without a theme", () => {
    expect(extractThemeCss("body { margin: 0 }")).toEqual({
      css: "",
      tokens: 0,
    });
  });

  it("ignores commented-out theme blocks and braces inside strings", () => {
    const { css } = extractThemeCss(
      '/* @theme { --color-x: red; } */ .a::after { content: "}" } @theme { --color-y: blue; }'
    );
    expect(css).toBe("@theme { --color-y: blue; }");
  });
});

describe("a project's own theme in the engine", () => {
  it("adds custom tokens as utilities", async () => {
    const { css } = extractThemeCss(GLOBALS);
    const engine = await createTailwindEngine(testSources, {
      colors: {},
      radiusPx: null,
      themeCss: css,
    });
    expect(engine.classNames()).toContain("bg-brand");
    expect(engine.classNames()).toContain("font-display");
    expect(engine.cssFor("bg-brand")).toContain("#ff5a1f");
    expect(engine.build(["bg-brand"])).toContain("#ff5a1f");
  });
});
