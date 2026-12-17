/**
 * Applies class edits to elements on the page and injects the CSS for classes the page's own
 * stylesheet doesn't have. Runs in the content script.
 *
 * The CSS goes into a constructed stylesheet (document.adoptedStyleSheets) rather than a <style>
 * tag: CSSOM changes aren't blocked by a page's Content Security Policy.
 */

const originals = new WeakMap<Element, string>();
const cssByElement = new Map<Element, string>();
let sheet: CSSStyleSheet | null = null;

function ensureSheet(): CSSStyleSheet {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  return sheet;
}

function syncSheet() {
  for (const el of cssByElement.keys()) {
    if (!el.isConnected) {
      cssByElement.delete(el);
    }
  }
  // Identical rules from several elements only need to appear once.
  const css = [...new Set(cssByElement.values())].join("\n");
  ensureSheet().replaceSync(css);
}

const WHITESPACE = /\s+/u;
const split = (value: string) => value.split(WHITESPACE).filter(Boolean);

/** The element's classes before any Kestrel edit. */
export function originalClassesOf(el: Element): string[] {
  return split(originals.get(el) ?? el.getAttribute("class") ?? "");
}

export function applyClasses(el: Element, classes: string[], css: string) {
  if (!originals.has(el)) {
    originals.set(el, el.getAttribute("class") ?? "");
  }
  el.setAttribute("class", classes.join(" "));
  if (css) {
    cssByElement.set(el, css);
  } else {
    cssByElement.delete(el);
  }
  syncSheet();
}

export function resetClasses(el: Element) {
  const original = originals.get(el);
  if (original === undefined) {
    return;
  }
  if (original) {
    el.setAttribute("class", original);
  } else {
    el.removeAttribute("class");
  }
  originals.delete(el);
  cssByElement.delete(el);
  syncSheet();
}
