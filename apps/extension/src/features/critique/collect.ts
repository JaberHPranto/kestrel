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
const MAX_ELEMENTS: Record<CritiqueScope, number> = {
  selection: 60,
  screen: 90,
};
/** Climb at most this far from the selection to find its section. */
const SECTION_DEPTH = 4;
/** A section bigger than this many times the selection is no longer its surroundings. */
const SECTION_GROWTH = 12;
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

function stylesOf(el: Element, text: string | null): CritiqueStyles {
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
  if (text) {
    const lineHeight = Number.parseFloat(style.lineHeight);
    s.font = {
      size: Math.round(Number.parseFloat(style.fontSize) * 10) / 10,
      lineHeight: Number.isFinite(lineHeight) ? Math.round(lineHeight) : null,
      weight: Number.parseInt(style.fontWeight, 10) || 400,
    };
    const color = cssColorToHex(style.color);
    if (color) {
      s.color = color;
      s.contrast = contrastRatio(color, backdrop(el)) ?? undefined;
    }
  }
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

function regionFor(scope: CritiqueScope, selected: Element | null): Region {
  if (scope === "selection" && selected) {
    const root = sectionAround(selected);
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

function walk(region: Region, hud: Element | null, scope: CritiqueScope) {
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
    const keep = el === region.root || isMeaningful(el, ownText(el));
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

async function smaller(image: string): Promise<string> {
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
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** "the Card", "the area around Button", "the visible screen": how the panel names the area. */
function areaName(
  scope: CritiqueScope,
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
  scope: CritiqueScope,
  selected: Element | null,
  hud: Element | null
): Promise<CollectedArea> {
  const region = regionFor(scope, selected);
  const nodes = walk(region, hud, scope);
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
      styles: stylesOf(el, text),
    };
  });
  refs = next;
  const shot =
    scope === "selection" && region.root !== document.body
      ? await captureElement(region.root)
      : await captureViewport();
  return {
    image: await smaller(shot.image),
    originalClasses,
    rootLabel: areaName(scope, region.root, selected),
    request: {
      scope,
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
