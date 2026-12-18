import type { ChangeEvent, FocusEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { browser } from "wxt/browser";
import { Button } from "../../components/ui/button";
import { TagChip, TagInput } from "../../components/ui/tag";
import { cn } from "../../lib/cn";
import type { LibraryEntry, LibraryKind } from "../../lib/library-store";
import {
  deleteItem,
  loadItem,
  updateItem,
  useLibrary,
} from "../../lib/library-store";
import { siteColor } from "../../lib/swatch";
import { useProject } from "../../lib/use-project";
import { HandOff } from "../handoff/hand-off";
import {
  CheckIcon,
  ChevronIcon,
  CopyIcon,
  DownloadIcon,
  ExternalIcon,
  ImageIcon,
  SearchIcon,
} from "../hud/icons";
import { EmptyState } from "../panel/empty-state";

type Filter = "all" | LibraryKind;

const FILTER_NAMES: Record<Filter, string> = {
  all: "All",
  component: "Elements",
  svg: "SVGs",
  screenshot: "Images",
};

const NOT_FILENAME = /[^\w-]+/gu;
const DONE_FOR_MS = 1500;
const TOAST_MS = 8000;

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const shortDate = (time: number) =>
  new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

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

/** A short-lived "Copied" that clears itself. */
function useDone() {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (!done) {
      return;
    }
    const timer = setTimeout(() => setDone(null), DONE_FOR_MS);
    return () => clearTimeout(timer);
  }, [done]);
  return [done, setDone] as const;
}

const iconButton =
  "text-slate hover:bg-mist hover:text-graphite flex size-7.5 shrink-0 cursor-pointer items-center justify-center rounded-md";

interface RowProps {
  allTags: readonly string[];
  entry: LibraryEntry;
  onSend: (ids: string[]) => void;
  onTag: (tag: string) => void;
  onToast: (message: string) => void;
  onToggle: (id: string) => void;
  open: boolean;
  pickedTag: string | null;
  project: string | null;
}

/** Edit title, tags and note, plus the less frequent actions. Shown under an opened row. */
function RowEditor({
  allTags,
  entry,
  onDone,
  onSend,
  onToast,
  project,
}: {
  allTags: readonly string[];
  entry: LibraryEntry;
  onDone: (message: string) => void;
  onSend: (ids: string[]) => void;
  onToast: (message: string) => void;
  project: string | null;
}) {
  const [tags, setTags] = useState<string[]>(entry.tags);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
    (next: string[]) => {
      setTags(next);
      updateItem(entry.id, { tags: next }).catch(() => undefined);
    },
    [entry.id]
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
  const keep = useCallback((event: ChangeEvent) => event.stopPropagation(), []);

  const onCopyPicture = useCallback(() => {
    loadItem(entry.id)
      .then(async (item) => {
        if (item?.image) {
          await copyImage(item.image);
          onDone("Image copied");
        }
      })
      .catch(() => onDone("Couldn't copy the image"));
  }, [entry.id, onDone]);
  const onDownload = useCallback(() => {
    loadItem(entry.id)
      .then((item) => {
        if (entry.kind === "svg" && item?.svg) {
          const url = URL.createObjectURL(
            new Blob([item.svg], { type: "image/svg+xml" })
          );
          download(url, fileName(entry.title, "svg"));
          setTimeout(() => URL.revokeObjectURL(url), DONE_FOR_MS);
        } else if (item?.image) {
          download(item.image, fileName(entry.title, "png"));
        }
      })
      .catch(() => undefined);
  }, [entry.id, entry.kind, entry.title]);
  const remove = useCallback(() => {
    if (confirmDelete) {
      deleteItem(entry.id).catch(() => undefined);
    } else {
      setConfirmDelete(true);
    }
  }, [confirmDelete, entry.id]);
  const cancelDelete = useCallback(() => setConfirmDelete(false), []);

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-1 pb-4">
      <HandOff
        entry={entry}
        onSend={onSend}
        onToast={onToast}
        project={project}
      />
      <label className="flex flex-col gap-1">
        <span className="text-slate text-[11.5px]">Title</span>
        <input
          className="bg-mist h-8 rounded-[8px] px-2.5 text-[13px] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
          defaultValue={entry.title}
          onBlur={saveTitle}
          onChange={keep}
        />
      </label>
      <div className="flex flex-col gap-1">
        <span className="text-slate text-[11.5px]">Tags</span>
        <TagInput
          label={`Tags for ${entry.title}`}
          onChange={saveTags}
          suggestions={allTags}
          tags={tags}
        />
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-slate text-[11.5px]">Note for Claude Code</span>
        <textarea
          className="bg-mist min-h-14 resize-y rounded-[8px] px-2.5 py-2 text-[13px] leading-[1.45] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
          defaultValue={entry.note}
          onBlur={saveNote}
          onChange={keep}
          placeholder="Why you saved it, what to keep or change"
        />
      </label>
      <div className="-ml-1 flex flex-wrap items-center gap-0.5">
        {entry.kind === "svg" ? null : (
          <Button onClick={onCopyPicture} size="sm" variant="ghost">
            <ImageIcon height={14} width={14} />
            Copy image
          </Button>
        )}
        <Button onClick={onDownload} size="sm" variant="ghost">
          <DownloadIcon height={14} width={14} />
          Download
        </Button>
        <a
          className="text-slate hover:bg-mist hover:text-graphite inline-flex h-7.5 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium"
          href={entry.source.url}
          rel="noreferrer"
          target="_blank"
        >
          <ExternalIcon height={14} width={14} />
          Source
        </a>
        <Button
          className={cn(
            "hover:text-danger ml-auto",
            confirmDelete && "text-danger"
          )}
          onBlur={cancelDelete}
          onClick={remove}
          size="sm"
          variant="ghost"
        >
          {confirmDelete ? "Click again to delete" : "Delete"}
        </Button>
      </div>
    </div>
  );
}

