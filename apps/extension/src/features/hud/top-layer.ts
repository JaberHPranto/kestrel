/**
 * Keeps the HUD above everything on the page. A z-index isn't enough: dialogs, popovers and some
 * app shells (bottom tab bars, chat widgets) live in the browser's top layer, which paints over
 * any z-index. So the HUD host joins the top layer as a manual popover, and steps back to the
 * front whenever the page opens something there after it.
 */

// The UA styles for [popover] (centered, sized to content, bordered) are undone here.
const HOST_STYLE: Partial<CSSStyleDeclaration> = {
  position: "fixed",
  inset: "0",
  width: "100vw",
  height: "100vh",
  maxWidth: "none",
  maxHeight: "none",
  margin: "0",
  padding: "0",
  border: "0",
  background: "transparent",
  overflow: "visible",
  zIndex: "2147483647",
  pointerEvents: "none",
};

function raise(host: HTMLElement) {
  try {
    if (host.matches(":popover-open")) {
      host.hidePopover();
    }
    host.showPopover();
  } catch {
    // No Popover API, or the host isn't in the document: the z-index still applies.
  }
}

/** Puts the host in the top layer and keeps it there. Returns a function that stops watching. */
export function keepOnTop(host: HTMLElement): () => void {
  Object.assign(host.style, HOST_STYLE);
  host.setAttribute("popover", "manual");
  raise(host);

  // `toggle` doesn't bubble, but a capture listener on the document still sees it.
  const onToggle = (event: Event) => {
    const opened = (event as ToggleEvent).newState === "open";
    if (opened && event.target !== host) {
      raise(host);
    }
  };
  document.addEventListener("toggle", onToggle, true);
  return () => document.removeEventListener("toggle", onToggle, true);
}
