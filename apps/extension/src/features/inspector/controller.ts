import { describeElement, measureElement } from "@kestrel/inspector-core";
import type { InspectorState } from "../../lib/messaging";
import { sendMessage } from "../../lib/messaging";
import { currentPage } from "../../lib/notes-store";
import type { ElementSnapshot } from "../../lib/snapshot";
import { buildSnapshot } from "./snapshot";
import type { Target, Tool } from "./store";
import { useInspectorStore } from "./store";

const INSPECTING_CLASS = "kestrel-inspecting";
/** Pointer and mouse events the page must not see while the inspector picks elements. */
const SWALLOWED_EVENTS = [
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "click",
  "dblclick",
  "contextmenu",
] as const;

/** Single keys that switch tools while the inspector is on: N notes, T type, Y yoink. */
const TOOL_KEYS: Record<string, Tool | undefined> = {
  n: "note",
  t: "type",
  y: "yoink",
};

/** True when a key press is typing into a field, so shortcuts must leave it alone. */
function isTyping(event: Event): boolean {
  const [target] = event.composedPath();
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function toTarget(el: Element): Target {
  return { el, box: measureElement(el), description: describeElement(el) };
}

export interface InspectorController {
  /** Opens the note box on an element, to write a new note or edit `noteId`. */
  compose: (el: Element, note?: { id: string; text: string }) => void;
  destroy: () => void;
  isEnabled: () => boolean;
  select: (el: Element | null) => void;
  /** The selected element itself, while it is still on the page. */
  selectedElement: () => Element | null;
  selection: () => ElementSnapshot | null;
  setEnabled: (enabled: boolean) => void;
  setTool: (tool: Tool) => void;
  /** What the extension pages are told about this tab. */
  state: () => InspectorState;
}

/**
 * Wires page events to the inspector store. The HUD's shadow host is passed in so events
 * on Kestrel's own toolbar are left alone.
 */
export interface ControllerHooks {
  /** Whether there's an edit to undo. */
  canUndo: () => boolean;
  /** Opens the eyedropper (C). */
  onPickColor: () => void;
  /** Opens or closes the side panel (Ctrl+Shift+K or ⌘+Shift+K). */
  onTogglePanel: () => void;
  /** Undoes the latest edit (Ctrl+Z or ⌘Z on the page). */
  onUndo: () => void;
}

export function createInspectorController(
  getHost: () => Element | null,
  hooks: ControllerHooks
): InspectorController {
  const store = useInspectorStore;
  let frame = 0;
  let lastPoint: { x: number; y: number } | null = null;

  const isOwnEvent = (event: Event) => {
    const host = getHost();
    return host !== null && event.composedPath().includes(host);
  };

  const elementAt = (x: number, y: number): Element | null => {
    const el = document.elementFromPoint(x, y);
    const host = getHost();
    if (!el || el === host || host?.contains(el)) {
      return null;
    }
    return el;
  };

  const broadcast = () => {
    sendMessage("inspector:state-changed", controller.state()).catch(() => {
      // No extension page is listening (the side panel is closed). Nothing to do.
    });
  };

  const remeasure = () => {
    frame = 0;
    const { hovered, selected, enabled } = store.getState();
    if (!enabled) {
      return;
    }
    const nextHovered = lastPoint
      ? elementAt(lastPoint.x, lastPoint.y)
      : (hovered?.el ?? null);
    store.setState({
      hovered: nextHovered ? toTarget(nextHovered) : null,
      selected: selected?.el.isConnected ? toTarget(selected.el) : null,
    });
    if (selected && !selected.el.isConnected) {
      broadcast();
    }
  };

  const schedule = () => {
    if (!frame) {
      frame = requestAnimationFrame(remeasure);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (isOwnEvent(event)) {
      lastPoint = null;
      store.setState({ hovered: null });
      return;
    }
    lastPoint = { x: event.clientX, y: event.clientY };
    schedule();
  };

  const onSwallowed = (event: Event) => {
    if (isOwnEvent(event)) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === "click" && event instanceof MouseEvent) {
      const el = elementAt(event.clientX, event.clientY);
      controller.select(el);
      const { tool } = store.getState();
      if (el && tool === "note") {
        controller.compose(el);
      } else if (tool === "yoink") {
        store.setState({ yoinkFor: el });
      }
    }
  };

  /** Stops the page from also acting on a key Kestrel used. */
  const claim = (event: KeyboardEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onEscape = (event: KeyboardEvent) => {
    claim(event);
    const { selected, composer, tool, yoinkFor } = store.getState();
    if (composer) {
      store.setState({ composer: null });
    } else if (yoinkFor) {
      store.setState({ yoinkFor: null });
    } else if (tool !== "inspect") {
      controller.setTool("inspect");
    } else if (selected) {
      controller.select(null);
    } else {
      controller.setEnabled(false);
    }
  };

  const onArrow = (event: KeyboardEvent) => {
    const { selected } = store.getState();
    if (!selected) {
      return;
    }
    const next =
      event.key === "ArrowUp"
        ? selected.el.parentElement
        : selected.el.firstElementChild;
    if (next && next !== document.documentElement) {
      claim(event);
      controller.select(next);
      // The yoink card follows the selection, so you can step out to the whole card.
      if (store.getState().yoinkFor) {
        store.setState({ yoinkFor: next });
      }
    }
  };

  /**
   * Undo and Alt. Returns true when the key was one of them, so nothing else handles it.
   * Alt alone measures; Alt as part of a shortcut (Alt+Shift+K) doesn't.
   */
  const onModifierKey = (event: KeyboardEvent): boolean => {
    const undoKey =
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === "z";
    if (undoKey) {
      claim(event);
      hooks.onUndo();
      return true;
    }
    // Chrome's own shortcut for this may be taken by another app; handle it here too.
    const panelKey =
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      event.key.toLowerCase() === "k";
    if (panelKey) {
      claim(event);
      hooks.onTogglePanel();
      return true;
    }
    if (event.key === "Alt") {
      const alone = !(event.shiftKey || event.ctrlKey || event.metaKey);
      store.setState({ measuring: alone });
      return true;
    }
    if (event.altKey && store.getState().measuring) {
      store.setState({ measuring: false });
    }
    return false;
  };

  /** Single-letter shortcuts that aren't tools: C picks a color, I shows or hides the CSS card. */
  const LETTER_ACTIONS: Record<string, (() => void) | undefined> = {
    c: () => hooks.onPickColor(),
    i: () => store.setState((s) => ({ showCss: !s.showCss })),
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Typing in Kestrel's note box or in a field on the page: no shortcuts.
    if (isTyping(event) || onModifierKey(event)) {
      return;
    }
    const plainKey = !(event.ctrlKey || event.metaKey || event.altKey);
    if (event.key === "Escape") {
      onEscape(event);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      onArrow(event);
    } else if (plainKey && LETTER_ACTIONS[event.key.toLowerCase()]) {
      claim(event);
      LETTER_ACTIONS[event.key.toLowerCase()]?.();
    } else if (plainKey && TOOL_KEYS[event.key.toLowerCase()]) {
      claim(event);
      const wanted = TOOL_KEYS[event.key.toLowerCase()] as Tool;
      controller.setTool(store.getState().tool === wanted ? "inspect" : wanted);
    }
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === "Alt") {
      store.setState({ measuring: false });
    }
  };

  const onBlur = () => store.setState({ measuring: false });

  const listen = (on: boolean) => {
    const method = on ? "addEventListener" : "removeEventListener";
    window[method](
      "pointermove",
      onPointerMove as EventListener,
      { capture: true, passive: true } as AddEventListenerOptions
    );
    for (const type of SWALLOWED_EVENTS) {
      window[method](type, onSwallowed, { capture: true });
    }
    window[method]("keydown", onKeyDown as EventListener, { capture: true });
    window[method]("keyup", onKeyUp as EventListener, { capture: true });
    window[method]("blur", onBlur);
    window[method]("scroll", schedule, {
      capture: true,
      passive: true,
    } as AddEventListenerOptions);
    window[method]("resize", schedule);
  };

  const controller: InspectorController = {
    isEnabled: () => store.getState().enabled,

    state: () => ({
      enabled: store.getState().enabled,
      canUndo: hooks.canUndo(),
      page: currentPage(),
      selection: controller.selection(),
    }),

    setEnabled(enabled) {
      if (enabled === store.getState().enabled) {
        return;
      }
      listen(enabled);
      document.documentElement.classList.toggle(INSPECTING_CLASS, enabled);
      lastPoint = null;
      store.setState({
        enabled,
        hovered: null,
        selected: null,
        measuring: false,
        composer: null,
        picked: null,
        yoinkFor: null,
        tool: "inspect",
      });
      broadcast();
    },

    setTool(tool) {
      store.setState({ tool, composer: null, yoinkFor: null });
    },

    compose(el, note) {
      store.setState({
        composer: {
          el,
          noteId: note?.id ?? null,
          text: note?.text ?? "",
          openedAt: performance.now(),
        },
      });
    },

    selection() {
      const { selected } = store.getState();
      return selected?.el.isConnected ? buildSnapshot(selected.el) : null;
    },

    selectedElement() {
      const { selected } = store.getState();
      return selected?.el.isConnected ? selected.el : null;
    },

    select(el) {
      store.setState({ selected: el ? toTarget(el) : null });
      broadcast();
    },

    destroy() {
      controller.setEnabled(false);
      if (frame) {
        cancelAnimationFrame(frame);
      }
    },
  };

  return controller;
}
