import type {
  AskAnswer,
  Critique,
  CritiqueScope,
} from "@kestrel/inspector-core";
import { create } from "zustand";
import type { CollectedArea } from "./collect";

export type ReviewStatus = "idle" | "running" | "done" | "failed";

/** "Why is this off?": one question about the selected element and its answer. */
export interface AskState {
  answer: AskAnswer | null;
  area: CollectedArea | null;
  /** The fixed element's classes from before the fix, while it's on the page. */
  before: string[] | null;
  error: string | null;
  model: string;
  noted: boolean;
  question: string;
  status: ReviewStatus;
}

export const EMPTY_ASK: AskState = {
  answer: null,
  area: null,
  before: null,
  error: null,
  model: "",
  noted: false,
  question: "",
  status: "idle",
};

export type ReviewMode = "review" | "ask";

export interface TabReview {
  area: CollectedArea | null;
  ask: AskState;
  /** Each reviewed element's classes as they are now, after any fixes you tried. */
  classesNow: Record<string, string[]>;
  critique: Critique | null;
  error: string | null;
  focus: string;
  mode: ReviewMode;
  model: string;
  /** Points turned into notes. */
  noted: string[];
  scope: CritiqueScope;
  status: ReviewStatus;
  /** Points whose fix is on the page, with the element's classes from before it. */
  tried: Record<string, string[]>;
}

export const EMPTY_REVIEW: TabReview = {
  ask: EMPTY_ASK,
  mode: "review",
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
  patchAsk: (tabId: number, patch: Partial<AskState>) => void;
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
  patchAsk: (tabId, patch) =>
    set((store) => {
      const tab = store.byTab[tabId] ?? EMPTY_REVIEW;
      return {
        byTab: {
          ...store.byTab,
          [tabId]: { ...tab, ask: { ...tab.ask, ...patch } },
        },
      };
    }),
}));

export function useTabReview(tabId: number | null): TabReview {
  return useReviewStore((store) =>
    tabId === null ? EMPTY_REVIEW : (store.byTab[tabId] ?? EMPTY_REVIEW)
  );
}
