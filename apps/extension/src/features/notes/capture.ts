import type { NoteTarget } from "@kestrel/inspector-core";
import {
  describeElement,
  selectorFor,
  toPascalCase,
} from "@kestrel/inspector-core";
import { currentClassesOf, originalClassesOf } from "../editor/page-editor";

const TEXT_LIMIT = 80;
const SPACES = /\s+/gu;
const LANDMARKS = new Set([
  "header",
  "nav",
  "main",
  "aside",
  "footer",
  "form",
  "dialog",
]);
/** How far up to look for a named ancestor or a source stamp. */
const ANCESTOR_DEPTH = 8;
const SELECTOR_DEPTH = 12;

function shorten(value: string | null | undefined): string | null {
  const text = (value ?? "").replace(SPACES, " ").trim();
  if (!text) {
    return null;
  }
  return text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT - 1)}…` : text;
}

/** What a person would call the element by: its text, or alt and label text for media and inputs. */
export function visibleText(el: Element): string | null {
  return shorten(
    el.getAttribute("aria-label") ??
      el.getAttribute("alt") ??
      el.getAttribute("placeholder") ??
      // biome-ignore lint/performance/useDomNodeTextContent: innerText skips hidden text, as a reader would.
      (el instanceof HTMLElement ? el.innerText : el.textContent)
  );
}

function nameOf(el: Element): string | null {
  const slot = el.getAttribute("data-slot");
  if (slot) {
    return toPascalCase(slot);
  }
  if (el.id) {
    return `#${el.id}`;
  }
  const label = el.getAttribute("aria-label");
  if (label) {
    return `"${shorten(label)}"`;
  }
  const tag = el.tagName.toLowerCase();
  return LANDMARKS.has(tag) ? tag : null;
}

function context(el: Element): string | null {
  let node = el.parentElement;
  for (let depth = 0; node && depth < ANCESTOR_DEPTH; depth += 1) {
    if (node === document.body) {
      return null;
    }
    const name = nameOf(node);
    if (name) {
      return name;
    }
    node = node.parentElement;
  }
  return null;
}

/** The source location a dev build stamped on the element or its nearest stamped ancestor. */
export function sourceOf(el: Element): string | null {
  return (
    el.closest("[data-kestrel-src]")?.getAttribute("data-kestrel-src") ?? null
  );
}

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((c, i) => c === b[i]);

/** Everything a note keeps about its element. */
export function captureTarget(el: Element): NoteTarget {
  const description = describeElement(el);
  const classes = currentClassesOf(el);
  const original = originalClassesOf(el);
  return {
    tag: description.tag,
    label: description.label,
    text: visibleText(el),
    context: context(el),
    classes,
    ...(sameList(classes, original) ? {} : { originalClasses: original }),
    // Deeper than the panel's selector so the note can find its element again.
    selector: selectorFor(el, SELECTOR_DEPTH),
    source: sourceOf(el),
  };
}

/** A short name for an element: `Button "Send code"`, or `<img> "Logo"`. */
export function elementTitle(el: Element): string {
  const { label, tag } = describeElement(el);
  const name = label === tag ? `<${tag}>` : label;
  const text = visibleText(el);
  return text ? `${name} "${text}"` : name;
}

/** Finds a note's element again, or null when the page no longer has it. */
export function findTarget(selector: string): Element | null {
  try {
    return document.querySelector(selector);
  } catch {
    return null;
  }
}