/** One saved item: its picture on the board with its size, where it's from, its tags. */
function LibraryRow({
  allTags,
  entry,
  onSend,
  onTag,
  onToast,
  onToggle,
  open,
  pickedTag,
  project,
}: RowProps) {
  const [done, setDone] = useDone();
  const toggle = useCallback(() => onToggle(entry.id), [entry.id, onToggle]);
  const codeName = entry.kind === "svg" ? "SVG" : "JSX";

  const copyCode = useCallback(() => {
    loadItem(entry.id)
      .then(async (item) => {
        const text = entry.kind === "svg" ? item?.svg : item?.jsx;
        if (text) {
          await navigator.clipboard.writeText(text);
          setDone(`${codeName} copied`);
        }
      })
      .catch(() => setDone("Couldn't copy"));
  }, [codeName, entry.id, entry.kind, setDone]);

  const host = hostOf(entry.source.url);

  return (
    <li
      className={cn(
        "transition-colors",
        open
          ? "bg-paper shadow-[inset_2px_0_0_var(--color-ultramarine),inset_0_-1px_0_var(--color-hairline-soft)]"
          : "shadow-[inset_0_-1px_0_var(--color-hairline-soft)] hover:bg-[#FAFAFB]"
      )}
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <button
          aria-hidden="true"
          className="kestrel-board relative flex h-18 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md p-2 shadow-[inset_0_0_0_1px_var(--color-hairline)]"
          onClick={toggle}
          tabIndex={-1}
          type="button"
        >
          {entry.thumb ? (
            <img
              alt=""
              className="max-h-full max-w-full object-contain"
              height={56}
              src={entry.thumb}
              width={80}
            />
          ) : null}
          {entry.size ? (
            <span className="absolute bottom-1 left-1 rounded-[3px] bg-[#FFE58A] px-1 font-mono text-[9.5px] leading-[14px] text-[#8A6A00]">
              {entry.size.width}×{entry.size.height}
            </span>
          ) : null}
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <button
            aria-expanded={open}
            className="flex min-w-0 cursor-pointer flex-col gap-1 text-left"
            onClick={toggle}
            type="button"
          >
            <span className="line-clamp-2 text-[13px] leading-[1.35] font-medium">
              {entry.title}
            </span>
            <span className="text-slate flex min-w-0 items-center gap-1.5 font-mono text-[11px]">
              <span
                className="size-2 shrink-0 rounded-[2px]"
                style={{ background: siteColor(host) }}
              />
              <span className="truncate">{host}</span>
              <span className="shrink-0">· {shortDate(entry.createdAt)}</span>
            </span>
          </button>
          {entry.tags.length ? (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {entry.tags.map((tag) => (
                <TagChip
                  active={tag === pickedTag}
                  key={tag}
                  onClick={onTag}
                  tag={tag}
                />
              ))}
            </div>
          ) : null}
          {entry.note && !open ? (
            <p className="text-slate m-0 line-clamp-1 text-xs">{entry.note}</p>
          ) : null}
        </div>

        <div className="-mr-1.5 flex shrink-0 items-center">
          <button
            aria-label={done ?? `Copy ${codeName}`}
            className={cn(iconButton, done && "text-[#1F7A4D]")}
            onClick={copyCode}
            title={`Copy ${codeName}`}
            type="button"
          >
            {done ? (
              <CheckIcon height={15} width={15} />
            ) : (
              <CopyIcon height={15} width={15} />
            )}
          </button>
          <button
            aria-expanded={open}
            aria-label={open ? `Close ${entry.title}` : `Edit ${entry.title}`}
            className={iconButton}
            onClick={toggle}
            type="button"
          >
            <ChevronIcon
              className={cn("transition-transform", open && "rotate-180")}
              height={15}
              width={15}
            />
          </button>
        </div>
      </div>
      {open ? (
        <RowEditor
          allTags={allTags}
          entry={entry}
          onDone={setDone}
          onSend={onSend}
          onToast={onToast}
          project={project}
        />
      ) : null}
      <span className="sr-only" role="status">
        {done ?? ""}
      </span>
    </li>
  );
}

