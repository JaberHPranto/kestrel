import { describe, expect, it } from "vitest";
import type { Note } from "./notes";
import { classChange, notesToPrompt } from "./notes";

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
    expect(prompt.startsWith(`I reviewed the UI at ${PAGE}`)).toBe(true);
    expect(prompt.indexOf("1. This heading")).toBeLessThan(
      prompt.indexOf("2. Padding")
    );
  });

  it("describes the element so it can be found in code", () => {
    const prompt = notesToPrompt([heading]);
    expect(prompt).toContain(
      '- Element: `<h2>` with the text "Today at a glance" inside Card'
    );
    expect(prompt).toContain("- Classes: `text-lg font-semibold`");
    expect(prompt).toContain(
      "- Selector: `main > section:nth-of-type(3) > h2`"
    );
    expect(prompt).not.toContain("Source:");
  });

  it("shows shipped classes, the tried change and the source", () => {
    const prompt = notesToPrompt([card]);
    expect(prompt).toContain("- Element: `<div>` (Card) inside #pricing");
    expect(prompt).toContain("- Source: `src/components/pricing.tsx:42`");
    expect(prompt).toContain("- Classes: `rounded-xl p-6`");
    expect(prompt).toContain(
      "- I tried this on the page and liked it: removed `p-6`, added `p-4`"
    );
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
