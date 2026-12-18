import type { ChangeEvent, FocusEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { browser } from "wxt/browser";
import { Button } from "../../components/ui/button";
import type { TabItem } from "../../components/ui/segmented-tabs";
import { SegmentedTabs } from "../../components/ui/segmented-tabs";
import { cn } from "../../lib/cn";
import type { LibraryEntry, LibraryKind } from "../../lib/library-store";
import {
  deleteItem,
  loadItem,
  updateItem,
  useLibrary,
} from "../../lib/library-store";
import { EmptyState } from "../panel/empty-state";

type Filter = "all" | LibraryKind;

const FILTERS: readonly TabItem<Filter>[] = [
  { value: "all", label: "All" },
  { value: "component", label: "Elements" },
  { value: "svg", label: "SVGs" },
];

const KIND_LABEL: Record<LibraryKind, string> = {
  component: "Element",
  svg: "SVG",
  screenshot: "Image",
};

const TAG_SEPARATOR = /\s*,\s*/u;
const NOT_FILENAME = /[^\w-]+/gu;
const DONE_FOR_MS = 1500;

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const fileName = (title: string, extension: string) =>
  `${title.replace(NOT_FILENAME, "-").replace(/^-|-$/gu, "").slice(0, 60) || "kestrel"}.${extension}`;

function download(href: string, name: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  link.click();
}

async function copyImage(image: string) {
  const blob = await (await fetch(image)).blob();
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}

/** Every word of the query appears somewhere in the item's text. */
function matches(entry: LibraryEntry, query: string): boolean {
  const haystack = [
    entry.title,
    entry.note,
    entry.source.url,
    entry.source.title,
    ...entry.tags,
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

function LibraryCard({ entry }: { entry: LibraryEntry }) {
  const [done, setDone] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    if (!done) {
      return;
    }
    const timer = setTimeout(() => setDone(null), DONE_FOR_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const saveTitle = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const title = event.target.value.trim();
      if (title && title !== entry.title) {
        updateItem(entry.id, { title }).catch(() => undefined);
      }
    },
    [entry.id, entry.title]
  );
  const saveTags = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const tags = event.target.value.split(TAG_SEPARATOR).filter(Boolean);
      if (tags.join(",") !== entry.tags.join(",")) {
        updateItem(entry.id, { tags }).catch(() => undefined);
      }
    },
    [entry.id, entry.tags]
  );
  const saveNote = useCallback(
    (event: FocusEvent<HTMLTextAreaElement>) => {
      if (event.target.value !== entry.note) {
        updateItem(entry.id, { note: event.target.value }).catch(
          () => undefined
        );
      }
    },
    [entry.id, entry.note]
  );

  const copyMain = useCallback(async () => {
    const item = await loadItem(entry.id);
    const text = entry.kind === "svg" ? item?.svg : item?.jsx;
    if (text) {
      await navigator.clipboard.writeText(text);
      setDone(entry.kind === "svg" ? "SVG copied" : "JSX copied");
    }
  }, [entry.id, entry.kind]);
  const copyPicture = useCallback(async () => {
    const item = await loadItem(entry.id);
    if (item?.image) {
      await copyImage(item.image);
      setDone("Image copied");
    }
  }, [entry.id]);
  const save = useCallback(async () => {
    const item = await loadItem(entry.id);
    if (entry.kind === "svg" && item?.svg) {
      const url = URL.createObjectURL(
        new Blob([item.svg], { type: "image/svg+xml" })
      );
      download(url, fileName(entry.title, "svg"));
      setTimeout(() => URL.revokeObjectURL(url), DONE_FOR_MS);
    } else if (item?.image) {
      download(item.image, fileName(entry.title, "png"));
    }
  }, [entry.id, entry.kind, entry.title]);
  const remove = useCallback(() => {
    if (confirmDelete) {
      deleteItem(entry.id).catch(() => undefined);
    } else {
      setConfirmDelete(true);
    }
  }, [confirmDelete, entry.id]);
  const cancelDelete = useCallback(() => setConfirmDelete(false), []);
  const onCopyMain = useCallback(() => {
    copyMain().catch(() => setDone("Couldn't copy"));
  }, [copyMain]);
  const onCopyPicture = useCallback(() => {
    copyPicture().catch(() => setDone("Couldn't copy"));
  }, [copyPicture]);
  const onDownload = useCallback(() => {
    save().catch(() => undefined);
  }, [save]);
  const keep = useCallback((event: ChangeEvent) => event.stopPropagation(), []);

  return (
    <li className="border-hairline flex gap-3 border-b px-4 py-3.5 last:border-b-0">
      <div className="bg-mist flex size-18 shrink-0 items-center justify-center overflow-hidden rounded-md shadow-[inset_0_0_0_1px_rgb(29_32_38/0.06)]">
        {entry.thumb ? (
          <img
            alt=""
            className="max-h-full max-w-full object-contain"
            height={72}
            src={entry.thumb}
            width={72}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <input
          aria-label="Title"
          className="focus:border-hairline -mx-1 rounded-sm border border-transparent px-1 text-sm font-medium outline-none"
          defaultValue={entry.title}
          onBlur={saveTitle}
          onChange={keep}
        />
        <p className="text-slate m-0 truncate text-[11.5px]">
          <span className="bg-mist mr-1.5 rounded-[4px] px-1 py-px">
            {KIND_LABEL[entry.kind]}
          </span>
          <a
            className="hover:text-graphite underline-offset-2 hover:underline"
            href={entry.source.url}
            rel="noreferrer"
            target="_blank"
            title={entry.source.title || entry.source.url}
          >
            {hostOf(entry.source.url)}
          </a>
          {" · "}
          {new Date(entry.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          {entry.size ? ` · ${entry.size.width}×${entry.size.height}` : ""}
        </p>
        <input
          aria-label="Tags"
          className="border-hairline focus:border-ultramarine h-6.5 rounded-sm border px-1.5 text-xs outline-none"
          defaultValue={entry.tags.join(", ")}
          onBlur={saveTags}
          onChange={keep}
          placeholder="Tags, separated by commas"
        />
        <textarea
          aria-label="Note"
          className="border-hairline focus:border-ultramarine min-h-7 resize-y rounded-sm border px-1.5 py-1 text-xs outline-none"
          defaultValue={entry.note}
          onBlur={saveNote}
          onChange={keep}
          placeholder="Note: why you saved it, where to use it"
          rows={1}
        />
        <div className="-ml-2 flex flex-wrap gap-0.5">
          <Button onClick={onCopyMain} size="sm" variant="ghost">
            {entry.kind === "svg" ? "Copy SVG" : "Copy JSX"}
          </Button>
          {entry.kind === "svg" ? null : (
            <Button onClick={onCopyPicture} size="sm" variant="ghost">
              Copy image
            </Button>
          )}
          <Button onClick={onDownload} size="sm" variant="ghost">
            Download
          </Button>
          <Button
            className={cn("hover:text-danger", confirmDelete && "text-danger")}
            onBlur={cancelDelete}
            onClick={remove}
            size="sm"
            variant="ghost"
          >
            {confirmDelete ? "Click again to delete" : "Delete"}
          </Button>
        </div>
        {done ? (
          <p className="text-slate m-0 text-xs" role="status">
            {done}
          </p>
        ) : null}
      </div>
    </li>
  );
}

const openWorkspace = () => {
  browser.tabs
    .create({ url: browser.runtime.getURL("/workspace.html") })
    .catch(() => undefined);
};

/** Everything you've saved from any site, newest first, with search and filters. */
export function Library() {
  const entries = useLibrary();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const onQuery = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
    []
  );
  const shown = useMemo(
    () =>
      (entries ?? []).filter(
        (e) => (filter === "all" || e.kind === filter) && matches(e, query)
      ),
    [entries, filter, query]
  );

  if (entries === null) {
    return null;
  }
  if (entries.length === 0) {
    return (
      <EmptyState mascot="capturing" title="Your library">
        Press Y on a page and click an element to save it here, with a picture,
        its code and where it came from. The Page tab lists SVGs you can save
        too.
      </EmptyState>
    );
  }
  return (
    <section className="flex flex-col shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-2">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-sm font-semibold">
            Library ({entries.length})
          </h2>
          <Button onClick={openWorkspace} size="sm" variant="secondary">
            Open workspace
          </Button>
        </div>
        <SegmentedTabs
          items={FILTERS}
          label="Library filter"
          onChange={setFilter}
          value={filter}
        />
        <input
          aria-label="Search the library"
          className="border-hairline focus:border-ultramarine h-8 rounded-md border px-2.5 text-sm outline-none"
          onChange={onQuery}
          placeholder="Search titles, tags, notes and sites"
          type="search"
          value={query}
        />
      </div>
      <ul className="m-0 list-none p-0">
        {shown.map((entry) => (
          <LibraryCard entry={entry} key={entry.id} />
        ))}
      </ul>
      {shown.length === 0 ? (
        <p className="text-slate m-0 px-4 pb-4 text-xs">Nothing matches.</p>
      ) : null}
    </section>
  );
}
