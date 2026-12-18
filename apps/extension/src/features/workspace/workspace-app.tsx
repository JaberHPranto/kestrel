import { referencePrompt, referencesRequest } from "@kestrel/inspector-core";
import type { ChangeEvent, FocusEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { KestrelMark } from "../../components/kestrel-mark";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { BRAND_NAME } from "../../lib/brand";
import { cn } from "../../lib/cn";
import type {
  LibraryEntry,
  LibraryItem,
  LibraryKind,
} from "../../lib/library-store";
import {
  deleteItem,
  loadItem,
  updateItem,
  useLibrary,
} from "../../lib/library-store";
import {
  chooseProjectFolder,
  savedProjectFolder,
  toReference,
  writeReferences,
  zipReferences,
} from "../../lib/reference-export";

type Kind = "all" | LibraryKind;

const KIND_NAMES: Record<Kind, string> = {
  all: "Everything",
  component: "Elements",
  svg: "SVGs",
  screenshot: "Images",
};
const TAG_SEPARATOR = /\s*,\s*/u;
const TOAST_MS = 6000;

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const dateOf = (time: number) =>
  new Date(time).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), TOAST_MS);
}

async function copyImage(image: string) {
  const blob = await (await fetch(image)).blob();
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}

function matchesQuery(entry: LibraryEntry, query: string) {
  const text = [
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
    .every((word) => text.includes(word));
}

function countBy(
  entries: readonly LibraryEntry[],
  key: (e: LibraryEntry) => string[]
) {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const value of key(entry)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** The project folder, remembered between visits, and how to hand items to it. */
function useProject(onToast: (message: string) => void) {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null);
  useEffect(() => {
    savedProjectFolder()
      .then(setFolder)
      .catch(() => setFolder(null));
  }, []);

  const choose = useCallback(async () => {
    try {
      const picked = await chooseProjectFolder();
      setFolder(picked);
      return picked;
    } catch {
      // Closing the picker isn't an error.
      return null;
    }
  }, []);

  /** Writes the items into the project and copies the request for Claude Code. */
  const send = useCallback(
    async (ids: readonly string[]) => {
      // The picker and the permission prompt need the click, so they come before anything slow.
      const target = folder ?? (await choose());
      if (!target) {
        return;
      }
      const items = (await Promise.all(ids.map(loadItem))).filter(
        (item): item is LibraryItem => item !== null
      );
      const written = await writeReferences(target, items);
      if (!written) {
        onToast(
          `${BRAND_NAME} needs access to ${target.name} to write there. Try again and allow it.`
        );
        return;
      }
      await navigator.clipboard
        .writeText(referencesRequest(items))
        .catch(() => undefined);
      const count =
        items.length === 1 ? "1 reference" : `${items.length} references`;
      onToast(
        `Saved ${count} to ${target.name}/.kestrel/references. The request is copied: paste it into Claude Code.`
      );
    },
    [choose, folder, onToast]
  );

  const zip = useCallback(
    async (ids: readonly string[]) => {
      const items = (await Promise.all(ids.map(loadItem))).filter(
        (item): item is LibraryItem => item !== null
      );
      download(await zipReferences(items), "kestrel-references.zip");
      await navigator.clipboard
        .writeText(referencesRequest(items))
        .catch(() => undefined);
      onToast(
        "Downloaded. Unzip it at your project's root; the request for Claude Code is copied."
      );
    },
    [onToast]
  );

  return { folder, choose, send, zip };
}

interface FilterButtonProps {
  active: boolean;
  count: number;
  label: string;
  onPick: (value: string) => void;
  value: string;
}

function FilterButton({
  active,
  count,
  label,
  onPick,
  value,
}: FilterButtonProps) {
  const pick = useCallback(() => onPick(value), [onPick, value]);
  return (
    <button
      aria-pressed={active}
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm",
        active
          ? "bg-paper text-graphite shadow-[0_1px_2px_rgb(29_32_38/0.1)]"
          : "text-slate hover:text-graphite"
      )}
      onClick={pick}
      type="button"
    >
      <span className="truncate">{label}</span>
      <span className="font-mono text-xs">{count}</span>
    </button>
  );
}

