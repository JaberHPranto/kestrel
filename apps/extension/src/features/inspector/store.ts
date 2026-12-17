import type { BoxModel, ElementDescription } from "@kestrel/inspector-core";
import { create } from "zustand";

/** An element on the page plus its latest measurements. */
export interface Target {
  box: BoxModel;
  description: ElementDescription;
  el: Element;
}

export interface InspectorStore {
  enabled: boolean;
  hovered: Target | null;
  /** True while Alt is held: show distances from the selection to the hovered element. */
  measuring: boolean;
  selected: Target | null;
}

export const useInspectorStore = create<InspectorStore>(() => ({
  enabled: false,
  hovered: null,
  selected: null,
  measuring: false,
}));
