import type { Critique, CritiqueScope } from "@kestrel/inspector-core";
import { create } from "zustand";
import type { CollectedArea } from "./collect";

export type ReviewStatus = "idle" | "running" | "done" | "failed";

export interface TabReview {
  area: CollectedArea | null;
  /** Each reviewed element's classes as they are now, after any fixes you tried. */
  classesNow: Record<string, string[]>;
  critique: Critique | null;
  error: string | null;
  focus: string;
  model: string;
  /** Points turned into notes. */
  noted: string[];
  scope: CritiqueScope;
  status: ReviewStatus;
  /** Points whose fix is on the page, with the element's classes from before it. */
  tried: Record<string, string[]>;
}

export const EMPTY_REVIEW: TabReview = {
  area: null,
  classesNow: {},
  critique: null,
  error: null,
  focus: "",
  model: "",
  noted: [],
  scope: "selection",
  status: "idle",
  tried: {},
};

interface ReviewStore {
  byTab: Record<number, TabReview>;
  patch: (tabId: number, patch: Partial<TabReview>) => void;
}

/** Reviews per browser tab, so switching panel views or tabs keeps them. */
export const useReviewStore = create<ReviewStore>((set) => ({
  byTab: {},
  patch: (tabId, patch) =>
    set((store) => ({
      byTab: {
        ...store.byTab,
        [tabId]: { ...(store.byTab[tabId] ?? EMPTY_REVIEW), ...patch },
      },
    })),
}));

export function useTabReview(tabId: number | null): TabReview {
  return useReviewStore((store) =>
    tabId === null ? EMPTY_REVIEW : (store.byTab[tabId] ?? EMPTY_REVIEW)
  );
}
