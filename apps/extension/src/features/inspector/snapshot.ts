import {
  describeElement,
  measureElement,
  parsePx,
} from "@kestrel/inspector-core";
import type { ComputedInput } from "@kestrel/tw-engine";
import type { ElementSnapshot } from "../../lib/snapshot";
import { originalClassesOf } from "../editor/page-editor";
import { captureTarget, sourceOf } from "../notes/capture";

const edges = (style: CSSStyleDeclaration, kind: "padding" | "margin") => ({
  top: parsePx(style.getPropertyValue(`${kind}-top`)),
  right: parsePx(style.getPropertyValue(`${kind}-right`)),
  bottom: parsePx(style.getPropertyValue(`${kind}-bottom`)),
  left: parsePx(style.getPropertyValue(`${kind}-left`)),
});

function tailwindInput(style: CSSStyleDeclaration): ComputedInput {
  const lineHeight =
    style.lineHeight === "normal" ? null : parsePx(style.lineHeight);
  const gap = parsePx(style.rowGap);
  return {
    display: style.display,
    flexDirection: style.flexDirection,
    alignItems: style.alignItems,
    justifyContent: style.justifyContent,
    padding: edges(style, "padding"),
    margin: edges(style, "margin"),
    gap: gap > 0 ? gap : null,
    fontSize: parsePx(style.fontSize),
    lineHeight,
    fontWeight: style.fontWeight,
    color: style.color,
    backgroundColor: style.backgroundColor,
    borderRadius: parsePx(style.borderTopLeftRadius),
    borderWidth: parsePx(style.borderTopWidth),
    borderColor: style.borderTopColor,
  };
}

/** Reads everything the side panel needs about one element. */
export function buildSnapshot(el: Element): ElementSnapshot {
  const style = window.getComputedStyle(el);
  return {
    description: describeElement(el),
    box: measureElement(el),
    styles: {
      display: style.display,
      position: style.position,
      gap: style.gap,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing,
      textAlign: style.textAlign,
      fontWeight: style.fontWeight,
      color: style.color,
      backgroundColor: style.backgroundColor,
      borderRadius: style.borderRadius,
    },
    tailwindInput: tailwindInput(style),
    originalClasses: originalClassesOf(el),
    source: sourceOf(el),
    target: captureTarget(el),
    rootFontSize:
      parsePx(window.getComputedStyle(document.documentElement).fontSize) || 16,
    page: `${location.origin}${location.pathname}`,
    capturedAt: Date.now(),
  };
}
