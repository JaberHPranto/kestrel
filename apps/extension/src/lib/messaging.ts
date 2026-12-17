import { defineExtensionMessaging } from "@webext-core/messaging";
import type { ElementSnapshot } from "./snapshot";

export interface InspectorState {
  enabled: boolean;
  selection: ElementSnapshot | null;
}

/**
 * Every message between the page, the background worker, the side panel and the popup.
 * Direction is noted on each entry.
 */
interface ProtocolMap {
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
  /** content → background: open the side panel for the sender's tab. */
  "panel:open": () => { opened: boolean };
}

export const { sendMessage, onMessage } =
  defineExtensionMessaging<ProtocolMap>();
