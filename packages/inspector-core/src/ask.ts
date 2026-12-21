/**
 * "Why is this off?": one question about one element, answered with the CSS that causes it.
 * Pure: the page measures, the panel calls the model, this file shapes the text both ways.
 */
import type { CritiqueElement, CritiqueFix } from "./critique";
import { elementLine } from "./critique";

export interface AskRequest {
  area: { height: number; width: number };
  elements: CritiqueElement[];
  page: { title: string; url: string };
  /** In the person's words. */
  question: string;
  selectedRef: string;
}

export interface AskCause {
  /** Why this property causes what they see. */
  explanation: string;
  property: string;
  /** The element the property is on, or null when it's about the area as a whole. */
  ref: string | null;
  value: string;
}

export interface AskAnswer {
  /** The cause in plain words. */
  answer: string;
  causes: AskCause[];
  fix: (CritiqueFix & { ref: string }) | null;
}

/** Ready-made questions for the usual suspects. */
export const COMMON_QUESTIONS = [
  "Why isn't this aligned with its neighbour?",
  "Why is there extra space here?",
  "Why is this a different size from the others?",
  "Why is this text cut off or wrapping?",
] as const;

/** Edges this close, but not equal, are probably meant to line up. */
const NEAR_MISS_PX = 8;
const MAX_NEAR_MISSES = 12;
const MAX_CAUSES = 5;
const MAX_FIX_CLASSES = 8;

type Box = CritiqueElement["box"];

const LINES = {
  left: (b: Box) => b.x,
  right: (b: Box) => b.x + b.w,
  top: (b: Box) => b.y,
  bottom: (b: Box) => b.y + b.h,
  "center x": (b: Box) => b.x + b.w / 2,
  "center y": (b: Box) => b.y + b.h / 2,
} as const;

const contains = (outer: Box, inner: Box) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.w >= inner.x + inner.w &&
  outer.y + outer.h >= inner.y + inner.h;

const round = (n: number) => Math.round(n * 10) / 10;

const HORIZONTAL = new Set(["left", "right", "center x"]);

/** "right of", "left of", "below" or "above", from which way the edge moved. */
function direction(line: string, delta: number): string {
  if (HORIZONTAL.has(line)) {
    return delta > 0 ? "right of" : "left of";
  }
  return delta > 0 ? "below" : "above";
}

/** The near misses between two boxes that don't hold one another. */
function missesBetween(
  selected: CritiqueElement,
  other: CritiqueElement
): { line: string; size: number }[] {
  const found: { line: string; size: number }[] = [];
  for (const [name, at] of Object.entries(LINES)) {
    const delta = round(at(selected.box) - at(other.box));
    const size = Math.abs(delta);
    if (size > 0 && size <= NEAR_MISS_PX) {
      const edge = name.startsWith("center") ? name : `${name} edge`;
      found.push({
        size,
        line: `${selected.ref}'s ${edge} is ${size}px ${direction(name, delta)} ${other.ref}'s ${edge}`,
      });
    }
  }
  return found;
}

/**
 * Where the selected element almost lines up with another one: "e4's left edge is 3px right of
 * e7's left edge". Measured here so the model starts from numbers, not from the picture.
 */
export function nearMisses(
  elements: readonly CritiqueElement[],
  selectedRef: string
): string[] {
  const selected = elements.find((e) => e.ref === selectedRef);
  if (!selected) {
    return [];
  }
  return elements
    .filter(
      (other) =>
        other !== selected &&
        !contains(other.box, selected.box) &&
        !contains(selected.box, other.box)
    )
    .flatMap((other) => missesBetween(selected, other))
    .sort((a, b) => a.size - b.size)
    .slice(0, MAX_NEAR_MISSES)
    .map((f) => f.line);
}

