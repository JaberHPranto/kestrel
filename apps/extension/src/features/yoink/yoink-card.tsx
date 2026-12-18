import { elementToJsx } from "@kestrel/inspector-core";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { LibraryItem } from "../../lib/library-store";
import { saveItem } from "../../lib/library-store";
import { placeNear } from "../hud/place-near";
import type { Dock } from "../hud/use-toolbar-dock";
import { useInspectorStore } from "../inspector/store";
import { elementTitle } from "../notes/capture";
import {
  captureElement,
  copyImage,
  svgCopy,
  svgIn,
  thumbnail,
} from "./capture";

const WIDTH = 300;

const close = () => useInspectorStore.setState({ yoinkFor: null });

type Busy = "image" | "save" | null;

const ACTION =
  "flex cursor-pointer items-center justify-center rounded-md bg-[#2a2e36] px-2 py-1.5 text-xs hover:bg-graphite-soft disabled:cursor-default disabled:opacity-50";

/** What you can take from one element: JSX, a picture, its SVG, or a saved library item. */
export function YoinkCard({ el, dock }: { el: Element; dock: Dock }) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(150);
  useLayoutEffect(() => {
    const measured = box.current?.offsetHeight;
    if (measured && measured !== height) {
      setHeight(measured);
    }
  });

  const svg = svgIn(el);
  const title = elementTitle(el);

  const run = useCallback(async (kind: Busy, work: () => Promise<string>) => {
    setBusy(kind);
    try {
      setStatus(await work());
    } catch {
      setStatus("That didn't work. Click the page once and try again.");
    } finally {
      setBusy(null);
    }
  }, []);

  const copyJsx = useCallback(() => {
    run(null, async () => {
      await navigator.clipboard.writeText(elementToJsx(el));
      return "JSX copied.";
    }).catch(() => undefined);
  }, [el, run]);

  const copyShot = useCallback(() => {
    run("image", async () => {
      const shot = await captureElement(el);
      await copyImage(shot.image);
      if (shot.clipped) {
        return "Image copied. Part of the element was off screen and isn't in it.";
      }
      return "Image copied.";
    }).catch(() => undefined);
  }, [el, run]);

  const copySvg = useCallback(() => {
    if (!svg) {
      return;
    }
    run(null, async () => {
      await navigator.clipboard.writeText(svgCopy(svg).markup);
      return "SVG copied.";
    }).catch(() => undefined);
  }, [run, svg]);

  const save = useCallback(() => {
    run("save", async () => {
      const shot = await captureElement(el);
      const isIcon = el instanceof SVGElement && svg !== null;
      const svgData = isIcon ? svgCopy(svg) : null;
      const item: LibraryItem = {
        id: crypto.randomUUID(),
        kind: isIcon ? "svg" : "component",
        title,
        createdAt: Date.now(),
        source: { url: location.href, title: document.title },
        tags: [],
        note: "",
        size: shot.size,
        thumb: svgData ? svgData.preview : await thumbnail(shot.image),
        image: shot.image,
        jsx: elementToJsx(el),
        ...(svgData ? { svg: svgData.markup } : {}),
      };
      await saveItem(item);
      return "Saved to your library. Find it in the panel's Assets tab.";
    }).catch(() => undefined);
  }, [el, run, svg, title]);

  return (
    <div
      className="bg-graphite text-paper pointer-events-auto fixed flex flex-col gap-2 rounded-xl p-2.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06),0_14px_36px_-10px_rgb(29_32_38/0.55)]"
      data-yoink-card=""
      ref={box}
      style={{ ...placeNear(el, { width: WIDTH, height }, dock), width: WIDTH }}
    >
      <div className="flex items-center gap-2">
        <p className="m-0 min-w-0 flex-1 truncate px-0.5 text-xs text-[#c9cdd4]">
          Yoink <span className="text-paper font-mono">{title}</span>
        </p>
        <button
          aria-label="Close"
          className="hover:bg-graphite-soft flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[#c9cdd4]"
          onClick={close}
          type="button"
        >
          ×
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button className={ACTION} onClick={copyJsx} type="button">
          Copy JSX
        </button>
        <button
          className={ACTION}
          disabled={busy !== null}
          onClick={copyShot}
          type="button"
        >
          {busy === "image" ? "Capturing…" : "Copy image"}
        </button>
        {svg ? (
          <button className={ACTION} onClick={copySvg} type="button">
            Copy SVG
          </button>
        ) : null}
        <button
          className={`${ACTION} bg-ultramarine hover:bg-ultramarine-ink font-medium ${svg ? "" : "col-span-2"}`}
          disabled={busy !== null}
          onClick={save}
          type="button"
        >
          {busy === "save" ? "Saving…" : "Save to library"}
        </button>
      </div>
      {status ? (
        <p className="m-0 px-0.5 text-xs text-[#c9cdd4]" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
