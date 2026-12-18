/**
 * A saved library item as a folder a coding agent can build from: the picture, the original
 * markup, and a PROMPT.md that says what each file is and what to do with it.
 */

export type ReferenceKind = "component" | "svg" | "screenshot";

export interface ReferenceItem {
  createdAt: number;
  hasImage: boolean;
  id: string;
  jsx?: string;
  kind: ReferenceKind;
  note: string;
  size: { height: number; width: number } | null;
  source: { title: string; url: string };
  svg?: string;
  tags: string[];
  title: string;
}

/** Where references go in a project, relative to its root. */
export const REFERENCES_DIR = ".kestrel/references";

const NOT_SLUG = /[^a-z0-9]+/gu;
const EDGE_DASHES = /^-+|-+$/gu;
const SLUG_LENGTH = 48;
const ID_LENGTH = 6;

/** A folder name that is readable and unique: `card-team-79-contact-sales-3f9a1c`. */
export function referenceSlug(
  item: Pick<ReferenceItem, "id" | "title">
): string {
  const words = item.title
    .toLowerCase()
    .replace(NOT_SLUG, "-")
    .replace(EDGE_DASHES, "")
    .slice(0, SLUG_LENGTH)
    .replace(EDGE_DASHES, "");
  const id = item.id.replace(NOT_SLUG, "").slice(0, ID_LENGTH);
  return words ? `${words}-${id}` : `reference-${id}`;
}

/** The files in an item's folder, in the order PROMPT.md lists them. */
export function referenceFiles(item: ReferenceItem): string[] {
  return [
    item.hasImage ? "reference.png" : null,
    item.svg ? "icon.svg" : null,
    item.jsx ? "original.jsx" : null,
    "PROMPT.md",
  ].filter((name): name is string => name !== null);
}

const FILE_LINES: Record<string, string> = {
  "reference.png":
    "`reference.png`: how it looked on that site. Match its layout, spacing, type and colors.",
  "icon.svg":
    "`icon.svg`: the icon itself. It keeps `currentColor`, so it takes the color of the text around it.",
  "original.jsx":
    "`original.jsx`: its markup on that site, with that site's class names. Use it for structure and text; its classes won't fit this project.",
};

const formatDate = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const WHAT_TO_DO: Record<"icon" | "component", string> = {
  icon: "Add this icon the way this project handles icons (an icon component, or next to the icons it already has). Keep `currentColor` and a `viewBox`, and drop fixed width and height if the project sizes icons with classes.",
  component:
    "Build this as a component in this project. Use the project's own components, design tokens and Tailwind setup instead of the original classes, and keep the result close to the reference picture. If it isn't clear where the component belongs, ask before creating files.",
};

/** Title, where it came from, size, note and tags: the top of both prompts. */
function promptHeader(item: ReferenceItem): string[] {
  const where = item.source.title
    ? `${item.source.url} ("${item.source.title}")`
    : item.source.url;
  const size = item.size
    ? ` Size: ${item.size.width} × ${item.size.height} px.`
    : "";
  const lines = [
    `# Build: ${item.title}`,
    "",
    `Saved with Kestrel from ${where} on ${formatDate(item.createdAt)}.${size}`,
  ];
  if (item.note.trim()) {
    lines.push("", `Note: ${item.note.trim()}`);
  }
  if (item.tags.length) {
    lines.push("", `Tags: ${item.tags.join(", ")}`);
  }
  return lines;
}

/** The PROMPT.md for one item, which sits next to the files it describes. */
export function referencePrompt(item: ReferenceItem): string {
  const lines = promptHeader(item);
  lines.push("", "## Files", "");
  for (const file of referenceFiles(item)) {
    const line = FILE_LINES[file];
    if (line) {
      lines.push(`- ${line}`);
    }
  }
  lines.push("", "## What to do", "");
  lines.push(WHAT_TO_DO[item.kind === "svg" ? "icon" : "component"]);
  return `${lines.join("\n")}\n`;
}

/**
 * The same prompt with nothing left behind in files: the markup is inlined, and the picture
 * travels on the clipboard next to it, to be attached in Claude Code with the image paste key.
 */
export function referenceClipboardPrompt(item: ReferenceItem): string {
  const lines = promptHeader(item);
  if (item.hasImage && item.kind !== "svg") {
    lines.push(
      "",
      "## Reference picture",
      "",
      "The image attached to this message shows how it looked on that site. Match its layout, spacing, type and colors. If no image is attached, ask for it before building."
    );
  }
  if (item.svg) {
    lines.push(
      "",
      "## The icon",
      "",
      "It keeps `currentColor`, so it takes the color of the text around it.",
      "",
      "```svg",
      item.svg.trim(),
      "```"
    );
  }
  if (item.jsx) {
    lines.push(
      "",
      "## Original markup",
      "",
      "Its markup on that site, with that site's class names. Use it for structure and text; its classes won't fit this project.",
      "",
      "```jsx",
      item.jsx.trim(),
      "```"
    );
  }
  lines.push("", "## What to do", "");
  lines.push(WHAT_TO_DO[item.kind === "svg" ? "icon" : "component"]);
  return `${lines.join("\n")}\n`;
}

/** What to paste into Claude Code to build several references at once. */
export function referencesRequest(
  items: readonly Pick<ReferenceItem, "id" | "title">[]
): string {
  if (items.length === 1) {
    const [item] = items;
    return item
      ? `Build the reference in ${REFERENCES_DIR}/${referenceSlug(item)}/. Read its PROMPT.md first.`
      : "";
  }
  const list = items.map(
    (item) => `- ${REFERENCES_DIR}/${referenceSlug(item)}/ (${item.title})`
  );
  return [
    "Build these references. Each folder has a PROMPT.md that says what it is and what to do; read it first.",
    "",
    ...list,
  ].join("\n");
}
