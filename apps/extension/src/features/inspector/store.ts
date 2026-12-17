import type { BoxModel, ElementDescription } from "@kestrel/inspector-core";
import { create } from "zustand";

/** An element on the page plus its latest measurements. */
export interface Target {
  box: BoxModel;
  description: ElementDescription;
  el: Element;
}

/** What a click on the page does: select an element, or select it and write a note on it. */
export type Tool = "inspect" | "note";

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
  composer: Composer | null;
  /** True while a spacing handle is being dragged: hover outlines would only flicker. */
  dragging: boolean;
  enabled: boolean;
  hovered: Target | null;
  /** True while Alt is held: show distances from the selection to the hovered element. */
  measuring: boolean;
  selected: Target | null;
  /** Whether the padding and margin handles show on the selection. */
  showSpacing: boolean;
  tool: Tool;
}

export const useInspectorStore = create<InspectorStore>(() => ({
  composer: null,
  showSpacing: true,
  tool: "inspect",
  dragging: false,
  enabled: false,
  hovered: null,
  selected: null,
  measuring: false,
}));
