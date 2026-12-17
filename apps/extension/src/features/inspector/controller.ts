import { describeElement, measureElement } from "@kestrel/inspector-core";
import { sendMessage } from "../../lib/messaging";
import type { ElementSnapshot } from "../../lib/snapshot";
import { buildSnapshot } from "./snapshot";
import type { Target } from "./store";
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

function toTarget(el: Element): Target {
  return { el, box: measureElement(el), description: describeElement(el) };
}

export interface InspectorController {
  destroy: () => void;
  isEnabled: () => boolean;
  select: (el: Element | null) => void;
  /** The selected element itself, while it is still on the page. */
  selectedElement: () => Element | null;
  selection: () => ElementSnapshot | null;
  setEnabled: (enabled: boolean) => void;
}

/**
 * Wires page events to the inspector store. The HUD's shadow host is passed in so events
 * on Kestrel's own toolbar are left alone.
 */
export function createInspectorController(
  getHost: () => Element | null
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
    const { enabled } = store.getState();
    sendMessage("inspector:state-changed", {
      enabled,
      selection: controller.selection(),
    }).catch(() => {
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
      controller.select(elementAt(event.clientX, event.clientY));
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { selected } = store.getState();
    if (event.key === "Alt") {
      store.setState({ measuring: true });
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (selected) {
        controller.select(null);
      } else {
        controller.setEnabled(false);
      }
      return;
    }
    if (!selected || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) {
      return;
    }
    const next =
      event.key === "ArrowUp"
        ? selected.el.parentElement
        : selected.el.firstElementChild;
    if (next && next !== document.documentElement) {
      event.preventDefault();
      event.stopImmediatePropagation();
      controller.select(next);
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
      });
      broadcast();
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
