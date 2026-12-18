import { useCallback } from "react";
import { TagChip } from "../../components/ui/tag";
import { cn } from "../../lib/cn";
import type { LibraryEntry } from "../../lib/library-store";
import { siteColor } from "../../lib/swatch";
import { hostOf, shortDate } from "./shared";

/** The selection handles from the on-page inspector, on a selected card's corners. */
function Corners() {
  const corner =
    "bg-paper absolute size-1.75 shadow-[0_0_0_1.5px_var(--color-ultramarine)]";
  return (
    <>
      <span className={cn(corner, "-top-1 -left-1")} />
      <span className={cn(corner, "-top-1 -right-1")} />
      <span className={cn(corner, "-bottom-1 -left-1")} />
      <span className={cn(corner, "-right-1 -bottom-1")} />
    </>
  );
}

/** Sent to the current project, sent somewhere else, or not yet. */
function Status({
  entry,
  project,
}: {
  entry: LibraryEntry;
  project: string | null;
}) {
  if (entry.sent && entry.sent.project === project) {
    return (
      <span className="rounded-full bg-[#E3F5EC] px-1.75 py-px text-[11.5px] whitespace-nowrap text-[#1F7A4D]">
        In project
      </span>
    );
  }
  if (entry.sent) {
    return (
      <span
        className="bg-mist text-slate rounded-full px-1.75 py-px text-[11.5px] whitespace-nowrap"
        title={`Sent to ${entry.sent.project}`}
      >
        In {entry.sent.project}
      </span>
    );
  }
  return null;
}

interface SpecimenCardProps {
  active: boolean;
  entry: LibraryEntry;
  onOpen: (id: string) => void;
  onSelect: (id: string) => void;
  /** Clicking a tag filters the board by it. */
  onTag: (tag: string) => void;
  project: string | null;
  selected: boolean;
}

/** One saved item as a specimen sheet: its size in ruler yellow, the picture, where it's from. */
export function SpecimenCard({
  active,
  entry,
  onOpen,
  onSelect,
  onTag,
  project,
  selected,
}: SpecimenCardProps) {
  const open = useCallback(() => onOpen(entry.id), [entry.id, onOpen]);
  const select = useCallback(() => onSelect(entry.id), [entry.id, onSelect]);
  return (
    <li
      className={cn(
        "bg-paper relative flex flex-col rounded-[4px]",
        selected
          ? "shadow-[0_0_0_1px_var(--color-ultramarine),0_10px_24px_-14px_rgb(29_32_38/0.35)]"
          : "shadow-[0_0_0_1px_var(--color-hairline)]",
        active && !selected && "shadow-[0_0_0_1.5px_var(--color-graphite)]"
      )}
      data-entry={entry.id}
    >
      {selected ? <Corners /> : null}
      <button
        className="flex cursor-pointer flex-col items-center gap-1.5 px-4.5 pt-5 pb-3.5"
        onClick={open}
        type="button"
      >
        {entry.size ? (
          <span className="rounded-[3px] bg-[#FFE58A] px-1.25 font-mono text-[10.5px] text-[#8A6A00]">
            {entry.size.width} × {entry.size.height}
          </span>
        ) : null}
        <span className="flex h-28 w-full items-center justify-center">
          {entry.thumb ? (
            <img
              alt=""
              className="max-h-full max-w-full object-contain"
              height={112}
              src={entry.thumb}
              width={200}
            />
          ) : null}
        </span>
      </button>
      <div className="flex flex-col gap-1 px-3.5 py-3 shadow-[inset_0_1px_0_var(--color-hairline-soft)]">
        <div className="flex items-center justify-between gap-2">
          <button
            className="min-w-0 cursor-pointer truncate text-left font-semibold"
            onClick={open}
            title={entry.title}
            type="button"
          >
            {entry.title}
          </button>
          <Status entry={entry} project={project} />
          <input
            aria-label={`Select ${entry.title}`}
            checked={selected}
            className="accent-ultramarine size-4 shrink-0 cursor-pointer"
            onChange={select}
            type="checkbox"
          />
        </div>
        <span className="text-slate flex min-w-0 items-center gap-1.5 font-mono text-[11.5px]">
          <span
            className="size-2 shrink-0 rounded-[2px]"
            style={{ background: siteColor(hostOf(entry.source.url)) }}
          />
          <span className="truncate">{hostOf(entry.source.url)}</span>
          <span className="shrink-0">· {shortDate(entry.createdAt)}</span>
        </span>
        {entry.tags.length ? (
          <span className="flex flex-wrap gap-1 pt-1">
            {entry.tags.map((tag) => (
              <TagChip key={tag} onClick={onTag} tag={tag} />
            ))}
          </span>
        ) : null}
      </div>
    </li>
  );
}
