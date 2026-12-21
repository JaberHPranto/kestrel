import { describe, expect, it } from "vitest";
import type { AskRequest } from "./ask";
import { askPrompt, nearMisses, parseAnswer } from "./ask";
import type { CritiqueElement } from "./critique";

const el = (
  ref: string,
  box: CritiqueElement["box"],
  extra: Partial<CritiqueElement> = {}
): CritiqueElement => ({
  ref,
  tag: "div",
  label: "div",
  text: null,
  depth: 1,
  box,
  classes: [],
  styles: {},
  ...extra,
});

// Two cards side by side; the first card's button sits 4px lower than the second's.
const row = el("e0", { x: 0, y: 0, w: 680, h: 300 }, { depth: 0 });
const cardA = el("e1", { x: 0, y: 0, w: 320, h: 300 });
const cardB = el("e2", { x: 360, y: 0, w: 320, h: 300 });
const buttonA = el(
  "e3",
  { x: 24, y: 240, w: 272, h: 40 },
  {
    tag: "button",
    label: "Button",
    text: "Get started",
    depth: 2,
    classes: ["mt-4", "h-10"],
    styles: { margin: [16, 0, 0, 0], extra: ["align-self stretch"] },
  }
);
const buttonB = el(
  "e4",
  { x: 384, y: 236, w: 272, h: 40 },
  { tag: "button", label: "Button", text: "Contact sales", depth: 2 }
);
const elements = [row, cardA, buttonA, cardB, buttonB];

describe("nearMisses", () => {
  it("finds edges that almost line up, nearest first, and skips the element's own boxes", () => {
    expect(nearMisses(elements, "e3")).toEqual([
      "e3's top edge is 4px below e4's top edge",
      "e3's bottom edge is 4px below e4's bottom edge",
      "e3's center y is 4px below e4's center y",
    ]);
  });

  it("is empty for an unknown ref", () => {
    expect(nearMisses(elements, "e99")).toEqual([]);
  });
});

describe("askPrompt", () => {
  const request: AskRequest = {
    page: { url: "http://localhost:3000/pricing", title: "Pricing" },
    area: { width: 680, height: 300 },
    elements,
    question: "Why isn't this lined up with the other button? ",
    selectedRef: "e3",
  };

  it("carries the question, the near misses and the elements with their layout details", () => {
    const prompt = askPrompt(request);
    expect(prompt).toContain(
      'Question about e3 on http://localhost:3000/pricing ("Pricing"): Why isn\'t this lined up with the other button?'
    );
    expect(prompt).toContain("- e3's top edge is 4px below e4's top edge");
    expect(prompt).toContain(
      '    e3 <button> (Button) "Get started" @24,240 272×40 | mt-4 h-10 | margin 16 0 0 0 · align-self stretch'
    );
  });

  it("says when nothing nearly lines up", () => {
    expect(
      askPrompt({ ...request, elements: [row], selectedRef: "e0" })
    ).toContain("- none");
  });
});

describe("parseAnswer", () => {
  it("reads causes and a fix on a known element", () => {
    const answer = parseAnswer(
      JSON.stringify({
        answer:
          "The first card's text wraps to two lines, so its button starts 4px lower.",
        causes: [
          {
            ref: "e3",
            property: "margin-top",
            value: "16px",
            explanation:
              "mt-4 pushes it down from content of a different height.",
          },
          { ref: "e42", property: "height", value: "auto", explanation: "x" },
          { ref: "e1", property: "", value: "", explanation: "no property" },
        ],
        fix: { ref: "e3", add: ["mt-auto"], remove: ["mt-4", "<bad>"] },
      }),
      ["e0", "e1", "e3"]
    );
    expect(answer.answer).toContain("wraps to two lines");
    expect(answer.causes.map((c) => [c.ref, c.property])).toEqual([
      ["e3", "margin-top"],
      [null, "height"],
    ]);
    expect(answer.fix).toEqual({
      ref: "e3",
      add: ["mt-auto"],
      remove: ["mt-4"],
    });
  });

  it("drops a fix for an element it doesn't know", () => {
    const answer = parseAnswer(
      '{"answer": "x", "causes": [], "fix": {"ref": "e9", "add": ["p-4"], "remove": []}}',
      ["e0"]
    );
    expect(answer.fix).toBeNull();
  });

  it("refuses a reply without an answer", () => {
    expect(() => parseAnswer('{"causes": []}', [])).toThrow("no answer");
  });
});
