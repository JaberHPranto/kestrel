import type {
  BoxModel,
  ElementDescription,
  NoteTarget,
} from "@kestrel/inspector-core";
import type { ComputedInput } from "@kestrel/tw-engine";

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
  letterSpacing: string;
  lineHeight: string;
  position: string;
  textAlign: string;
}

/** A serializable picture of one element, sent from the page to the side panel. */
export interface ElementSnapshot {
  box: BoxModel;
  capturedAt: number;
  description: ElementDescription;
  /** Class list as the page shipped it, before any edit made in Kestrel. */
  originalClasses: string[];
  /** Page location, without query or hash. */
  page: string;
  /** Root font size in px, for converting rem-based Tailwind scales. */
  rootFontSize: number;
  /** "src/routes/sign-in.tsx:42:7" when a dev build stamped the element (@kestrel/source). */
  source: string | null;
  styles: StyleSummary;
  /** Computed values in the shape the CSS → Tailwind mapping reads. */
  tailwindInput: ComputedInput;
  /** The element as a note would describe it: text, context, source, selector. */
  target: NoteTarget;
}
