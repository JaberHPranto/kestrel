import type { BoxModel, ElementDescription } from "@kestrel/inspector-core";
import { create } from "zustand";
import type { ColorMatches } from "../../lib/color-match";

/** An element on the page plus its latest measurements. */
export interface Target {
  box: BoxModel;
  description: ElementDescription;
  el: Element;
}

/**
 * What the pointer does: inspect selects, note selects and opens the note box, type shows the
 * font, size, weight and color of whatever it points at.
 */
export type Tool = "inspect" | "note" | "type" | "yoink";

/** The note being written or edited, and the element it is on. */
export interface Composer {
  el: Element;
  /** Set when editing an existing note. */
  noteId: string | null;
  /** When the box opened: a fresh box for each element, even the same one twice. */
  openedAt: number;
  text: string;
}

export interface InspectorStore {
  /** True for the moment a screenshot is taken, so the HUD isn't in the picture. */
  capturing: boolean;
  composer: Composer | null;
  /** True while a spacing handle is being dragged: hover outlines would only flicker. */
  dragging: boolean;
  enabled: boolean;
  hovered: Target | null;
  /** True while Alt is held: show distances from the selection to the hovered element. */
  measuring: boolean;
  /** The last color the eyedropper picked, shown in a card by the toolbar. */
  picked: ColorMatches | null;
  selected: Target | null;
  /** Whether the CSS card shows beside the hovered or selected element. */
  showCss: boolean;
  /** Whether the padding and margin handles show on the selection. */
  showSpacing: boolean;
  tool: Tool;
  /** The element the yoink card is open for. */
  yoinkFor: Element | null;
}

export const useInspectorStore = create<InspectorStore>(() => ({
  capturing: false,
  composer: null,
  picked: null,
  yoinkFor: null,
  showCss: false,
  showSpacing: true,
  tool: "inspect",
  dragging: false,
  enabled: false,
  hovered: null,
  selected: null,
  measuring: false,
}));
