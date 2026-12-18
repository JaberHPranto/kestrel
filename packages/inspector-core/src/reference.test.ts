import { describe, expect, it } from "vitest";
import type { ReferenceItem } from "./reference";
import {
  referenceClipboardPrompt,
  referenceFiles,
  referencePrompt,
  referenceSlug,
  referencesRequest,
} from "./reference";

const card: ReferenceItem = {
  id: "3f9a1c2b-0000",
  kind: "component",
  title: 'Card "Team $79 Contact sales"',
  createdAt: Date.UTC(2026, 11, 18, 6),
  source: { url: "https://example.com/pricing", title: "Pricing · Example" },
  tags: ["pricing", "card"],
  note: "Like the button weight",
  size: { width: 320, height: 300 },
  hasImage: true,
  jsx: '<div className="card">…</div>',
};

const icon: ReferenceItem = {
  ...card,
  id: "aa11bb22",
  kind: "svg",
  title: "SVG 16×16",
  tags: [],
  note: "",
  hasImage: false,
  jsx: undefined,
  svg: "<svg/>",
};

describe("referenceSlug", () => {
  it("is readable and ends with part of the id", () => {
    expect(referenceSlug(card)).toBe("card-team-79-contact-sales-3f9a1c");
  });

  it("falls back when the title has no letters", () => {
    expect(referenceSlug({ id: "abc", title: "★★" })).toBe("reference-abc");
  });
});

describe("referenceFiles", () => {
  it("lists only what the item has", () => {
    expect(referenceFiles(card)).toEqual([
      "reference.png",
      "original.jsx",
      "PROMPT.md",
    ]);
    expect(referenceFiles(icon)).toEqual(["icon.svg", "PROMPT.md"]);
  });
});

describe("referencePrompt", () => {
  it("says where it came from, the note, the files and what to do", () => {
    const prompt = referencePrompt(card);
    expect(prompt).toContain('# Build: Card "Team $79 Contact sales"');
    expect(prompt).toContain(
      'Saved with Kestrel from https://example.com/pricing ("Pricing · Example") on 18 Dec 2026. Size: 320 × 300 px.'
    );
    expect(prompt).toContain("Note: Like the button weight");
    expect(prompt).toContain("Tags: pricing, card");
    expect(prompt).toContain("- `reference.png`: how it looked");
    expect(prompt).toContain("- `original.jsx`: its markup");
    expect(prompt).toContain("Build this as a component in this project.");
  });

  it("asks for an icon to be added the project's way", () => {
    const prompt = referencePrompt(icon);
    expect(prompt).not.toContain("Note:");
    expect(prompt).toContain("- `icon.svg`: the icon itself.");
    expect(prompt).toContain(
      "Add this icon the way this project handles icons"
    );
  });
});

describe("referenceClipboardPrompt", () => {
  it("inlines the markup and asks for the attached picture, with no files to find", () => {
    const prompt = referenceClipboardPrompt(card);
    expect(prompt).toContain('# Build: Card "Team $79 Contact sales"');
    expect(prompt).toContain("Note: Like the button weight");
    expect(prompt).toContain("The image attached to this message");
    expect(prompt).toContain('```jsx\n<div className="card">…</div>\n```');
    expect(prompt).not.toContain("original.jsx");
    expect(prompt).not.toContain("reference.png");
    expect(prompt).toContain("Build this as a component in this project.");
  });

  it("inlines an icon and doesn't mention a picture it doesn't have", () => {
    const prompt = referenceClipboardPrompt(icon);
    expect(prompt).toContain("```svg\n<svg/>\n```");
    expect(prompt).not.toContain("image attached");
    expect(prompt).toContain(
      "Add this icon the way this project handles icons"
    );
  });
});

describe("referencesRequest", () => {
  it("points at one folder", () => {
    expect(referencesRequest([card])).toBe(
      "Build the reference in .kestrel/references/card-team-79-contact-sales-3f9a1c/. Read its PROMPT.md first."
    );
  });

  it("lists several", () => {
    const request = referencesRequest([card, icon]);
    expect(request).toContain(
      "- .kestrel/references/card-team-79-contact-sales-3f9a1c/ (Card"
    );
    expect(request).toContain(
      "- .kestrel/references/svg-16-16-aa11bb/ (SVG 16×16)"
    );
  });
});
