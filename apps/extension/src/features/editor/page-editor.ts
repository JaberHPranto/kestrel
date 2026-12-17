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

/** An element's edit state just before one change, so the change can be undone. */
interface Step {
  classAttr: string | null;
  css: string | undefined;
  el: Element;
  rules: Map<string, string> | undefined;
}
const history: Step[] = [];
const MAX_HISTORY = 100;

/**
 * Remembers the element's current state as one undo step. Called once per change: each panel
 * edit, each Reset, and once at the start of a handle drag (not on every pixel of it).
 */
export function checkpoint(el: Element) {
  const rules = handleRules.get(el);
  history.push({
    el,
    classAttr: el.getAttribute("class"),
    css: cssByElement.get(el),
    rules: rules ? new Map(rules) : undefined,
  });
  if (history.length > MAX_HISTORY) {
    history.shift();
  }
}

export const canUndo = () => history.some((step) => step.el.isConnected);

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

/** Undoes the latest change still on the page. Returns the element it changed, or null. */
export function undo(): Element | null {
  for (let step = history.pop(); step; step = history.pop()) {
    if (!step.el.isConnected) {
      continue;
    }
    const { el, classAttr, css, rules } = step;
    if (classAttr === null) {
      el.removeAttribute("class");
    } else {
      el.setAttribute("class", classAttr);
    }
    if (css === undefined) {
      cssByElement.delete(el);
    } else {
      cssByElement.set(el, css);
    }
    if (rules) {
      handleRules.set(el, rules);
    } else {
      handleRules.delete(el);
    }
    syncSheet();
    return el;
  }
  return null;
}

export function applyClasses(el: Element, classes: string[], css: string) {
  checkpoint(el);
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
  checkpoint(el);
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
