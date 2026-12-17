/**
 * Turns a DOM element into JSX you can paste into a React component: className, htmlFor, style
 * objects, camelCase SVG attributes, self-closing empty tags. Scripts, comments, event handler
 * attributes and Kestrel's own attributes are dropped.
 */

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);
const DROPPED_TAGS = new Set(["script", "noscript", "template"]);

/** HTML attribute names React spells differently. */
const RENAMED: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  readonly: "readOnly",
  maxlength: "maxLength",
  minlength: "minLength",
  colspan: "colSpan",
  rowspan: "rowSpan",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  crossorigin: "crossOrigin",
  srcset: "srcSet",
  contenteditable: "contentEditable",
  spellcheck: "spellCheck",
  enterkeyhint: "enterKeyHint",
  inputmode: "inputMode",
  novalidate: "noValidate",
  frameborder: "frameBorder",
  allowfullscreen: "allowFullScreen",
  charset: "charSet",
  datetime: "dateTime",
  enctype: "encType",
  formaction: "formAction",
  hreflang: "hrefLang",
  usemap: "useMap",
  "accept-charset": "acceptCharset",
  "http-equiv": "httpEquiv",
  "xlink:href": "xlinkHref",
  "xml:space": "xmlSpace",
};
const BOOLEAN = new Set([
  "disabled",
  "checked",
  "selected",
  "required",
  "multiple",
  "hidden",
  "open",
  "autoFocus",
  "readOnly",
  "noValidate",
  "allowFullScreen",
]);

const KEBAB = /-(?<letter>[a-z])/gu;
const WHITESPACE = /\s+/gu;
const JSX_TEXT_SPECIAL = /[{}<>]/u;
const DECLARATION = /^\s*(?<prop>[^:]+?)\s*:\s*(?<value>.+?)\s*$/u;

const camel = (name: string) =>
  name.replace(KEBAB, (_, letter: string) => letter.toUpperCase());

function attributeName(name: string, inSvg: boolean): string | null {
  const lower = name.toLowerCase();
  if (lower.startsWith("on") || lower.startsWith("data-kestrel")) {
    return null;
  }
  if (RENAMED[lower]) {
    return RENAMED[lower];
  }
  if (lower.startsWith("data-") || lower.startsWith("aria-")) {
    return lower;
  }
  // SVG attributes are camelCase in React: stroke-width → strokeWidth. viewBox is already.
  return inSvg ? camel(name) : lower;
}

const quote = (value: string) =>
  value.includes('"') ? `{${JSON.stringify(value)}}` : `"${value}"`;

/** `margin-top: 4px; --x: 1` → `{{ marginTop: "4px", "--x": "1" }}` */
function styleObject(css: string): string | null {
  const entries = css
    .split(";")
    .map((part) => DECLARATION.exec(part)?.groups)
    .filter((g): g is { prop: string; value: string } => Boolean(g?.prop))
    .map(({ prop, value }) => {
      const key = prop.startsWith("--") ? JSON.stringify(prop) : camel(prop);
      return `${key}: ${JSON.stringify(value)}`;
    });
  return entries.length ? `{{ ${entries.join(", ")} }}` : null;
}

function attributes(el: Element, inSvg: boolean): string {
  const parts: string[] = [];
  for (const attr of el.attributes) {
    const name = attributeName(attr.name, inSvg);
    if (!name) {
      continue;
    }
    if (name === "style") {
      const style = styleObject(attr.value);
      if (style) {
        parts.push(`style=${style}`);
      }
    } else if (
      BOOLEAN.has(name) &&
      (attr.value === "" || attr.value === name)
    ) {
      parts.push(name);
    } else {
      parts.push(`${name}=${quote(attr.value)}`);
    }
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
}

function text(value: string): string {
  const collapsed = value.replace(WHITESPACE, " ");
  return JSX_TEXT_SPECIAL.test(collapsed)
    ? `{${JSON.stringify(collapsed.trim())}}`
    : collapsed.trim();
}

function serialize(node: Node, depth: number, inSvg: boolean): string[] {
  const pad = "  ".repeat(depth);
  if (node.nodeType === Node.TEXT_NODE) {
    const value = text(node.textContent ?? "");
    return value ? [pad + value] : [];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return [];
  }
  const el = node as Element;
  const tag =
    el.tagName.toLowerCase() === el.tagName
      ? el.tagName
      : el.tagName.toLowerCase();
  if (DROPPED_TAGS.has(tag)) {
    return [];
  }
  const svg = inSvg || tag === "svg";
  // SVG keeps its case (linearGradient); HTML tags are lower case.
  const name = svg ? el.localName : tag;
  const open = `<${name}${attributes(el, svg)}`;
  const children = [...el.childNodes].flatMap((child) =>
    serialize(child, depth + 1, svg)
  );
  if (VOID.has(tag) || children.length === 0) {
    return [`${pad}${open} />`];
  }
  const kept = [...el.childNodes].filter(
    (child) =>
      child.nodeType === Node.TEXT_NODE ||
      (child.nodeType === Node.ELEMENT_NODE &&
        !DROPPED_TAGS.has((child as Element).localName))
  );
  const onlyText =
    children.length === 1 &&
    kept.every((child) => child.nodeType === Node.TEXT_NODE);
  if (onlyText) {
    return [`${pad}${open}>${children[0]?.trim()}</${name}>`];
  }
  return [`${pad}${open}>`, ...children, `${pad}</${name}>`];
}

/** The element and everything inside it as indented JSX. */
export function elementToJsx(el: Element): string {
  const inSvg = el.closest("svg") !== null && el.localName !== "svg";
  return serialize(el, 0, inSvg).join("\n");
}
