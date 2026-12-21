import type {
  CritiqueElement,
  CritiqueRequest,
  CritiqueScope,
  CritiqueStyles,
} from "@kestrel/inspector-core";
import { contrastRatio, describeElement } from "@kestrel/inspector-core";
import { cssColorToHex } from "../../lib/css-color";
import { currentClassesOf, originalClassesOf } from "../editor/page-editor";
import { visibleText } from "../notes/capture";
import { captureElement, captureViewport } from "../yoink/capture";

/** Enough to see the structure; more only costs tokens and attention. */
/** A design review of one scope, or a question about the selected element. */
export type Purpose = CritiqueScope | "question";

const MAX_ELEMENTS: Record<Purpose, number> = {
  question: 70,
  selection: 60,
  screen: 90,
};
/** Climb at most this far from the selection to find its section. */
const SECTION_DEPTH = 4;
/** A section bigger than this many times the selection is no longer its surroundings. */
const SECTION_GROWTH = 12;
/** How much bigger the next level up may be and still count as the question's neighbourhood. */
const QUESTION_GROWTH = 4.5;
const SECTION_MARKS =
  "section, article, form, nav, header, footer, aside, li, dialog, [data-slot=card], [role=dialog]";
/** Pictures larger than this on their long side only cost more; models scale them down anyway. */
const MAX_PICTURE_SIDE = 1568;
const TEXT_TAGS = new Set([
  "a",
  "button",
  "label",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "li",
  "td",
  "th",
  "dt",
  "dd",
  "figcaption",
  "summary",
]);
const MEDIA_TAGS = new Set([
  "img",
  "svg",
  "video",
  "canvas",
  "input",
  "select",
  "textarea",
]);
const SPACES = /\s+/gu;

/** The elements of the latest review, by ref, so the panel can point at them. */
let refs = new Map<string, Element>();

export const elementForRef = (ref: string) => {
  const el = refs.get(ref);
  return el?.isConnected ? el : null;
};

const px = (value: string) => Math.round(Number.parseFloat(value) || 0);

function fourSides(
  style: CSSStyleDeclaration,
  kind: "padding" | "margin"
): [number, number, number, number] | undefined {
  const sides: [number, number, number, number] = [
    px(style.getPropertyValue(`${kind}-top`)),
    px(style.getPropertyValue(`${kind}-right`)),
    px(style.getPropertyValue(`${kind}-bottom`)),
    px(style.getPropertyValue(`${kind}-left`)),
  ];
  return sides.some((n) => n !== 0) ? sides : undefined;
}

/** The first solid background at or behind the element. */
function backdrop(el: Element): string {
  for (let node: Element | null = el; node; node = node.parentElement) {
    const hex = cssColorToHex(window.getComputedStyle(node).backgroundColor);
    if (hex) {
      return hex;
    }
  }
  return "#ffffff";
}

/** Text that is the element's own, not its children's, so containers don't repeat their content. */
function ownText(el: Element): string | null {
  const tag = el.tagName.toLowerCase();
  if (TEXT_TAGS.has(tag) || MEDIA_TAGS.has(tag)) {
    return visibleText(el);
  }
  let text = "";
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? "";
    }
  }
  text = text.replace(SPACES, " ").trim();
  return text ? visibleText(el) : null;
}

const DEFAULTS: Record<string, readonly string[]> = {
  "justify-content": ["normal", "flex-start", "start"],
  "align-items": ["normal", "stretch"],
  "align-self": ["auto"],
  "justify-self": ["auto"],
  "flex-wrap": ["nowrap"],
  flex: ["0 1 auto"],
  position: ["static"],
  transform: ["none"],
  "min-width": ["0px", "auto"],
  "max-width": ["none"],
  "min-height": ["0px", "auto"],
  "max-height": ["none"],
  "box-sizing": ["border-box"],
  "vertical-align": ["baseline"],
  "white-space": ["normal"],
  overflow: ["visible"],
  "text-overflow": ["clip"],
  "text-align": ["start", "left"],
  "-webkit-line-clamp": ["none"],
  "grid-template-columns": ["none"],
  order: ["0"],
};
const INLINE_DISPLAYS = new Set([
  "inline",
  "inline-block",
  "inline-flex",
  "inline-grid",
  "table-cell",
  "contents",
]);
const MAX_VALUE = 60;