function SidebarGroup({
  title,
  children,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <h3 className="text-slate m-0 mb-1 px-2 text-xs font-medium">{title}</h3>
      {children}
    </div>
  );
}

interface CardProps {
  active: boolean;
  entry: LibraryEntry;
  onOpen: (id: string) => void;
  onSelect: (id: string) => void;
  selected: boolean;
}

function Card({ active, entry, onOpen, onSelect, selected }: CardProps) {
  const open = useCallback(() => onOpen(entry.id), [entry.id, onOpen]);
  const select = useCallback(() => onSelect(entry.id), [entry.id, onSelect]);
  return (
    <li
      className={cn(
        "bg-paper relative flex flex-col overflow-hidden rounded-lg shadow-[0_0_0_1px_var(--color-hairline)]",
        active && "shadow-[0_0_0_2px_var(--color-ultramarine)]"
      )}
    >
      <label className="bg-paper/90 absolute top-2 left-2 flex size-6 cursor-pointer items-center justify-center rounded-md shadow-[0_1px_2px_rgb(29_32_38/0.15)]">
        <input
          aria-label={`Select ${entry.title}`}
          checked={selected}
          className="accent-ultramarine size-3.5 cursor-pointer"
          onChange={select}
          type="checkbox"
        />
      </label>
      <button
        className="flex cursor-pointer flex-col text-left"
        onClick={open}
        type="button"
      >
        <div className="bg-mist flex aspect-[4/3] items-center justify-center p-3">
          {entry.thumb ? (
            <img
              alt=""
              className="max-h-full max-w-full object-contain"
              height={180}
              src={entry.thumb}
              width={240}
            />
          ) : null}
        </div>
        <div className="flex flex-col gap-1 p-3">
          <span className="truncate text-sm font-medium">{entry.title}</span>
          <span className="text-slate truncate text-xs">
            {hostOf(entry.source.url)} · {dateOf(entry.createdAt)}
          </span>
          {entry.tags.length ? (
            <span className="flex flex-wrap gap-1">
              {entry.tags.map((tag) => (
                <span
                  className="bg-mist rounded-[4px] px-1.5 py-px text-[11px]"
                  key={tag}
                >
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
        </div>
      </button>
    </li>
  );
}

type CodeView = "prompt" | "jsx" | "svg";

/** The text shown and copied for each code view. */
function codeFor(view: CodeView, item: LibraryItem): string {
  if (view === "jsx") {
    return item.jsx ?? "";
  }
  if (view === "svg") {
    return item.svg ?? "";
  }
  return referencePrompt(toReference(item));
}

interface DetailProps {
  entry: LibraryEntry;
  onClose: () => void;
  onSend: (ids: string[]) => void;
  onToast: (message: string) => void;
  onZip: (ids: string[]) => void;
}

function Detail({ entry, onClose, onSend, onToast, onZip }: DetailProps) {
  const [item, setItem] = useState<LibraryItem | null>(null);
  const [view, setView] = useState<CodeView>("prompt");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let live = true;
    loadItem(entry.id)
      .then((loaded) => {
        if (live) {
          setItem(loaded);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [entry]);

  const save = useCallback(
    (patch: Parameters<typeof updateItem>[1]) => {
      updateItem(entry.id, patch).catch(() => undefined);
    },
    [entry.id]
  );
  const onTitle = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const title = event.target.value.trim();
      if (title && title !== entry.title) {
        save({ title });
      }
    },
    [entry.title, save]
  );
  const onTags = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const tags = event.target.value.split(TAG_SEPARATOR).filter(Boolean);
      if (tags.join(",") !== entry.tags.join(",")) {
        save({ tags });
      }
    },
    [entry.tags, save]
  );
  const onNote = useCallback(
    (event: FocusEvent<HTMLTextAreaElement>) => {
      if (event.target.value !== entry.note) {
        save({ note: event.target.value });
      }
    },
    [entry.note, save]
  );
  const send = useCallback(() => onSend([entry.id]), [entry.id, onSend]);
  const zip = useCallback(() => onZip([entry.id]), [entry.id, onZip]);
  const copyCode = useCallback(() => {
    const text = item ? codeFor(view, item) : "";
    if (text) {
      navigator.clipboard
        .writeText(text)
        .then(() => onToast("Copied."))
        .catch(() => undefined);
    }
  }, [item, onToast, view]);
  const copyPicture = useCallback(() => {
    if (item?.image) {
      copyImage(item.image)
        .then(() => onToast("Image copied."))
        .catch(() => onToast("Couldn't copy the image."));
    }
  }, [item, onToast]);
  const remove = useCallback(() => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteItem(entry.id)
      .then(onClose)
      .catch(() => undefined);
  }, [confirmDelete, entry.id, onClose]);
  const showPrompt = useCallback(() => setView("prompt"), []);
  const showJsx = useCallback(() => setView("jsx"), []);
  const showSvg = useCallback(() => setView("svg"), []);
  const keep = useCallback((event: ChangeEvent) => event.stopPropagation(), []);

  const code = item ? codeFor(view, item) : "";

  return (
    <aside
      className="border-hairline bg-paper flex h-full min-w-0 flex-col overflow-y-auto border-l"
      key={entry.id}
    >
      <div className="flex items-center justify-between px-5 pt-4">
        <span className="text-slate text-xs">{KIND_NAMES[entry.kind]}</span>
        <button
          aria-label="Close details"
          className="text-slate hover:bg-mist hover:text-graphite flex size-7 cursor-pointer items-center justify-center rounded-md"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
      </div>
      <div className="flex flex-col gap-4 px-5 pt-2 pb-6">
        <div className="bg-mist flex min-h-40 items-center justify-center rounded-lg p-4">
          {item?.image || entry.thumb ? (
            <img
              alt=""
              className="max-h-80 max-w-full object-contain"
              height={entry.size?.height}
              src={item?.image ?? entry.thumb ?? ""}
              width={entry.size?.width}
            />
          ) : null}
        </div>
        <input
          aria-label="Title"
          className="focus:border-hairline -mx-1 rounded-sm border border-transparent px-1 text-lg font-semibold outline-none"
          defaultValue={entry.title}
          onBlur={onTitle}
          onChange={keep}
        />
        <p className="text-slate m-0 text-xs">
          From{" "}
          <a
            className="hover:text-graphite underline underline-offset-2"
            href={entry.source.url}
            rel="noreferrer"
            target="_blank"
          >
            {entry.source.title || hostOf(entry.source.url)}
          </a>{" "}
          · {dateOf(entry.createdAt)}
          {entry.size ? ` · ${entry.size.width} × ${entry.size.height}` : ""}
        </p>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate">Tags</span>
          <input
            className="border-hairline focus:border-ultramarine h-8 rounded-md border px-2.5 text-sm outline-none"
            defaultValue={entry.tags.join(", ")}
            onBlur={onTags}
            onChange={keep}
            placeholder="pricing, card, dark"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate">Note for Claude Code</span>
          <textarea
            className="border-hairline focus:border-ultramarine min-h-16 resize-y rounded-md border px-2.5 py-2 text-sm outline-none"
            defaultValue={entry.note}
            onBlur={onNote}
            onChange={keep}
            placeholder="What to keep or change, e.g. use our Card and make the price bigger"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button onClick={send} variant="primary">
            Send to project
          </Button>
          <Button onClick={zip} variant="secondary">
            Download .zip
          </Button>
          {item?.image ? (
            <Button onClick={copyPicture} variant="ghost">
              Copy image
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <CodeTab
              active={view === "prompt"}
              label="PROMPT.md"
              onClick={showPrompt}
            />
            {item?.jsx ? (
              <CodeTab
                active={view === "jsx"}
                label="original.jsx"
                onClick={showJsx}
              />
            ) : null}
            {item?.svg ? (
              <CodeTab
                active={view === "svg"}
                label="icon.svg"
                onClick={showSvg}
              />
            ) : null}
            <Button
              className="ml-auto"
              onClick={copyCode}
              size="sm"
              variant="ghost"
            >
              Copy
            </Button>
          </div>
          <pre className="bg-mist m-0 max-h-96 overflow-auto rounded-md p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap">
            {code}
          </pre>
        </div>
        <Button
          className={cn("self-start", confirmDelete && "text-danger")}
          onClick={remove}
          size="sm"
          variant="ghost"
        >
          {confirmDelete
            ? "Click again to delete it from the library"
            : "Delete"}
        </Button>
      </div>
    </aside>
  );
}

function CodeTab({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        "cursor-pointer rounded-md px-2 py-1 font-mono text-xs",
        active ? "bg-mist text-graphite" : "text-slate hover:text-graphite"
      )}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

/** Everything saved with Kestrel, and the way to hand it to Claude Code as reference folders. */
export function WorkspaceApp() {
  const entries = useLibrary();
  const [kind, setKind] = useState<Kind>("all");
  const [tag, setTag] = useState<string | null>(null);
  const [site, setSite] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const project = useProject(setToast);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const all = entries ?? [];
  const shown = useMemo(
    () =>
      all.filter(
        (e) =>
          (kind === "all" || e.kind === kind) &&
          (tag === null || e.tags.includes(tag)) &&
          (site === null || hostOf(e.source.url) === site) &&
          matchesQuery(e, query)
      ),
    [all, kind, query, site, tag]
  );
  const tags = useMemo(() => countBy(all, (e) => e.tags), [all]);
  const sites = useMemo(
    () => countBy(all, (e) => [hostOf(e.source.url)]),
    [all]
  );
  const kinds = useMemo(() => countBy(all, (e) => [e.kind]), [all]);
  const open = all.find((e) => e.id === openId) ?? null;

  const pickKind = useCallback((value: string) => setKind(value as Kind), []);
  const pickTag = useCallback(
    (value: string) => setTag((t) => (t === value ? null : value)),
    []
  );
  const pickSite = useCallback(
    (value: string) => setSite((s) => (s === value ? null : value)),
    []
  );
  const onQuery = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
    []
  );
  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);
  const selectShown = useCallback(
    () => setSelected(new Set(shown.map((e) => e.id))),
    [shown]
  );
  const clearSelection = useCallback(() => setSelected(new Set()), []);
  const closeDetail = useCallback(() => setOpenId(null), []);
  const report = useCallback((error: unknown) => {
    setToast(
      error instanceof Error
        ? `That didn't work: ${error.message}`
        : "That didn't work."
    );
  }, []);
  const send = useCallback(
    (ids: string[]) => project.send(ids).catch(report),
    [project, report]
  );
  const zip = useCallback(
    (ids: string[]) => project.zip(ids).catch(report),
    [project, report]
  );
  const sendSelected = useCallback(() => send([...selected]), [selected, send]);
  const zipSelected = useCallback(() => zip([...selected]), [selected, zip]);
  const copyRequest = useCallback(() => {
    const items = all.filter((e) => selected.has(e.id));
    navigator.clipboard
      .writeText(referencesRequest(items))
      .then(() =>
        setToast(
          "Request copied. Send the items to your project first, then paste it into Claude Code."
        )
      )
      .catch(() => undefined);
  }, [all, selected]);
  const chooseFolder = useCallback(() => {
    project.choose().catch(() => undefined);
  }, [project]);

  return (
    <div className="bg-mist text-graphite flex h-screen flex-col font-sans text-sm antialiased">
      <header className="border-hairline bg-paper flex h-14 shrink-0 items-center gap-3 border-b px-5">
        <KestrelMark className="size-6" />
        <h1 className="m-0 text-[15px] font-semibold">
          {BRAND_NAME} workspace
        </h1>
        <div className="ml-auto flex items-center gap-2 text-xs">
          {project.folder ? (
            <>
              <span className="text-slate">
                Project folder:{" "}
                <span className="text-graphite font-mono">
                  {project.folder.name}
                </span>
              </span>
              <Button onClick={chooseFolder} size="sm" variant="ghost">
                Change
              </Button>
            </>
          ) : (
            <Button onClick={chooseFolder} size="sm" variant="secondary">
              Choose project folder
            </Button>
          )}
        </div>
      </header>

      <div
        className={cn(
          "grid min-h-0 flex-1",
          open ? "grid-cols-[232px_1fr_440px]" : "grid-cols-[232px_1fr]"
        )}
      >
        <nav className="border-hairline flex flex-col gap-5 overflow-y-auto border-r p-3">
          <input
            aria-label="Search"
            className="border-hairline bg-paper focus:border-ultramarine h-8 rounded-md border px-2.5 text-sm outline-none"
            onChange={onQuery}
            placeholder="Search"
            type="search"
            value={query}
          />
          <SidebarGroup title="Show">
            <FilterButton
              active={kind === "all"}
              count={all.length}
              label={KIND_NAMES.all}
              onPick={pickKind}
              value="all"
            />
            {kinds.map(([value, count]) => (
              <FilterButton
                active={kind === value}
                count={count}
                key={value}
                label={KIND_NAMES[value as Kind]}
                onPick={pickKind}
                value={value}
              />
            ))}
          </SidebarGroup>
          {tags.length ? (
            <SidebarGroup title="Tags">
              {tags.map(([value, count]) => (
                <FilterButton
                  active={tag === value}
                  count={count}
                  key={value}
                  label={value}
                  onPick={pickTag}
                  value={value}
                />
              ))}
            </SidebarGroup>
          ) : null}
          {sites.length ? (
            <SidebarGroup title="Sites">
              {sites.map(([value, count]) => (
                <FilterButton
                  active={site === value}
                  count={count}
                  key={value}
                  label={value}
                  onPick={pickSite}
                  value={value}
                />
              ))}
            </SidebarGroup>
          ) : null}
        </nav>

        <main className="flex min-w-0 flex-col overflow-y-auto">
          <div className="bg-mist/95 sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 px-5 backdrop-blur">
            {selected.size > 0 ? (
              <>
                <span className="font-medium">{selected.size} selected</span>
                <Button onClick={sendSelected} size="sm" variant="primary">
                  Send to project
                </Button>
                <Button onClick={zipSelected} size="sm" variant="secondary">
                  Download .zip
                </Button>
                <Button onClick={copyRequest} size="sm" variant="ghost">
                  Copy request
                </Button>
                <Button
                  className="ml-auto"
                  onClick={clearSelection}
                  size="sm"
                  variant="ghost"
                >
                  Clear selection
                </Button>
              </>
            ) : (
              <>
                <span className="text-slate">
                  {shown.length} {shown.length === 1 ? "item" : "items"}
                </span>
                {shown.length > 0 ? (
                  <Button onClick={selectShown} size="sm" variant="ghost">
                    Select all
                  </Button>
                ) : null}
              </>
            )}
          </div>
          {entries !== null && all.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
              <Mascot className="size-28" state="capturing" />
              <h2 className="m-0 text-base font-semibold">Nothing saved yet</h2>
              <p className="text-slate m-0 max-w-sm">
                On any page, turn on the inspector, press Y and click an
                element, then Save to library. It shows up here with its picture
                and code, ready to send to Claude Code.
              </p>
            </div>
          ) : (
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4 px-5 pb-8">
              {shown.map((entry) => (
                <Card
                  active={entry.id === openId}
                  entry={entry}
                  key={entry.id}
                  onOpen={setOpenId}
                  onSelect={toggle}
                  selected={selected.has(entry.id)}
                />
              ))}
            </ul>
          )}
        </main>

        {open ? (
          <Detail
            entry={open}
            onClose={closeDetail}
            onSend={send}
            onToast={setToast}
            onZip={zip}
          />
        ) : null}
      </div>

      {toast ? (
        <div
          className="bg-graphite text-paper fixed bottom-5 left-1/2 max-w-lg -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm shadow-[0_14px_36px_-10px_rgb(29_32_38/0.55)]"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
