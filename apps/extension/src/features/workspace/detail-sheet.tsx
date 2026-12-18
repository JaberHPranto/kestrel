import {
  REFERENCES_DIR,
  referenceFiles,
  referencePrompt,
  referenceSlug,
  referencesRequest,
} from "@kestrel/inspector-core";
import type { ChangeEvent, FocusEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import type {
  EntryPatch,
  LibraryEntry,
  LibraryItem,
} from "../../lib/library-store";
import { deleteItem, loadItem, updateItem } from "../../lib/library-store";
import { toReference } from "../../lib/reference-export";
import { copyImage, hostOf, KIND_ONE, longDate } from "./shared";

const TAG_SEPARATOR = /\s*,\s*/u;

type CodeView = "prompt" | "jsx" | "svg";

function codeFor(view: CodeView, item: LibraryItem): string {
  if (view === "jsx") {
    return item.jsx ?? "";
  }
  if (view === "svg") {
    return item.svg ?? "";
  }
  return referencePrompt(toReference(item));
}

const FILE_NOTES: Record<string, string> = {
  "reference.png": "the picture",
  "icon.svg": "the icon",
  "original.jsx": "its markup there",
  "PROMPT.md": "your note, what to build",
};

/** The picture on a dotted board, with its size drawn as ruler lines. */
function Measured({
  entry,
  image,
}: {
  entry: LibraryEntry;
  image: string | null;
}) {
  const { size } = entry;
  return (
    <div className="kestrel-board relative rounded-[10px] pt-9 pr-7 pb-6 pl-11 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
      {size ? (
        <>
          <div className="absolute top-3.5 right-7 left-11 flex h-2.5 items-center justify-center border-x border-[#E0B400]">
            <span className="absolute inset-x-0 top-1 h-px bg-[#E0B400]" />
            <span className="relative rounded-[3px] bg-[#FFE58A] px-1 font-mono text-[10px] text-[#8A6A00]">
              {size.width}
            </span>
          </div>
          <div className="absolute top-9 bottom-6 left-5 flex w-2.5 items-center justify-center border-y border-[#E0B400]">
            <span className="absolute inset-y-0 left-1 w-px bg-[#E0B400]" />
            <span className="relative rounded-[3px] bg-[#FFE58A] px-0.75 font-mono text-[10px] text-[#8A6A00]">
              {size.height}
            </span>
          </div>
        </>
      ) : null}
      <div className="flex min-h-24 items-center justify-center">
        {image ? (
          <img
            alt=""
            className="max-h-72 max-w-full object-contain"
            height={size?.height}
            src={image}
            width={size?.width}
          />
        ) : null}
      </div>
    </div>
  );
}

interface DetailSheetProps {
  entry: LibraryEntry;
  onClose: () => void;
  onSend: (ids: string[]) => void;
  onToast: (message: string) => void;
}

/** One reference as a spec sheet: picture with its size, your note, and what Claude Code gets. */
export function DetailSheet({
  entry,
  onClose,
  onSend,
  onToast,
}: DetailSheetProps) {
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
    (patch: EntryPatch) => {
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
  const keep = useCallback((event: ChangeEvent) => event.stopPropagation(), []);

  const send = useCallback(() => onSend([entry.id]), [entry.id, onSend]);
  const copyRequest = useCallback(() => {
    navigator.clipboard
      .writeText(referencesRequest([entry]))
      .then(() =>
        onToast(
          entry.sent
            ? "Request copied. Paste it into Claude Code."
            : "Request copied. Send it to your project first, then paste it into Claude Code."
        )
      )
      .catch(() => undefined);
  }, [entry, onToast]);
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
  const cancelDelete = useCallback(() => setConfirmDelete(false), []);
  const showPrompt = useCallback(() => setView("prompt"), []);
  const showJsx = useCallback(() => setView("jsx"), []);
  const showSvg = useCallback(() => setView("svg"), []);

  const slug = referenceSlug(entry);
  const files = item ? referenceFiles(toReference(item)) : [];

  return (
    <aside
      aria-label="Reference details"
      className="bg-paper flex min-w-0 flex-col gap-4.5 overflow-y-auto px-5.5 pt-5 pb-28 shadow-[inset_1px_0_0_var(--color-hairline)]"
      key={entry.id}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-slate text-xs">
            {KIND_ONE[entry.kind]} · saved {longDate(entry.createdAt)}
          </span>
          <input
            aria-label="Title"
            className="focus:border-hairline -mx-1 rounded-sm border border-transparent px-1 text-lg font-semibold tracking-[-0.01em] outline-none"
            defaultValue={entry.title}
            onBlur={onTitle}
            onChange={keep}
          />
        </div>
        <button
          aria-label="Close details"
          className="text-slate hover:bg-mist hover:text-graphite flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-lg"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
      </div>

      <Measured entry={entry} image={item?.image ?? entry.thumb} />

      <p className="text-slate m-0 text-xs">
        From{" "}
        <a
          className="hover:text-graphite underline underline-offset-2"
          href={entry.source.url}
          rel="noreferrer"
          target="_blank"
        >
          {entry.source.title || hostOf(entry.source.url)}
        </a>
        {entry.sent
          ? ` · in ${entry.sent.project} since ${longDate(entry.sent.at)}`
          : ""}
      </p>

      <label className="flex flex-col gap-1.5">
        <span className="text-slate text-xs">Note for Claude Code</span>
        <textarea
          className="bg-mist min-h-16 resize-y rounded-[9px] px-2.75 py-2.25 text-[13px] leading-[1.45] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
          defaultValue={entry.note}
          onBlur={onNote}
          onChange={keep}
          placeholder="What to keep or change, e.g. use our Card and make the price bigger"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-slate text-xs">Tags</span>
        <input
          className="bg-mist h-8.5 rounded-[9px] px-2.75 text-[13px] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
          defaultValue={entry.tags.join(", ")}
          onBlur={onTags}
          onChange={keep}
          placeholder="pricing, card, dark"
        />
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-slate text-xs">Claude Code gets this folder</span>
        <pre className="bg-graphite m-0 overflow-x-auto rounded-[9px] px-3.5 py-3 font-mono text-xs leading-[1.7] text-[#C9CDD4]">
          {`${REFERENCES_DIR}/\n`}
          <span className="text-paper">{`  ${slug}/\n`}</span>
          {files.map((file) => (
            <span key={file}>
              {`    ${file.padEnd(16)}`}
              <span className="text-[#8A919C]">{FILE_NOTES[file] ?? ""}</span>
              {"\n"}
            </span>
          ))}
        </pre>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={send} variant="primary">
          {entry.sent ? "Send again" : "Send to project"}
        </Button>
        <Button onClick={copyRequest} variant="secondary">
          Copy request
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
        <pre className="bg-mist m-0 max-h-80 overflow-auto rounded-md p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap">
          {item ? codeFor(view, item) : ""}
        </pre>
      </div>

      <Button
        className={cn("self-start", confirmDelete && "text-danger")}
        onBlur={cancelDelete}
        onClick={remove}
        size="sm"
        variant="ghost"
      >
        {confirmDelete ? "Click again to delete it from the library" : "Delete"}
      </Button>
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