export const ASK_SYSTEM = `You are a senior frontend engineer who knows CSS layout and Tailwind CSS deeply. Someone points at one element on their page and asks why it looks off. You get a picture of the area with the element outlined in blue, a list of the elements with their measured boxes, classes and computed layout styles, and measurements of where the element almost lines up with others.

Explain the actual cause:
- Trace it to specific properties on specific elements (by ref): flex or grid alignment, margins, padding, gaps, line height, fixed or min/max sizes, flex-grow/shrink, positioning, transforms, text wrapping, or content of different lengths.
- Use the numbers you were given and quote them. Don't guess at what you can't see in the data; say so if the data doesn't explain it.
- Look beyond the element itself: the cause is often on a parent, a sibling, or a neighbour's different content.

Then give one fix: Tailwind classes to add and remove on one element, built from its existing classes. If no class change on one element fixes it, fix is null and the answer says what to change.

Plain words. answer: two to four sentences. At most ${MAX_CAUSES} causes, the main one first; each explanation is one sentence.

Reply with JSON only: {"answer": string, "causes": [{"ref": string|null, "property": string, "value": string, "explanation": string}], "fix": {"ref": string, "add": string[], "remove": string[]}|null}`;

/** JSON schema of the reply, for models that support structured output. */
export const ASK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "causes", "fix"],
  properties: {
    answer: { type: "string" },
    causes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ref", "property", "value", "explanation"],
        properties: {
          ref: { type: ["string", "null"] },
          property: { type: "string" },
          value: { type: "string" },
          explanation: { type: "string" },
        },
      },
    },
    fix: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["ref", "add", "remove"],
          properties: {
            ref: { type: "string" },
            add: { type: "array", items: { type: "string" } },
            remove: { type: "array", items: { type: "string" } },
          },
        },
      ],
    },
  },
} as const;

/** The text that goes with the picture. */
export function askPrompt(request: AskRequest): string {
  const where = request.page.title
    ? `${request.page.url} ("${request.page.title}")`
    : request.page.url;
  const misses = nearMisses(request.elements, request.selectedRef);
  return [
    `Question about ${request.selectedRef} on ${where}: ${request.question.trim()}`,
    `The area is ${request.area.width} × ${request.area.height} px; boxes are measured from its top-left corner. ${request.selectedRef} is outlined in blue in the picture.`,
    "",
    "Near misses (edges and centers within 8px of each other):",
    ...(misses.length ? misses.map((m) => `- ${m}`) : ["- none"]),
    "",
    'Elements: ref <tag> (component) "text" @x,y w×h | classes | measured styles',
    ...request.elements.map(elementLine),
  ].join("\n");
}

const CLASS_NAME = /^[^\s"'`<>{}]{1,80}$/u;

const words = (value: unknown, max = 600) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const classes = (value: unknown) =>
  Array.isArray(value)
    ? value
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim())
        .filter((c) => CLASS_NAME.test(c))
        .slice(0, MAX_FIX_CLASSES)
    : [];

const jsonIn = (reply: string): unknown => {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("The model's reply had no JSON in it.");
  }
  return JSON.parse(reply.slice(start, end + 1));
};

/** Reads the model's reply, keeping only what points at elements that exist. */
export function parseAnswer(reply: string, refs: readonly string[]): AskAnswer {
  const raw = jsonIn(reply) as {
    answer?: unknown;
    causes?: unknown;
    fix?: unknown;
  };
  const known = new Set(refs);
  const answer = words(raw.answer, 1200);
  if (!answer) {
    throw new Error("The model's reply had no answer in it.");
  }
  const causes: AskCause[] = [];
  for (const item of Array.isArray(raw.causes) ? raw.causes : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const c = item as Record<string, unknown>;
    const property = words(c.property, 80);
    if (!property) {
      continue;
    }
    causes.push({
      ref: typeof c.ref === "string" && known.has(c.ref) ? c.ref : null,
      property,
      value: words(c.value, 120),
      explanation: words(c.explanation),
    });
    if (causes.length === MAX_CAUSES) {
      break;
    }
  }
  let fix: AskAnswer["fix"] = null;
  if (raw.fix && typeof raw.fix === "object") {
    const f = raw.fix as Record<string, unknown>;
    const add = classes(f.add);
    const remove = classes(f.remove);
    if (
      typeof f.ref === "string" &&
      known.has(f.ref) &&
      (add.length || remove.length)
    ) {
      fix = { ref: f.ref, add, remove };
    }
  }
  return { answer, causes, fix };
}
