import type { CritiqueScope } from "@kestrel/inspector-core";
import type { TokenProfile } from "@kestrel/tw-engine";
import { defineExtensionMessaging } from "@webext-core/messaging";
import type { PageAnalysis } from "../features/color/analyze";
import type { CollectedArea } from "../features/critique/collect";
import type { PageSvg } from "../features/yoink/capture";
import type { ElementSnapshot } from "./snapshot";

export interface PageSvgs {
  svgs: PageSvg[];
  title: string;
  url: string;
}

export interface InspectorState {
  /** Whether there's a class edit on this page to undo. */
  canUndo: boolean;
  enabled: boolean;
  /** The tab's page as notes are keyed (no query or hash), or null before Kestrel is injected. */
  page: string | null;
  selection: ElementSnapshot | null;
}

/**
 * Every message between the page, the background worker, the side panel and the popup.
 * Direction is noted on each entry.
 */
interface ProtocolMap {
  /** content → background: a PNG of the tab's visible area. */
  "capture:visible": () => string;
  /** panel → content: set one reviewed element's classes; false when it's gone from the page. */
  "critique:apply": (data: {
    classes: string[];
    css: string;
    ref: string;
  }) => boolean;
  /** panel → content: measure and picture an area for a design review. */
  "critique:collect": (data: { scope: CritiqueScope }) => CollectedArea;
  /** panel → content: leave a note on a reviewed element; false when it's gone. */
  "critique:note": (data: { ref: string; text: string }) => boolean;
  /** panel → content: select a reviewed element and scroll to it; false when it's gone. */
  "critique:reveal": (data: { ref: string }) => boolean;
  /** panel → content: set the selection's classes, with the CSS that makes new ones work. */
  "editor:apply": (data: { classes: string[]; css: string }) => InspectorState;
  /** panel → content: put the selection's original classes back. */
  "editor:reset": () => InspectorState;
  /** panel → content: undo the latest class edit on the page and select its element. */
  "editor:undo": () => InspectorState;
  /** any → content: current state. */
  "inspector:get-state": () => InspectorState;
  /** any → content: is the inspector injected in this tab? */
  "inspector:ping": () => true;
  /** background → content: turn on, off, or flip when `enabled` is omitted. */
  "inspector:set-enabled": (data: { enabled?: boolean }) => InspectorState;
  /** content → extension pages: the inspector state changed. */
  "inspector:state-changed": (data: InspectorState) => void;
  /** popup / panel → background: inject if needed, then turn on or off in a tab. */
  "inspector:toggle-in-tab": (data: {
    tabId: number;
    enabled?: boolean;
  }) => InspectorState;
  /** panel → content: select a note's element and scroll it into view; false when it's gone. */
  "notes:reveal": (data: { selector: string }) => boolean;
  /** panel → content: turn the inspector on in note mode, so the next click starts a note. */
  "notes:start": () => InspectorState;
  /** panel → content: every color and font the page shows, counted. */
  "page:analyze": () => PageAnalysis;
  /** panel → content: the page's inline SVGs, with the page they're on. */
  "page:svgs": () => PageSvgs;
  /** content → background: open the side panel for the sender's tab. */
  "panel:open": () => { opened: boolean };
  /** content → background: open the tab's side panel, or close it when it's open. */
  "panel:toggle": () => { opened: boolean };
  /** panel → content: the shadcn tokens the page defines, with their values. */
  "tokens:read": () => TokenProfile;
}

export const { sendMessage, onMessage } =
  defineExtensionMessaging<ProtocolMap>();
