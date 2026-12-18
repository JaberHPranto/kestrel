import { describe, expect, it } from "vitest";
import type { CritiqueElement, CritiqueRequest } from "./critique";
import {
  contrastRatio,
  critiquePrompt,
  elementLine,
  parseCritique,
} from "./critique";

const card: CritiqueElement = {
  ref: "e0",
  tag: "div",
  label: "Card",
  text: null,
  depth: 0,
  box: { x: 0, y: 0, w: 320, h: 300 },
  classes: ["rounded-xl", "border", "p-6"],
  styles: {
    layout: "flex col",
    gap: 12,
    padding: [24, 24, 24, 24],
    background: "#ffffff",
    radius: 12,
  },
};

const price: CritiqueElement = {
  ref: "e1",
  tag: "p",
  label: "p",
  text: "$29",
  depth: 1,
  box: { x: 24, y: 60, w: 272, h: 28 },
  classes: ["text-2xl"],
  styles: {
    font: { size: 24, lineHeight: 32, weight: 600 },
    color: "#9ca3af",
    contrast: 2.5,
  },
};

const request: CritiqueRequest = {
  scope: "selection",
  page: { url: "http://localhost:3000/pricing", title: "Pricing" },
  area: { width: 320, height: 300 },
  elements: [card, price],
  focus: "the price feels weak",
  selectedRef: "e0",
};

describe("elementLine", () => {
  it("packs an element into one indented line with its measured styles", () => {
    expect(elementLine(card)).toBe(
      "e0 <div> (Card) @0,0 320×300 | rounded-xl border p-6 | flex col gap 12 · pad 24 · bg #ffffff · radius 12"
    );
    expect(elementLine(price)).toBe(
      '  e1 <p> "$29" @24,60 272×28 | text-2xl | font 24/32 w600 · color #9ca3af (2.5:1)'
    );
  });
});

describe("critiquePrompt", () => {
  it("says what to review, the focus, and lists the elements", () => {
    const prompt = critiquePrompt(request);
    expect(prompt).toContain(
      'Review the area around the selected element, e0 on http://localhost:3000/pricing ("Pricing").'
    );
    expect(prompt).toContain("They asked you to look at: the price feels weak");
    expect(prompt).toContain('  e1 <p> "$29"');
  });

  it("leaves the focus out when there isn't one", () => {
    expect(critiquePrompt({ ...request, focus: " " })).not.toContain(
      "They asked"
    );
  });
});

describe("parseCritique", () => {
  it("reads a reply wrapped in a code fence", () => {
    const reply = `Here you go:\n\`\`\`json\n${JSON.stringify({
      summary: "Solid card, weak price.",
      points: [
        {
          ref: "e1",
          severity: "high",
          category: "contrast",
          title: "Price text is too faint",
          detail: "2.5:1 against white; needs 3:1 at this size.",
          fix: { add: ["text-gray-700"], remove: ["text-gray-400"] },
        },
      ],
    })}\n\`\`\``;
    const critique = parseCritique(reply, ["e0", "e1"]);
    expect(critique.summary).toBe("Solid card, weak price.");
    expect(critique.points).toEqual([
      {
        id: "p1",
        ref: "e1",
        severity: "high",
        category: "contrast",
        title: "Price text is too faint",
        detail: "2.5:1 against white; needs 3:1 at this size.",
        fix: { add: ["text-gray-700"], remove: ["text-gray-400"] },
      },
    ]);
  });

  it("mends what it can and drops what it can't trust", () => {
    const critique = parseCritique(
      JSON.stringify({
        summary: 3,
        points: [
          { title: "" },
          {
            ref: "e99",
            severity: "urgent",
            category: "vibes",
            title: "Unknown element",
            detail: "x",
            fix: { add: ["p-6"], remove: [] },
          },
          {
            ref: "e0",
            severity: "low",
            category: "spacing",
            title: "Bad classes",
            detail: "",
            fix: { add: ["p-6", "<script>", "a b"], remove: [] },
          },
          {
            ref: "e0",
            severity: "low",
            category: "spacing",
            title: "Empty fix",
            detail: "",
            fix: { add: [], remove: [] },
          },
        ],
      }),
      ["e0"]
    );
    expect(critique.summary).toBe("");
    expect(critique.points.map((p) => [p.ref, p.severity, p.category])).toEqual(
      [
        [null, "medium", "consistency"],
        ["e0", "low", "spacing"],
        ["e0", "low", "spacing"],
      ]
    );
    // No element, no fix; junk class names removed; an empty fix is no fix.
    expect(critique.points[0]?.fix).toBeNull();
    expect(critique.points[1]?.fix).toEqual({ add: ["p-6"], remove: [] });
    expect(critique.points[2]?.fix).toBeNull();
  });

  it("caps the number of points", () => {
    const points = Array.from({ length: 12 }, (_, i) => ({
      ref: null,
      severity: "low",
      category: "spacing",
      title: `Point ${i}`,
      detail: "",
      fix: null,
    }));
    expect(
      parseCritique(JSON.stringify({ summary: "", points }), []).points
    ).toHaveLength(8);
  });

  it("says so when there's no JSON", () => {
    expect(() => parseCritique("Sorry, I can't.", [])).toThrow("no JSON");
  });
});

describe("contrastRatio", () => {
  it("matches WCAG's numbers", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
    expect(contrastRatio("#767676", "#ffffff")).toBe(4.5);
    expect(contrastRatio("red", "#ffffff")).toBeNull();
  });
});
