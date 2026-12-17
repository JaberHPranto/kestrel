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
  createdAt: number;
  id: string;
  /** Page location, without query or hash. */
  page: string;
  target: NoteTarget;
  text: string;
}

const code = (value: string) => `\`${value.replaceAll("`", "'")}\``;

function describeTarget(target: NoteTarget): string {
  const parts = [code(`<${target.tag}>`)];
  if (target.label !== target.tag) {
    parts.push(`(${target.label})`);
  }
  if (target.text) {
    parts.push(`with the text "${target.text}"`);
  }
  if (target.context) {
    parts.push(`inside ${target.context}`);
  }
  return parts.join(" ");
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
  const lines = [`${index + 1}. ${note.text.trim().replaceAll("\n", "\n   ")}`];
  lines.push(`   - Element: ${describeTarget(target)}`);
  if (target.source) {
    lines.push(`   - Source: ${code(target.source)}`);
  }
  const change = classChange(target);
  const shipped = change ? (target.originalClasses ?? []) : target.classes;
  if (shipped.length) {
    lines.push(`   - Classes: ${code(shipped.join(" "))}`);
  }
  if (change) {
    const tried = [
      change.removed.length ? `removed ${code(change.removed.join(" "))}` : "",
      change.added.length ? `added ${code(change.added.join(" "))}` : "",
    ].filter(Boolean);
    lines.push(
      `   - I tried this on the page and liked it: ${tried.join(", ")}`
    );
  }
  lines.push(`   - Selector: ${code(target.selector)}`);
  return lines;
}

/**
 * The notes as one prompt to paste into a coding agent. Notes are grouped by page, in the order
 * they were written.
 */
export function notesToPrompt(notes: readonly Note[]): string {
  if (notes.length === 0) {
    return "";
  }
  const sorted = [...notes].sort((a, b) => a.createdAt - b.createdAt);
  const pages = [...new Set(sorted.map((n) => n.page))];
  const intro =
    pages.length === 1
      ? `I reviewed the UI at ${pages[0]} and left these notes. Please make each change in the code.`
      : "I reviewed the UI on these pages and left notes. Please make each change in the code.";
  const out = [
    intro,
    "Each note says which element it is about: its text, its classes as shipped, and a CSS selector from the rendered page. Find the component that renders it before changing anything, and keep to the project's existing styles and tokens.",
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
