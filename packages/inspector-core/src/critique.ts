/**
 * AI design critique: what Kestrel sends a model about one area of a page, and how it reads the
 * answer. Pure: the page measures, the panel calls the model, this file only shapes text.
 */

export type CritiqueScope = "selection" | "screen";

export const SEVERITIES = ["high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CATEGORIES = [
  "spacing",
  "alignment",
  "hierarchy",
  "typography",
  "color",
  "contrast",
  "consistency",
  "touch",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Measured styles worth a designer's eye, in px and hex. Absent means unset or default. */
export interface CritiqueStyles {
  background?: string;
  border?: string;
  color?: string;
  /** Text contrast against what's behind it, e.g. 3.2 for 3.2:1. Text elements only. */
  contrast?: number;
  /** Layout details for explaining a specific problem, already written as "align-items center". */
  extra?: string[];
  font?: { lineHeight: number | null; size: number; weight: number };
  gap?: number;
  /** "flex row", "flex col", "grid". */
  layout?: string;
  margin?: [number, number, number, number];
  padding?: [number, number, number, number];
  radius?: number;
  shadow?: boolean;
}

export interface CritiqueElement {
  box: { h: number; w: number; x: number; y: number };
  classes: string[];
  /** Nesting under the area's root, for indenting the list. */
  depth: number;
  label: string;
  /** e0 is always the area itself. */
  ref: string;
  styles: CritiqueStyles;
  tag: string;
  text: string | null;
}

export interface CritiqueRequest {
  area: { height: number; width: number };
  elements: CritiqueElement[];
  /** What the person wants looked at, in their words. */
  focus: string;
  page: { title: string; url: string };
  scope: CritiqueScope;
  /** The selected element's ref, for the selection scope. */
  selectedRef: string | null;
}

export interface CritiqueFix {
  add: string[];
  remove: string[];
}

export interface CritiquePoint {
  category: Category;
  detail: string;
  fix: CritiqueFix | null;
  id: string;
  /** The element the point is about, or null for the area as a whole. */
  ref: string | null;
  severity: Severity;
  title: string;
}

export interface Critique {
  points: CritiquePoint[];
  summary: string;
}

const MAX_POINTS = 8;
const MAX_FIX_CLASSES = 8;

export const CRITIQUE_SYSTEM = `You are a senior product designer reviewing part of a web UI built with Tailwind CSS (often shadcn/ui). You get a picture of the area and a list of its elements with measured boxes, classes and computed styles.

Find what a careful designer would fix:
- spacing: uneven gaps, cramped or loose padding, values off the 4px grid
- alignment: edges, centers or baselines that almost line up
- hierarchy: what reads first, weak or competing emphasis
- typography: size steps, line height, line length, weight
- color and contrast: text below WCAG AA (4.5:1, or 3:1 for 24px+ or bold 18.66px+), too many accents
- consistency: the same kind of thing styled differently
- touch: targets smaller than 44px

Rules:
- Ground every point in what you see or measure, and quote the numbers ("12px here, 16px between the other cards").
- Point at the element by its ref (e3). Use null only for a point about the whole area.
- At most ${MAX_POINTS} points, most important first. Skip nitpicks. If the design is solid, say so and return few or none.
- fix: Tailwind classes to add and remove on that one element, built from its existing classes, the default Tailwind scale, and the page's own tokens when its classes use them (bg-primary, text-muted-foreground). If no class change on that one element fixes it, fix is null and the detail says what to do.
- Plain words, no praise padding. title: under 10 words. detail: one or two sentences.

Reply with JSON only: {"summary": string, "points": [{"ref": string|null, "severity": "high"|"medium"|"low", "category": ${CATEGORIES.map((c) => `"${c}"`).join("|")}, "title": string, "detail": string, "fix": {"add": string[], "remove": string[]}|null}]}`;

/** JSON schema of the reply, for models that support structured output. */
export const CRITIQUE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "points"],
  properties: {
    summary: { type: "string" },
    points: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ref", "severity", "category", "title", "detail", "fix"],
        properties: {
          ref: { type: ["string", "null"] },
          severity: { type: "string", enum: [...SEVERITIES] },
          category: { type: "string", enum: [...CATEGORIES] },
          title: { type: "string" },
          detail: { type: "string" },
          fix: {
            anyOf: [
              { type: "null" },
              {
                type: "object",
                additionalProperties: false,
                required: ["add", "remove"],
                properties: {
                  add: { type: "array", items: { type: "string" } },
                  remove: { type: "array", items: { type: "string" } },
                },
              },
            ],
          },
        },
      },
    },
  },
} as const;

const edges = ([t, r, b, l]: [number, number, number, number]) => {
  if (t === r && r === b && b === l) {
    return `${t}`;
  }
  if (t === b && l === r) {
    return `${t} ${r}`;
  }
  return `${t} ${r} ${b} ${l}`;
};

