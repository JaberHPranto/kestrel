import { relative, sep } from "node:path";
import { parse } from "@babel/parser";
import type { JSXOpeningElement, Node } from "@babel/types";
import MagicString from "magic-string";

/** The attribute Kestrel reads. Its value is "path/from/root.tsx:line:column". */
export const ATTRIBUTE = "data-kestrel-src";

export interface StampOptions {
  /**
   * Also stamp component call sites (`<Button>`), not only DOM elements. On by default: a
   * component that passes its props down puts the call site on its DOM element, which is
   * usually the line you want to change. Turn it off if a component passes props to something
   * that isn't the DOM and complains about the extra one.
   */
  components?: boolean;
  /** Paths in the attribute are relative to this folder, usually the project root. */
  root: string;
}

export interface StampResult {
  code: string;
  map: ReturnType<MagicString["generateMap"]>;
}

/** Files that can hold JSX. Plain .ts can't, and parsing it as JSX breaks `<T>` casts. */
const JSX_FILE = /\.(?:[jt]sx|js|mjs)$/u;
const FRAGMENT = new Set(["Fragment", "React.Fragment"]);
const TSX_FILE = /\.tsx$/u;
/** motion.div, styled.button: a member whose last part is lower case renders a DOM element. */
const LOWER_MEMBER = /\.[a-z][\w]*$/u;

function elementName(node: JSXOpeningElement): string | null {
  const { name } = node;
  if (name.type === "JSXIdentifier") {
    return name.name;
  }
  if (name.type === "JSXMemberExpression") {
    const parts: string[] = [];
    let current: typeof name.object | typeof name = name;
    while (current.type === "JSXMemberExpression") {
      parts.unshift(current.property.name);
      current = current.object;
    }
    parts.unshift(current.name);
    return parts.join(".");
  }
  // <svg:rect> and the like: namespaced names, leave them alone.
  return null;
}

function shouldStamp(node: JSXOpeningElement, components: boolean): boolean {
  const name = elementName(node);
  if (!name || FRAGMENT.has(name)) {
    return false;
  }
  const already = node.attributes.some(
    (a) => a.type === "JSXAttribute" && a.name.name === ATTRIBUTE
  );
  if (already) {
    return false;
  }
  const isDomElement =
    name[0] === name[0]?.toLowerCase() && !name.includes(".");
  // motion.div and similar member expressions render DOM elements too.
  const isLowerMember = LOWER_MEMBER.test(name);
  return isDomElement || isLowerMember || components;
}

/** Visits every node once, depth first. */
function walk(node: unknown, visit: (node: Node) => void) {
  if (!node || typeof node !== "object") {
    return;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      walk(child, visit);
    }
    return;
  }
  const record = node as Record<string, unknown>;
  if (typeof record.type === "string") {
    visit(record as unknown as Node);
  }
  for (const key of Object.keys(record)) {
    if (
      key !== "loc" &&
      key !== "leadingComments" &&
      key !== "trailingComments"
    ) {
      walk(record[key], visit);
    }
  }
}

/**
 * Adds `data-kestrel-src="file:line:column"` to each JSX element in a file. Returns null when
 * the file has nothing to stamp, so the build can keep the original untouched.
 */
export function stampSource(
  code: string,
  file: string,
  options: StampOptions
): StampResult | null {
  if (!(JSX_FILE.test(file) && code.includes("<"))) {
    return null;
  }
  const typescript = TSX_FILE.test(file);
  let ast: ReturnType<typeof parse>;
  try {
    ast = parse(code, {
      sourceType: "module",
      plugins: typescript ? ["jsx", "typescript"] : ["jsx"],
      errorRecovery: true,
    });
  } catch {
    // Not valid JSX after all: let the real compiler report it.
    return null;
  }

  const path = relative(options.root, file).split(sep).join("/");
  const components = options.components ?? true;
  const out = new MagicString(code);
  let stamped = 0;

  walk(ast.program, (node) => {
    if (node.type !== "JSXOpeningElement" || !shouldStamp(node, components)) {
      return;
    }
    const start = node.loc?.start;
    // Right after the name (and any type arguments), before the other attributes, so props
    // spread later (`{...props}`) can replace it with the caller's location.
    // Babel calls them typeArguments in newer versions and typeParameters in older ones.
    const generic = node as JSXOpeningElement & {
      typeParameters?: { end?: number | null } | null;
    };
    const at =
      (generic.typeArguments ?? generic.typeParameters)?.end ?? node.name.end;
    if (!start || at === null || at === undefined) {
      return;
    }
    out.appendLeft(
      at,
      ` ${ATTRIBUTE}="${path}:${start.line}:${start.column + 1}"`
    );
    stamped += 1;
  });

  if (stamped === 0) {
    return null;
  }
  return {
    code: out.toString(),
    map: out.generateMap({ source: file, includeContent: true, hires: true }),
  };
}

/** Builds should only stamp the project's own files, never installed packages. */
export const isProjectFile = (file: string) =>
  !(
    file.includes(`${sep}node_modules${sep}`) || file.includes("/node_modules/")
  );
