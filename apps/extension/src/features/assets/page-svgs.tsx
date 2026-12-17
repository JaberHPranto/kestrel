import { useCallback, useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { saveItem } from "../../lib/library-store";
import type { PageSvgs } from "../../lib/messaging";
import { sendMessage } from "../../lib/messaging";
import { Section } from "../panel/property-row";
import type { PageSvg } from "../yoink/capture";

const DONE_FOR_MS = 1500;

interface TileProps {
  index: number;
  onCopy: (svg: PageSvg) => void;
  onSave: (svg: PageSvg, index: number) => void;
  state: "copied" | "saved" | null;
  svg: PageSvg;
}

function Tile({ index, onCopy, onSave, state, svg }: TileProps) {
  const copy = useCallback(() => onCopy(svg), [onCopy, svg]);
  const save = useCallback(() => onSave(svg, index), [index, onSave, svg]);
  return (
    <li className="group relative">
      <button
        aria-label={`Copy SVG ${index + 1} (${svg.width}×${svg.height})`}
        className="bg-mist hover:bg-hairline flex aspect-square w-full cursor-pointer items-center justify-center rounded-md p-2"
        onClick={copy}
        title={`Copy SVG · ${svg.width}×${svg.height}`}
        type="button"
      >
        <img
          alt=""
          className="h-auto max-h-full w-auto max-w-full"
          height={svg.height}
          src={svg.preview}
          width={svg.width}
        />
      </button>
      <button
        aria-label={`Save SVG ${index + 1} to the library`}
        className="bg-paper text-slate hover:text-graphite absolute top-0.5 right-0.5 flex size-5 cursor-pointer items-center justify-center rounded-sm text-xs opacity-70 shadow-[0_1px_2px_rgb(29_32_38/0.2)] group-focus-within:opacity-100 group-hover:opacity-100"
        onClick={save}
        title="Save to library"
        type="button"
      >
        +
      </button>
      {state ? (
        <span className="bg-graphite text-paper pointer-events-none absolute inset-x-0 bottom-0.5 mx-auto w-fit rounded-sm px-1 text-[10px]">
          {state === "copied" ? "Copied" : "Saved"}
        </span>
      ) : null}
    </li>
  );
}

/** The page's inline SVGs: click to copy, + to save to the library. */
export function PageSvgList({ tabId }: { tabId: number | null }) {
  const [result, setResult] = useState<PageSvgs | null>(null);
  const [flash, setFlash] = useState<{
    index: number;
    state: "copied" | "saved";
  } | null>(null);

  const read = useCallback(() => {
    if (tabId !== null) {
      sendMessage("page:svgs", undefined, tabId)
        .then(setResult)
        .catch(() => setResult(null));
    }
  }, [tabId]);
  useEffect(() => {
    read();
  }, [read]);
  useEffect(() => {
    if (!flash) {
      return;
    }
    const timer = setTimeout(() => setFlash(null), DONE_FOR_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const copy = useCallback(
    (svg: PageSvg) => {
      const index = result?.svgs.indexOf(svg) ?? -1;
      navigator.clipboard
        .writeText(svg.markup)
        .then(() => setFlash({ index, state: "copied" }))
        .catch(() => undefined);
    },
    [result]
  );
  const save = useCallback(
    (svg: PageSvg, index: number) => {
      if (!result) {
        return;
      }
      saveItem({
        id: crypto.randomUUID(),
        kind: "svg",
        title: `SVG ${svg.width}×${svg.height}`,
        createdAt: Date.now(),
        source: { url: result.url, title: result.title },
        tags: [],
        note: "",
        size: { width: svg.width, height: svg.height },
        thumb: svg.preview,
        svg: svg.markup,
      })
        .then(() => setFlash({ index, state: "saved" }))
        .catch(() => undefined);
    },
    [result]
  );

  if (!result) {
    return null;
  }
  return (
    <Section
      aside={
        <Button onClick={read} size="sm" variant="ghost">
          Refresh
        </Button>
      }
      title={`SVGs on this page (${result.svgs.length})`}
    >
      {result.svgs.length === 0 ? (
        <p className="text-slate m-0 text-xs">No inline SVGs on this page.</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-6 gap-1.5 p-0">
          {result.svgs.map((svg, index) => (
            <Tile
              index={index}
              key={svg.markup}
              onCopy={copy}
              onSave={save}
              state={flash?.index === index ? flash.state : null}
              svg={svg}
            />
          ))}
        </ul>
      )}
    </Section>
  );
}
