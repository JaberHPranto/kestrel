/**
 * The page's web fonts as one CSS block with the font files inlined, for drawing an element as
 * a picture. A font left as a URL can't load inside the picture, and Chrome then draws no text
 * at all (or falls back to serif when the page's stack has no generic family).
 */

const FAMILY_SPLIT = /\s*,\s*/u;
const QUOTES = /^["']|["']$/gu;
const URL_IN_SRC =
  /url\(\s*(?<quote>["']?)(?<url>[^"')]+)\k<quote>\s*\)(?:\s*format\(\s*["']?(?<format>[\w-]+)["']?\s*\))?/gu;
const FONT_FACE = /@font-face\s*\{[^}]*\}/gu;
const DESCRIPTOR = (name: string) =>
  new RegExp(`${name}\\s*:\\s*(?<value>[^;}]+)`, "iu");
const MAX_FONT_FILES = 24;

interface Face {
  base: string;
  family: string;
  src: string;
  /** The rule's other descriptors (weight, style, unicode-range), kept as written. */
  text: string;
}

const clean = (family: string) =>
  family.trim().replace(QUOTES, "").toLowerCase();

/** Every family the element and its children ask for, in lower case. */
function familiesUsed(root: Element): Set<string> {
  const families = new Set<string>();
  const nodes = [root, ...root.querySelectorAll("*")];
  for (const node of nodes) {
    for (const family of window
      .getComputedStyle(node)
      .fontFamily.split(FAMILY_SPLIT)) {
      families.add(clean(family));
    }
  }
  return families;
}

function facesFromRules(rules: CSSRuleList, base: string, out: Face[]) {
  for (const rule of rules) {
    if (rule instanceof CSSFontFaceRule) {
      const family = rule.style.getPropertyValue("font-family");
      const src = rule.style.getPropertyValue("src");
      if (family && src) {
        out.push({ family: clean(family), src, base, text: rule.cssText });
      }
    } else if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) {
      facesFromRules((rule as CSSGroupingRule).cssRules, base, out);
    }
  }
}

/** @font-face rules from a stylesheet's text, for sheets on other origins we can't read. */
function facesFromText(css: string, base: string, out: Face[]) {
  for (const [block] of css.matchAll(FONT_FACE)) {
    const family = DESCRIPTOR("font-family").exec(block)?.groups?.value;
    const src = DESCRIPTOR("src").exec(block)?.groups?.value;
    if (family && src) {
      out.push({ family: clean(family), src, base, text: block });
    }
  }
}

async function allFaces(): Promise<Face[]> {
  const faces: Face[] = [];
  const pending: Promise<void>[] = [];
  for (const sheet of document.styleSheets) {
    const base = sheet.href ?? document.baseURI;
    try {
      facesFromRules(sheet.cssRules, base, faces);
    } catch {
      // Another origin (Google Fonts and the like): read its text instead, if it allows that.
      if (sheet.href) {
        pending.push(
          fetch(sheet.href)
            .then((response) => response.text())
            .then((css) => facesFromText(css, base, faces))
            .catch(() => undefined)
        );
      }
    }
  }
  await Promise.all(pending);
  return faces;
}

/** The face's best file: woff2 when listed, else the first URL. */
function bestUrl(face: Face): { format: string | null; url: string } | null {
  const urls = [...face.src.matchAll(URL_IN_SRC)].map((m) => ({
    url: m.groups?.url ?? "",
    format: m.groups?.format ?? null,
  }));
  const chosen = urls.find((u) => u.format === "woff2") ?? urls[0];
  if (!chosen?.url || chosen.url.startsWith("data:")) {
    return chosen ?? null;
  }
  try {
    return { ...chosen, url: new URL(chosen.url, face.base).href };
  } catch {
    return null;
  }
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * CSS with an @font-face rule, font inlined, for each web font the element uses. Fonts that
 * can't be fetched are left out, so the text falls back instead of disappearing.
 */
export async function embeddedFontCss(root: Element): Promise<string> {
  const used = familiesUsed(root);
  const faces = (await allFaces()).filter((face) => used.has(face.family));
  const rules = await Promise.all(
    faces.slice(0, MAX_FONT_FILES).map(async (face) => {
      const file = bestUrl(face);
      if (!file) {
        return "";
      }
      try {
        const data = file.url.startsWith("data:")
          ? file.url
          : await toDataUrl(await (await fetch(file.url)).blob());
        const format = file.format ? ` format("${file.format}")` : "";
        return face.text.replace(
          DESCRIPTOR("src"),
          `src: url("${data}")${format}`
        );
      } catch {
        return "";
      }
    })
  );
  return rules.filter(Boolean).join("\n");
}