/**
 * The layout properties that usually explain "why is this off": alignment in flex and grid,
 * flex sizing, positioning, size limits, wrapping and clipping. Only values that aren't defaults.
 */
/** Which layout properties matter for this element, given its own and its parent's display. */
function wantedProperties(el: Element, style: CSSStyleDeclaration): string[] {
  const parentDisplay = el.parentElement
    ? window.getComputedStyle(el.parentElement).display
    : "";
  const inFlexOrGrid =
    parentDisplay.includes("flex") || parentDisplay.includes("grid");
  const isFlexOrGrid =
    style.display.includes("flex") || style.display.includes("grid");
  return [
    ...(isFlexOrGrid ? ["justify-content", "align-items", "flex-wrap"] : []),
    ...(style.display.includes("grid") ? ["grid-template-columns"] : []),
    ...(inFlexOrGrid ? ["align-self", "justify-self", "flex", "order"] : []),
    "position",
    "transform",
    "min-width",
    "max-width",
    "min-height",
    "max-height",
    "box-sizing",
    ...(INLINE_DISPLAYS.has(style.display) ? ["vertical-align"] : []),
    "white-space",
    "overflow",
    "text-overflow",
    "text-align",
    "-webkit-line-clamp",
  ];
}

function layoutExtras(el: Element, style: CSSStyleDeclaration): string[] {
  const extras: string[] = [];
  if (INLINE_DISPLAYS.has(style.display)) {
    extras.push(`display ${style.display}`);
  }
  const wanted = wantedProperties(el, style);
  for (const name of wanted) {
    const value = style.getPropertyValue(name).trim();
    if (value && !DEFAULTS[name]?.includes(value)) {
      extras.push(
        `${name} ${value.length > MAX_VALUE ? `${value.slice(0, MAX_VALUE)}…` : value}`
      );
    }
  }
  if (style.position !== "static") {
    for (const side of ["top", "right", "bottom", "left"] as const) {
      const value = style.getPropertyValue(side);
      if (value !== "auto") {
        extras.push(`${side} ${value}`);
      }
    }
  }
  return extras;
}

/** Font, color and contrast, for elements with words of their own. */
function textStyles(el: Element, style: CSSStyleDeclaration): CritiqueStyles {
  const lineHeight = Number.parseFloat(style.lineHeight);
  const s: CritiqueStyles = {
    font: {
      size: Math.round(Number.parseFloat(style.fontSize) * 10) / 10,
      lineHeight: Number.isFinite(lineHeight) ? Math.round(lineHeight) : null,
      weight: Number.parseInt(style.fontWeight, 10) || 400,
    },
  };
  const color = cssColorToHex(style.color);
  if (color) {
    s.color = color;
    s.contrast = contrastRatio(color, backdrop(el)) ?? undefined;
  }
  return s;
}

/** Background, border, radius and shadow: what the box draws. */
function boxStyles(style: CSSStyleDeclaration): CritiqueStyles {
  const s: CritiqueStyles = {};
  const background = cssColorToHex(style.backgroundColor);
  if (background) {
    s.background = background;
  }
  const borderWidth = px(style.borderTopWidth);
  if (borderWidth && style.borderTopStyle !== "none") {
    s.border =
      `${borderWidth}px ${cssColorToHex(style.borderTopColor) ?? ""}`.trim();
  }
  if (px(style.borderTopLeftRadius)) {
    s.radius = px(style.borderTopLeftRadius);
  }
  if (style.boxShadow && style.boxShadow !== "none") {
    s.shadow = true;
  }
  return s;
}