function styleLine(s: CritiqueStyles): string {
  const parts: string[] = [];
  if (s.layout) {
    parts.push(s.gap ? `${s.layout} gap ${s.gap}` : s.layout);
  }
  if (s.padding) {
    parts.push(`pad ${edges(s.padding)}`);
  }
  if (s.margin) {
    parts.push(`margin ${edges(s.margin)}`);
  }
  if (s.font) {
    const lh = s.font.lineHeight ? `/${s.font.lineHeight}` : "";
    parts.push(`font ${s.font.size}${lh} w${s.font.weight}`);
  }
  if (s.color) {
    parts.push(
      s.contrast ? `color ${s.color} (${s.contrast}:1)` : `color ${s.color}`
    );
  }
  if (s.background) {
    parts.push(`bg ${s.background}`);
  }
  if (s.border) {
    parts.push(`border ${s.border}`);
  }
  if (s.radius) {
    parts.push(`radius ${s.radius}`);
  }
  if (s.shadow) {
    parts.push("shadow");
  }
  if (s.extra?.length) {
    parts.push(...s.extra);
  }
  return parts.join(" · ");
}

/** One line per element, indented by nesting: what the model reads beside the picture. */
export function elementLine(e: CritiqueElement): string {
  const name = e.label === e.tag ? `<${e.tag}>` : `<${e.tag}> (${e.label})`;
  const text = e.text ? ` "${e.text}"` : "";
  const box = `@${e.box.x},${e.box.y} ${e.box.w}×${e.box.h}`;
  const classes = e.classes.length ? ` | ${e.classes.join(" ")}` : "";
  const styles = styleLine(e.styles);
  return `${"  ".repeat(e.depth)}${e.ref} ${name}${text} ${box}${classes}${styles ? ` | ${styles}` : ""}`;
}

/** The text that goes with the picture. */
export function critiquePrompt(request: CritiqueRequest): string {
  const where = request.page.title
    ? `${request.page.url} ("${request.page.title}")`
    : request.page.url;
  const selected = request.elements.find((e) => e.ref === request.selectedRef);
  const what =
    request.scope === "screen" || !selected
      ? "the visible part of the screen"
      : `the area around the selected element, ${selected.ref}`;
  const lines = [
    `Review ${what} on ${where}.`,
    `The area is ${request.area.width} × ${request.area.height} px; boxes are measured from its top-left corner.`,
  ];
  if (request.focus.trim()) {
    lines.push(`They asked you to look at: ${request.focus.trim()}`);
  }
  lines.push(
    "",
    'Elements: ref <tag> (component) "text" @x,y w×h | classes | measured styles',
    ...request.elements.map(elementLine)
  );
  return lines.join("\n");
}

const CLASS_NAME = /^[^\s"'`<>{}]{1,80}$/u;

function cleanClasses(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((c): c is string => typeof c === "string")
    .map((c) => c.trim())
    .filter((c) => CLASS_NAME.test(c))
    .slice(0, MAX_FIX_CLASSES);
}

function cleanFix(value: unknown): CritiqueFix | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const { add, remove } = value as { add?: unknown; remove?: unknown };
  const fix = { add: cleanClasses(add), remove: cleanClasses(remove) };
  return fix.add.length || fix.remove.length ? fix : null;
}

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

/** The JSON object in a reply, even when the model wrapped it in a code fence or prose. */
function jsonIn(reply: string): unknown {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("The model's reply had no JSON in it.");
  }
  return JSON.parse(reply.slice(start, end + 1));
}

/**
 * Reads the model's reply. Anything malformed is mended or dropped, never trusted: unknown refs
 * become null (the whole area), unknown severities and categories get a sensible default, and
 * class names that couldn't be classes are removed.
 */
export function parseCritique(
  reply: string,
  refs: readonly string[]
): Critique {
  const raw = jsonIn(reply) as { points?: unknown; summary?: unknown };
  const known = new Set(refs);
  const points: CritiquePoint[] = [];
  for (const item of Array.isArray(raw.points) ? raw.points : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const p = item as Record<string, unknown>;
    const title = text(p.title);
    if (!title) {
      continue;
    }
    const severity = SEVERITIES.includes(p.severity as Severity)
      ? (p.severity as Severity)
      : "medium";
    const category = CATEGORIES.includes(p.category as Category)
      ? (p.category as Category)
      : "consistency";
    const ref = typeof p.ref === "string" && known.has(p.ref) ? p.ref : null;
    points.push({
      id: `p${points.length + 1}`,
      ref,
      severity,
      category,
      title,
      detail: text(p.detail),
      // A fix needs an element to go on.
      fix: ref ? cleanFix(p.fix) : null,
    });
    if (points.length === MAX_POINTS) {
      break;
    }
  }
  return { summary: text(raw.summary), points };
}

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return (
    0.2126 * channel(Math.floor(n / 65_536) % 256) +
    0.7152 * channel(Math.floor(n / 256) % 256) +
    0.0722 * channel(n % 256)
  );
};

const HEX6 = /^#[0-9a-f]{6}/iu;

/** WCAG contrast ratio of two #rrggbb colors, to one decimal; null if either isn't one. */
export function contrastRatio(fg: string, bg: string): number | null {
  if (!(HEX6.test(fg) && HEX6.test(bg))) {
    return null;
  }
  const [a, b] = [luminance(fg), luminance(bg)];
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return Math.round(ratio * 10) / 10;
}
