import { describe, expect, it } from "vitest";
import type { Note } from "./notes";
import { classChange, elementReference, notesToPrompt } from "./notes";

const PAGE = "http://localhost:3000/today";

const heading: Note = {
  id: "a",
  createdAt: 1,
  page: PAGE,
  text: "This heading can be larger",
  target: {
    tag: "h2",
    label: "h2",
    text: "Today at a glance",
    context: "Card",
    classes: ["text-lg", "font-semibold"],
    selector: "main > section:nth-of-type(3) > h2",
    source: null,
  },
};

const card: Note = {
  id: "b",
  createdAt: 2,
  page: PAGE,
  text: "Padding can be decreased",
  target: {
    tag: "div",
    label: "Card",
    text: null,
    context: "#pricing",
    classes: ["rounded-xl", "p-4"],
    originalClasses: ["rounded-xl", "p-6"],
    selector: "section#pricing > div[data-slot=card]",
    source: "src/components/pricing.tsx:42",
  },
};

describe("elementReference", () => {
  it("leads with what it is and its text, and keeps the selector last", () => {
    expect(elementReference(heading.target, PAGE)).toBe(
      [
        '`<h2>` "Today at a glance" inside Card, on http://localhost:3000/today',
        "Selector: `main > section:nth-of-type(3) > h2`",
      ].join("\n")
    );
  });

  it("adds the source, and the shipped classes when there's no text to search for", () => {
    const reference = elementReference(card.target, PAGE);
    expect(reference.split("\n")).toEqual([
      "`<div>` (Card) inside #pricing, on http://localhost:3000/today",
      "Source: `src/components/pricing.tsx:42`",
      "Classes: `rounded-xl p-6`",
      "Selector: `section#pricing > div[data-slot=card]`",
    ]);
  });
});

describe("classChange", () => {
  it("lists removed and added classes", () => {
    expect(classChange(card.target)).toEqual({
      removed: ["p-6"],
      added: ["p-4"],
    });
  });

  it("is null without edits", () => {
    expect(classChange(heading.target)).toBeNull();
  });
});

describe("notesToPrompt", () => {
  it("is empty without notes", () => {
    expect(notesToPrompt([])).toBe("");
  });

  it("numbers notes in the order they were written", () => {
    const prompt = notesToPrompt([card, heading]);
    expect(prompt.startsWith(`Notes on ${PAGE}.`)).toBe(true);
    expect(prompt.indexOf("1. This heading")).toBeLessThan(
      prompt.indexOf("2. Padding")
    );
  });

  it("finds elements with text by their text alone", () => {
    const prompt = notesToPrompt([heading]);
    expect(prompt).toContain(
      '1. This heading can be larger\n   - `<h2>` "Today at a glance" inside Card'
    );
    expect(prompt).not.toContain("Classes:");
    expect(prompt).not.toContain("Selector:");
  });

  it("uses source, classes and change for elements without text", () => {
    const prompt = notesToPrompt([card]);
    expect(prompt).toContain("- `<div>` (Card) inside #pricing");
    expect(prompt).toContain("- Source: `src/components/pricing.tsx:42`");
    expect(prompt).toContain("- Class change: remove `p-6`, add `p-4`");
    expect(prompt).toContain("- Classes: `rounded-xl p-6`");
    expect(prompt).not.toContain("Selector:");
  });

  it("falls back to a selector without the app root", () => {
    const icon: Note = {
      ...heading,
      target: {
        ...heading.target,
        tag: "svg",
        label: "svg",
        text: null,
        classes: [],
        selector: "div#root > main > form > svg",
      },
    };
    expect(notesToPrompt([icon])).toContain("- Selector: `main > form > svg`");
  });

  it("leaves out long generated class lists", () => {
    const button: Note = {
      ...heading,
      target: {
        ...heading.target,
        text: null,
        classes: Array.from({ length: 12 }, (_, i) => `c-${i}`),
      },
    };
    expect(notesToPrompt([button])).not.toContain("Classes:");
  });

  it("words an automatic class-change entry as a request", () => {
    const prompt = notesToPrompt([{ ...card, auto: true, text: "" }]);
    expect(prompt).toContain("1. Make the class change I tried on the page");
    expect(prompt).toContain("- Class change: remove `p-6`, add `p-4`");
  });

  it("groups notes by page", () => {
    const other = { ...heading, id: "c", createdAt: 3, page: `${PAGE}/stats` };
    const prompt = notesToPrompt([heading, other]);
    expect(prompt).toContain(`## ${PAGE}\n`);
    expect(prompt).toContain(`## ${PAGE}/stats\n`);
    expect(prompt).toContain("2. This heading");
  });

  it("indents multi-line notes under their number", () => {
    const prompt = notesToPrompt([{ ...heading, text: "Larger\nand bolder" }]);
    expect(prompt).toContain("1. Larger\n   and bolder");
  });
});
