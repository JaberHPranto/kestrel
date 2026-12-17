import type { BoxModel, ElementDescription } from "@kestral/inspector-core";

/** Computed values the panel shows for the selected element. */
export interface StyleSummary {
  backgroundColor: string;
  borderRadius: string;
  color: string;
  display: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  gap: string;
  lineHeight: string;
  position: string;
}

/** A serializable picture of one element, sent from the page to the side panel. */
export interface ElementSnapshot {
  box: BoxModel;
  capturedAt: number;
  description: ElementDescription;
  /** Page location, without query or hash. */
  page: string;
  styles: StyleSummary;
}
