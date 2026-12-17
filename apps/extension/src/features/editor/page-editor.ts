/**
 * Applies class edits to elements on the page and injects the CSS for classes the page's own
 * stylesheet doesn't have. Runs in the content script.
 *
 * The CSS goes into a constructed stylesheet (document.adoptedStyleSheets) rather than a <style>
 * tag: CSSOM changes aren't blocked by a page's Content Security Policy.
 */

const originals = new WeakMap<Element, string>();
const cssByElement = new Map<Element, string>();
/** Rules for classes added by dragging spacing handles, keyed by class name. */
const handleRules = new Map<Element, Map<string, string>>();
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
  for (const el of handleRules.keys()) {
    if (!el.isConnected) {
      handleRules.delete(el);
    }
  }
  const rules = [...handleRules.values()].flatMap((byClass) => [
    ...byClass.values(),
  ]);
  const css = [...new Set([...cssByElement.values(), ...rules])].join("\n");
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

/**
 * Sets an element's classes from a drag: `rules` maps each class the drag may have added to
 * its CSS. CSS the panel added earlier for other classes stays in place.
 */
export function applyDraggedClasses(
  el: Element,
  classes: string[],
  rules: Map<string, string>
) {
  if (!originals.has(el)) {
    originals.set(el, el.getAttribute("class") ?? "");
  }
  el.setAttribute("class", classes.join(" "));
  const kept = new Map<string, string>();
  for (const name of classes) {
    const rule = rules.get(name) ?? handleRules.get(el)?.get(name);
    if (rule) {
      kept.set(name, rule);
    }
  }
  handleRules.set(el, kept);
  syncSheet();
}

/** The element's current class list. */
export function currentClassesOf(el: Element): string[] {
  return split(el.getAttribute("class") ?? "");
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
  handleRules.delete(el);
  syncSheet();
}
