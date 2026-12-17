import { cssColorToHex } from "../../lib/css-color";

const GAP = 6;
const EDGE = 8;
const HEIGHT = 30;
const FIRST_FAMILY = /^\s*["']?(?<name>[^,"']+)/u;

const round = (value: string) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : value;
};

/**
 * Where the text itself is: a full-width heading's box spans the page, but its words may sit in
 * the middle. Falls back to the element's box when it has no text.
 */
function textBounds(el: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(el);
  const text = range.getBoundingClientRect();
  return text.width > 0 && text.height > 0 ? text : el.getBoundingClientRect();
}

/** "Inter · 16/24 · 500" and the text color, for the element under the pointer. */
export function TypeReadout({ el }: { el: Element }) {
  const style = window.getComputedStyle(el);
  const family = FIRST_FAMILY.exec(style.fontFamily)?.groups?.name ?? "";
  const leading =
    style.lineHeight === "normal" ? "normal" : round(style.lineHeight);
  const hex = cssColorToHex(style.color);
  const rect = textBounds(el);
  const below = rect.bottom + GAP + HEIGHT < window.innerHeight;
  const top = below
    ? rect.bottom + GAP
    : Math.max(EDGE, rect.top - GAP - HEIGHT);
  const left = Math.min(Math.max(EDGE, rect.left), window.innerWidth - 320);

  return (
    <div
      className="bg-graphite text-paper absolute flex h-7.5 items-center gap-2 rounded-md px-2.5 font-mono text-[11.5px] whitespace-nowrap shadow-[0_6px_18px_-6px_rgb(29_32_38/0.5)]"
      data-type-readout=""
      style={{ top, left }}
    >
      <span className="font-sans font-medium">{family}</span>
      <span className="text-[#8a919c]">·</span>
      <span>
        {round(style.fontSize)}/{leading}
      </span>
      <span className="text-[#8a919c]">·</span>
      <span>{style.fontWeight}</span>
      {hex ? (
        <>
          <span className="text-[#8a919c]">·</span>
          <span
            className="border-paper/40 size-3 rounded-[3px] border"
            style={{ background: hex }}
          />
          <span>{hex}</span>
        </>
      ) : null}
    </div>
  );
}
