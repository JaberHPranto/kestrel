export interface ElementDescription {
  classes: string[];
  id: string | null;
  /** Short human label: the slot as a component name when present, else the tag. */
  label: string;
  /** A short selector path from the nearest ancestor with an id (or the body). */
  selector: string;
  /** shadcn/ui primitives carry a data-slot attribute, e.g. "card-header". */
  slot: string | null;
  /** Lower-case tag name, e.g. "div". */
  tag: string;
}

/** "card-header" → "CardHeader" */
const WORD_SEPARATORS = /[-_\s]+/u;

export function toPascalCase(value: string): string {
  return value
    .split(WORD_SEPARATORS)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join("");
}

function segment(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id) {
    return `${tag}#${CSS.escape(el.id)}`;
  }
  const parent = el.parentElement;
  const sameTag = parent
    ? Array.from(parent.children).filter((c) => c.tagName === el.tagName)
    : [el];
  const position = `:nth-of-type(${sameTag.indexOf(el) + 1})`;
  const slot = el.getAttribute("data-slot");
  if (slot) {
    // Sibling cards often share a slot, so the position is added whenever the slot repeats.
    const sameSlot = sameTag.filter(
      (c) => c.getAttribute("data-slot") === slot
    );
    return `${tag}[data-slot=${slot}]${sameSlot.length > 1 ? position : ""}`;
  }
  return sameTag.length > 1 ? `${tag}${position}` : tag;
}

/** Builds a readable selector, stopping at an id, the body, or `maxDepth` levels. */
export function selectorFor(el: Element, maxDepth = 5): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && parts.length < maxDepth) {
    const tag = node.tagName.toLowerCase();
    if (tag === "body" || tag === "html") {
      break;
    }
    parts.unshift(segment(node));
    if (node.id) {
      break;
    }
    node = node.parentElement;
  }
  return parts.join(" > ");
}

export function describeElement(el: Element): ElementDescription {
  const tag = el.tagName.toLowerCase();
  const slot = el.getAttribute("data-slot");
  return {
    tag,
    id: el.id || null,
    classes: Array.from(el.classList),
    slot,
    label: slot ? toPascalCase(slot) : tag,
    selector: selectorFor(el),
  };
}
