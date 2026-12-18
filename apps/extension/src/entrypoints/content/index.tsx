import "../../styles/content.css";
import { readTokenProfile } from "@kestrel/tw-engine/tokens";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import type { ShadowRootContentScriptUi } from "wxt/utils/content-script-ui/shadow-root";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";
import { analyzePage } from "../../features/color/analyze";
import { pickColor } from "../../features/color/pick";
import { collectArea, elementForRef } from "../../features/critique/collect";
import {
  applyClasses,
  canUndo,
  resetClasses,
  undo,
} from "../../features/editor/page-editor";
import { HudApp } from "../../features/hud/hud-app";
import { keepOnTop } from "../../features/hud/top-layer";
import { createInspectorController } from "../../features/inspector/controller";
import { captureTarget, findTarget } from "../../features/notes/capture";
import { trackChange } from "../../features/notes/track-changes";
import { listSvgs } from "../../features/yoink/capture";
import { onMessage, sendMessage } from "../../lib/messaging";
import { addNote, currentPage } from "../../lib/notes-store";

declare global {
  interface Window {
    __kestrelInjected?: boolean;
  }
}

/** Fonts must be declared on the page itself: @font-face inside a shadow root is ignored. */
function injectDocumentStyles() {
  type FontFile =
    | "instrument-sans-latin-400-normal.woff2"
    | "instrument-sans-latin-500-normal.woff2"
    | "instrument-sans-latin-600-normal.woff2"
    | "geist-mono-latin-400-normal.woff2"
    | "geist-mono-latin-500-normal.woff2";
  const font = (file: FontFile) => browser.runtime.getURL(`/fonts/${file}`);
  const face = (family: string, weight: number, file: FontFile) =>
    `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url("${font(file)}") format("woff2")}`;
  const style = document.createElement("style");
  style.dataset.kestrel = "";
  style.textContent = [
    face("Kestrel Sans", 400, "instrument-sans-latin-400-normal.woff2"),
    face("Kestrel Sans", 500, "instrument-sans-latin-500-normal.woff2"),
    face("Kestrel Sans", 600, "instrument-sans-latin-600-normal.woff2"),
    face("Kestrel Mono", 400, "geist-mono-latin-400-normal.woff2"),
    face("Kestrel Mono", 500, "geist-mono-latin-500-normal.woff2"),
    // While inspecting, the page shows a crosshair everywhere.
    "html.kestrel-inspecting, html.kestrel-inspecting * { cursor: crosshair !important; }",
  ].join("\n");
  document.head.append(style);
}

export default defineContentScript({
  matches: ["<all_urls>"],
  // Injected on demand by the background worker, so it never runs on a tab you didn't start it on.
  registration: "runtime",
  cssInjectionMode: "ui",

  async main(ctx) {
    if (window.__kestrelInjected) {
      return;
    }
    window.__kestrelInjected = true;
    injectDocumentStyles();

    let ui: ShadowRootContentScriptUi<Root> | null = null;
    const undoLatest = () => {
      const el = undo();
      if (el) {
        trackChange(el);
        controller.select(el);
      }
    };
    const controller = createInspectorController(() => ui?.shadowHost ?? null, {
      canUndo,
      onUndo: undoLatest,
      onPickColor: () => {
        pickColor().catch(() => undefined);
      },
      onTogglePanel: () => {
        sendMessage("panel:toggle").catch(() => undefined);
      },
    });

    let stopKeepingOnTop: () => void = () => undefined;
    ui = await createShadowRootUi(ctx, {
      name: "kestrel-hud",
      position: "inline",
      anchor: "html",
      append: "last",
      isolateEvents: ["keydown", "keyup", "keypress"],
      onMount(container, _shadow, host) {
        // The host covers the viewport but lets the pointer through; only the toolbar takes clicks.
        // It sits in the top layer so app shells and dialogs can't cover it.
        stopKeepingOnTop = keepOnTop(host);
        const root = createRoot(container);
        root.render(<HudApp controller={controller} />);
        return root;
      },
      onRemove(root) {
        stopKeepingOnTop();
        root?.unmount();
      },
    });
    ui.mount();

    const state = () => controller.state();

    onMessage("inspector:ping", () => true);
    onMessage("editor:apply", ({ data }) => {
      const el = controller.selectedElement();
      if (el) {
        applyClasses(el, data.classes, data.css);
        trackChange(el);
        // Re-measure: new classes can change the size, and the panel needs the new snapshot.
        controller.select(el);
      }
      return state();
    });
    onMessage("editor:reset", () => {
      const el = controller.selectedElement();
      if (el) {
        resetClasses(el);
        trackChange(el);
        controller.select(el);
      }
      return state();
    });
    onMessage("tokens:read", () => {
      const root = window.getComputedStyle(document.documentElement);
      return readTokenProfile((name) => root.getPropertyValue(name));
    });
    onMessage("inspector:get-state", state);
    onMessage("page:analyze", () => analyzePage(ui?.shadowHost ?? null));
    onMessage("page:svgs", () => ({
      svgs: listSvgs(ui?.shadowHost ?? null),
      url: location.href,
      title: document.title,
    }));
    onMessage("editor:undo", () => {
      undoLatest();
      return state();
    });
    onMessage("notes:start", () => {
      controller.setEnabled(true);
      controller.setTool("note");
      return state();
    });
    onMessage("notes:reveal", ({ data }) => {
      const el = findTarget(data.selector);
      if (!el) {
        return false;
      }
      controller.setEnabled(true);
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      controller.select(el);
      return true;
    });
    onMessage("critique:collect", ({ data }) =>
      collectArea(
        data.scope,
        controller.selectedElement(),
        ui?.shadowHost ?? null
      )
    );
    onMessage("critique:reveal", ({ data }) => {
      const el = elementForRef(data.ref);
      if (!el) {
        return false;
      }
      controller.setEnabled(true);
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      controller.select(el);
      return true;
    });
    onMessage("critique:apply", ({ data }) => {
      const el = elementForRef(data.ref);
      if (!el) {
        return false;
      }
      applyClasses(el, data.classes, data.css);
      trackChange(el);
      controller.setEnabled(true);
      controller.select(el);
      return true;
    });
    onMessage("critique:note", async ({ data }) => {
      const el = elementForRef(data.ref);
      if (!el) {
        return false;
      }
      await addNote({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        page: currentPage(),
        text: data.text,
        target: captureTarget(el),
      });
      return true;
    });
    onMessage("inspector:set-enabled", ({ data }) => {
      controller.setEnabled(data.enabled ?? !controller.isEnabled());
      return state();
    });

    ctx.onInvalidated(() => {
      controller.destroy();
      ui?.remove();
      window.__kestrelInjected = false;
    });
  },
});