function FilterPill({
  active,
  count,
  filter,
  onPick,
}: {
  active: boolean;
  count: number;
  filter: Filter;
  onPick: (filter: Filter) => void;
}) {
  const pick = useCallback(() => onPick(filter), [filter, onPick]);
  return (
    <button
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.75 text-xs font-medium",
        active
          ? "bg-graphite text-paper"
          : "text-slate hover:text-graphite shadow-[inset_0_0_0_1px_var(--color-hairline)]"
      )}
      onClick={pick}
      type="button"
    >
      {FILTER_NAMES[filter]}
      <span
        className={cn(
          "font-mono text-[10.5px]",
          active ? "opacity-70" : "opacity-60"
        )}
      >
        {count}
      </span>
    </button>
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
  const [tag, setTag] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const project = useProject(setToast);
  const projectName = project.folder?.name ?? null;
  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  const send = useCallback(
    (ids: string[]) => {
      project
        .send(ids)
        .catch((error: unknown) =>
          setToast(
            error instanceof Error
              ? `That didn't work: ${error.message}`
              : "That didn't work."
          )
        );
    },
    [project]
  );

  const onQuery = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
    []
  );
  const pickTag = useCallback(
    (picked: string) =>
      setTag((current) => (current === picked ? null : picked)),
    []
  );
  const clearTag = useCallback(() => setTag(null), []);
  const toggle = useCallback(
    (id: string) => setOpenId((current) => (current === id ? null : id)),
    []
  );

  const all = useMemo(() => entries ?? [], [entries]);
  const shown = useMemo(
    () =>
      all.filter(
        (e) =>
          (filter === "all" || e.kind === filter) &&
          (tag === null || e.tags.includes(tag)) &&
          matches(e, query)
      ),
    [all, filter, query, tag]
  );
  const kinds = useMemo(() => {
    const counts = new Map<Filter, number>([["all", all.length]]);
    for (const e of all) {
      counts.set(e.kind, (counts.get(e.kind) ?? 0) + 1);
    }
    const order = Object.keys(FILTER_NAMES);
    return [...counts].sort(
      (a, b) => order.indexOf(a[0]) - order.indexOf(b[0])
    );
  }, [all]);
  const allTags = useMemo(() => {
    const seen = new Map<string, number>();
    for (const e of all) {
      for (const t of e.tags) {
        seen.set(t, (seen.get(t) ?? 0) + 1);
      }
    }
    return [...seen].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [all]);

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
    <section className="flex flex-col">
      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-3 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 flex items-baseline gap-1.5 text-sm font-semibold">
            Library
            <span className="text-slate font-mono text-xs font-normal">
              {entries.length}
            </span>
          </h2>
          <Button onClick={openWorkspace} size="sm" variant="secondary">
            Open workspace
            <ExternalIcon height={13} width={13} />
          </Button>
        </div>
        <label className="bg-mist text-slate flex h-8.5 items-center gap-2 rounded-[9px] px-2.75 focus-within:shadow-[0_0_0_1.5px_var(--color-ultramarine)]">
          <SearchIcon height={14} width={14} />
          <input
            aria-label="Search the library"
            className="text-graphite placeholder:text-slate min-w-0 flex-1 bg-transparent text-[13px] outline-none"
            onChange={onQuery}
            placeholder="Search titles, tags, notes and sites"
            type="search"
            value={query}
          />
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {kinds.map(([kind, count]) => (
            <FilterPill
              active={filter === kind}
              count={count}
              filter={kind}
              key={kind}
              onPick={setFilter}
            />
          ))}
          {tag ? (
            <span className="ml-auto">
              <TagChip onRemove={clearTag} size="md" tag={tag} />
            </span>
          ) : null}
        </div>
      </div>
      <ul className="m-0 list-none p-0">
        {shown.map((entry) => (
          <LibraryRow
            allTags={allTags}
            entry={entry}
            key={entry.id}
            onSend={send}
            onTag={pickTag}
            onToast={setToast}
            onToggle={toggle}
            open={openId === entry.id}
            pickedTag={tag}
            project={projectName}
          />
        ))}
      </ul>
      {shown.length === 0 ? (
        <p className="text-slate m-0 px-4 py-5 text-xs">Nothing matches.</p>
      ) : null}
      {toast ? (
        <div
          className="bg-graphite text-paper sticky bottom-3 z-10 mx-3 mt-3 rounded-lg px-3.5 py-2.5 text-[13px] leading-[1.45] shadow-[0_14px_36px_-10px_rgb(29_32_38/0.55)]"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </section>
  );
}