function stylesOf(
  el: Element,
  text: string | null,
  detailed = false
): CritiqueStyles {
  const style = window.getComputedStyle(el);
  const s: CritiqueStyles = {};
  if (style.display.includes("flex")) {
    s.layout = style.flexDirection.startsWith("column")
      ? "flex col"
      : "flex row";
  } else if (style.display.includes("grid")) {
    s.layout = "grid";
  }
  if (s.layout && px(style.gap)) {
    s.gap = px(style.gap);
  }
  s.padding = fourSides(style, "padding");
  s.margin = fourSides(style, "margin");
  Object.assign(s, text ? textStyles(el, style) : {}, boxStyles(style));
  const extra = detailed ? layoutExtras(el, style) : [];
  if (extra.length) {
    s.extra = extra;
  }
  return s;
}

/** Worth showing the model: it has words, is media or a control, or draws a box of its own. */
function isMeaningful(el: Element, text: string | null): boolean {
  if (text || MEDIA_TAGS.has(el.tagName.toLowerCase())) {
    return true;
  }
  const style = window.getComputedStyle(el);
  return (
    cssColorToHex(style.backgroundColor) !== null ||
    (px(style.borderTopWidth) > 0 && style.borderTopStyle !== "none") ||
    style.boxShadow !== "none" ||
    ((style.display.includes("flex") || style.display.includes("grid")) &&
      el.children.length > 1)
  );
}

const isShown = (el: Element, rect: DOMRect) => {
  if (rect.width < 1 || rect.height < 1) {
    return false;
  }
  const style = window.getComputedStyle(el);
  return style.visibility !== "hidden" && Number(style.opacity) > 0;
};

/** The selection's section: the nearest card, list item, form or landmark around it, not too far up. */
function sectionAround(el: Element): Element {
  const areaOf = (target: Element) => {
    const r = target.getBoundingClientRect();
    return r.width * r.height;
  };
  const own = Math.max(1, areaOf(el));
  const marked = el.parentElement?.closest(SECTION_MARKS);
  if (
    marked &&
    marked !== document.body &&
    areaOf(marked) <= own * SECTION_GROWTH
  ) {
    return marked;
  }
  let best: Element = el;
  let node = el.parentElement;
  for (let depth = 0; node && depth < SECTION_DEPTH; depth += 1) {
    if (node === document.body || areaOf(node) > own * SECTION_GROWTH) {
      break;
    }
    best = node;
    node = node.parentElement;
  }
  return best;
}

interface Region {
  height: number;
  left: number;
  root: Element;
  top: number;
  width: number;
}

/** Around the selection, one level wider than its section, so its neighbours come along. */
function questionRoot(selected: Element): Element {
  const section = sectionAround(selected);
  const base =
    section === selected ? (selected.parentElement ?? selected) : section;
  const parent = base.parentElement;
  if (
    !parent ||
    parent === document.body ||
    parent === document.documentElement
  ) {
    return base;
  }
  const areaOf = (target: Element) => {
    const r = target.getBoundingClientRect();
    return r.width * r.height;
  };
  // A row of three or four cards is still "the neighbours"; a whole page section isn't.
  return areaOf(parent) <= areaOf(base) * QUESTION_GROWTH ? parent : base;
}

