import type { BoxModel, ElementDescription } from "@kestrel/inspector-core";
import { create } from "zustand";

/** An element on the page plus its latest measurements. */
export interface Target {
  box: BoxModel;
  description: ElementDescription;
  el: Element;
}

export interface InspectorStore {
  /** True while a spacing handle is being dragged: hover outlines would only flicker. */
  dragging: boolean;
  enabled: boolean;
  hovered: Target | null;
  /** True while Alt is held: show distances from the selection to the hovered element. */
  measuring: boolean;
  selected: Target | null;
}

export const useInspectorStore = create<InspectorStore>(() => ({
  dragging: false,
  enabled: false,
  hovered: null,
  selected: null,
  measuring: false,
}));
