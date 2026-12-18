/**
 * Notes left on page elements, and the prompt that hands them to a coding agent. A note carries
 * enough about its element (text, classes, selector, source when known) for the agent to find
 * it in the code without seeing the page.
 */

export interface NoteTarget {
  classes: string[];
  /** The nearest named ancestor, e.g. "Card", "#pricing", "nav" or an aria-label. */
  context: string | null;
  /** Short label: a shadcn slot as a component name, else the tag. */
  label: string;
  /** Classes before edits made in Kestrel, only when they differ from `classes`. */
  originalClasses?: string[];
  selector: string;
  /** "src/components/card.tsx:42", when the dev build stamps elements with their source. */
  source: string | null;
  tag: string;
  /** The element's visible text, shortened. */
  text: string | null;
}

export interface Note {
  /**
   * True for an entry Kestrel made itself because you changed the element's classes without
   * writing a note on it. Its text is empty; the class change is the request.
   */
  auto?: boolean;
  createdAt: number;
  id: string;
  /** Page location, without query or hash. */
  page: string;
  target: NoteTarget;
  text: string;
}

const code = (value: string) => `\`${value.replaceAll("`", "'")}\``;

/** More classes than this reads as a component's generated output, not something to search for. */
const MAX_CLASSES = 8;
/** App root wrappers add nothing to a selector: React, Next.js and Vite templates use these. */
const ROOT_SEGMENT = /^[a-z]+#(?:root|__next|app)\s*>\s*/u;

function describeTarget(target: NoteTarget): string {
  const parts = [code(`<${target.tag}>`)];
  if (target.label !== target.tag) {
    parts.push(`(${target.label})`);
  }
  if (target.text) {
    parts.push(`"${target.text}"`);
  }
  if (target.context) {
    parts.push(`inside ${target.context}`);
  }
  return parts.join(" ");
}

/**
 * One element, described for a coding agent to find in the code: what it is and its text first,
 * then its source when a dev build stamped it, then the selector as a last resort. Meant to be
 * pasted into a request like "increase the padding of this:".
 */
export function elementReference(target: NoteTarget, page: string): string {
  const lines = [`${describeTarget(target)}, on ${page}`];
  if (target.source) {
    lines.push(`Source: ${code(target.source)}`);
  }
  const shipped = target.originalClasses ?? target.classes;
  if (!target.text && shipped.length > 0 && shipped.length <= MAX_CLASSES) {
    lines.push(`Classes: ${code(shipped.join(" "))}`);
  }
  const selector = target.selector.replace(ROOT_SEGMENT, "");
  if (selector) {
    lines.push(`Selector: ${code(selector)}`);
  }
  return lines.join("\n");
}

/** What the user tried on the page, as removed and added classes. */
export function classChange(
  target: NoteTarget
): { added: string[]; removed: string[] } | null {
  if (!target.originalClasses) {
    return null;
  }
  const before = new Set(target.originalClasses);
  const after = new Set(target.classes);
  const removed = target.originalClasses.filter((c) => !after.has(c));
  const added = target.classes.filter((c) => !before.has(c));
  return removed.length || added.length ? { removed, added } : null;
}

function noteLines(note: Note, index: number): string[] {
  const { target } = note;
  const change = classChange(target);
  const request = note.text.trim()
    ? note.text.trim().replaceAll("\n", "\n   ")
    : "Make the class change I tried on the page";
  const lines = [`${index + 1}. ${request}`, `   - ${describeTarget(target)}`];
  if (target.source) {
    lines.push(`   - Source: ${code(target.source)}`);
  }
  if (change) {
    const parts = [
      change.removed.length ? `remove ${code(change.removed.join(" "))}` : "",
      change.added.length ? `add ${code(change.added.join(" "))}` : "",
    ].filter(Boolean);
    lines.push(`   - Class change: ${parts.join(", ")}`);
  }
  const shipped = target.originalClasses ?? target.classes;
  // Text finds the element; classes help only when there's no text, and only when short.
  if (!target.text && shipped.length > 0 && shipped.length <= MAX_CLASSES) {
    lines.push(`   - Classes: ${code(shipped.join(" "))}`);
  }
  if (!(target.text || target.source)) {
    lines.push(
      `   - Selector: ${code(target.selector.replace(ROOT_SEGMENT, ""))}`
    );
  }
  return lines;
}

/**
 * The notes as one prompt to paste into a coding agent. Notes are grouped by page, in the order
 * they were written. Kept short: the element's text is what the agent searches for.
 */
export function notesToPrompt(notes: readonly Note[]): string {
  if (notes.length === 0) {
    return "";
  }
  const sorted = [...notes].sort((a, b) => a.createdAt - b.createdAt);
  const pages = [...new Set(sorted.map((n) => n.page))];
  const where =
    pages.length === 1 ? `Notes on ${pages[0]}.` : "Notes on these pages.";
  const out = [
    `${where} Find each element by its text (or its source, classes or selector), then change the code. Keep to the project's existing components, styles and tokens.`,
  ];
  let index = 0;
  for (const page of pages) {
    out.push("");
    if (pages.length > 1) {
      out.push(`## ${page}`, "");
    }
    for (const note of sorted.filter((n) => n.page === page)) {
      out.push(...noteLines(note, index));
      index += 1;
    }
  }
  return out.join("\n");
}