function regionFor(scope: Purpose, selected: Element | null): Region {
  if (scope !== "screen" && selected) {
    const root =
      scope === "question" ? questionRoot(selected) : sectionAround(selected);
    const r = root.getBoundingClientRect();
    return { root, left: r.left, top: r.top, width: r.width, height: r.height };
  }
  return {
    root: document.body,
    left: 0,
    top: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

function walk(
  region: Region,
  hud: Element | null,
  scope: Purpose,
  mustKeep: ReadonlySet<Element>
) {
  const found: { depth: number; el: Element }[] = [];
  const limit = MAX_ELEMENTS[scope];
  const visit = (el: Element, depth: number) => {
    if (found.length >= limit || el === hud) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const inView =
      rect.right > region.left &&
      rect.bottom > region.top &&
      rect.left < region.left + region.width &&
      rect.top < region.top + region.height;
    if (!(inView && isShown(el, rect))) {
      return;
    }
    const keep =
      el === region.root || mustKeep.has(el) || isMeaningful(el, ownText(el));
    if (keep) {
      found.push({ el, depth });
    }
    const tag = el.tagName.toLowerCase();
    // An SVG's parts, a control's insides: one entry is enough.
    if (tag === "svg" || tag === "select" || tag === "button") {
      return;
    }
    for (const child of el.children) {
      visit(child, keep ? depth + 1 : depth);
    }
  };
  visit(region.root, 0);
  return found;
}

/** A box to outline in the picture, in the area's CSS px. */
interface Mark {
  areaWidth: number;
  box: { h: number; w: number; x: number; y: number };
}

async function smaller(image: string, mark?: Mark): Promise<string> {
  const img = new Image();
  img.src = image;
  await img.decode();
  const scale = Math.min(
    1,
    MAX_PICTURE_SIDE / Math.max(img.naturalWidth, img.naturalHeight)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) {
    return image;
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (mark) {
    // Kestrel's selection blue, so the model knows which element "this" is.
    const k = canvas.width / mark.areaWidth;
    context.strokeStyle = "#2B4EFF";
    context.lineWidth = Math.max(2, 2 * k);
    context.strokeRect(
      mark.box.x * k,
      mark.box.y * k,
      mark.box.w * k,
      mark.box.h * k
    );
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** "the Card", "the area around Button", "the visible screen": how the panel names the area. */
function areaName(
  scope: Purpose,
  root: Element,
  selected: Element | null
): string {
  if (scope === "screen" || root === document.body) {
    return "the visible screen";
  }
  const { label, tag } = describeElement(root);
  if (label !== tag) {
    return `the ${label}`;
  }
  return selected
    ? `the area around ${describeElement(selected).label}`
    : "the area";
}

export interface CollectedArea {
  /** A JPEG data URL of the area. */
  image: string;
  /** Each element's classes as the page shipped them, before any edit in Kestrel. */
  originalClasses: Record<string, string[]>;
  request: Omit<CritiqueRequest, "focus">;
  /** The element the area is built around, for the panel's heading. */
  rootLabel: string;
}

/**
 * Everything the model gets about one area: a picture, and its elements measured, with refs the
 * reply can point back at.
 */
export async function collectArea(
  scope: Purpose,
  selected: Element | null,
  hud: Element | null
): Promise<CollectedArea> {
  if (scope === "question" && !selected) {
    throw new Error("Select the element that looks off first.");
  }
  const region = regionFor(scope, selected);
  // For a question, the element and every parent up to the area count, even plain wrappers.
  const mustKeep = new Set<Element>();
  for (
    let node = scope === "question" ? selected : null;
    node && node !== region.root;
    node = node.parentElement
  ) {
    mustKeep.add(node);
  }
  const nodes = walk(region, hud, scope, mustKeep);
  const next = new Map<string, Element>();
  const originalClasses: Record<string, string[]> = {};
  let selectedRef: string | null = null;
  const elements: CritiqueElement[] = nodes.map(({ el, depth }, index) => {
    const ref = `e${index}`;
    next.set(ref, el);
    originalClasses[ref] = originalClassesOf(el);
    if (el === selected) {
      selectedRef = ref;
    }
    const rect = el.getBoundingClientRect();
    const description = describeElement(el);
    const text = el === region.root && scope === "screen" ? null : ownText(el);
    return {
      ref,
      tag: description.tag,
      label: description.label,
      text,
      depth,
      box: {
        x: Math.round(rect.left - region.left),
        y: Math.round(rect.top - region.top),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      },
      classes: currentClassesOf(el),
      styles: stylesOf(el, text, scope === "question"),
    };
  });
  refs = next;
  const shot =
    scope !== "screen" && region.root !== document.body
      ? await captureElement(region.root)
      : await captureViewport();
  const marked = elements.find((e) => e.ref === selectedRef);
  return {
    image: await smaller(
      shot.image,
      scope === "question" && marked
        ? { box: marked.box, areaWidth: region.width }
        : undefined
    ),
    originalClasses,
    rootLabel: areaName(scope, region.root, selected),
    request: {
      scope: scope === "screen" ? "screen" : "selection",
      page: {
        url: `${location.origin}${location.pathname}`,
        title: document.title,
      },
      area: {
        width: Math.round(region.width),
        height: Math.round(region.height),
      },
      elements,
      selectedRef,
    },
  };
}
