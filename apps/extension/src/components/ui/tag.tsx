import type { ChangeEvent, KeyboardEvent, MouseEvent } from "react";
import { useCallback, useMemo, useState } from "react";
import { cn } from "../../lib/cn";
import { tagTint } from "../../lib/swatch";

const SIZES = {
  sm: "h-5 gap-0.5 px-1.75 text-[11px]",
  md: "h-6.5 gap-1 px-2.25 text-xs",
} as const;

interface TagChipProps {
  /** Picked as a filter: filled with the tag's color. */
  active?: boolean;
  count?: number;
  onClick?: (tag: string) => void;
  onRemove?: (tag: string) => void;
  size?: keyof typeof SIZES;
  tag: string;
}

/** A tag in its own steady tint: `#card`. Clickable as a filter, removable in an editor. */
export function TagChip({
  active = false,
  count,
  onClick,
  onRemove,
  size = "sm",
  tag,
}: TagChipProps) {
  const tint = tagTint(tag);
  const click = useCallback(() => onClick?.(tag), [onClick, tag]);
  const remove = useCallback(() => onRemove?.(tag), [onRemove, tag]);
  const style = active
    ? { background: tint.fg, color: "#fff" }
    : { background: tint.bg, color: tint.fg };
  const body = (
    <>
      <span aria-hidden="true" className="opacity-55">
        #
      </span>
      <span className="truncate">{tag}</span>
      {count === undefined ? null : (
        <span
          className={cn(
            "ml-0.5 font-mono text-[10.5px]",
            active ? "opacity-80" : "opacity-60"
          )}
        >
          {count}
        </span>
      )}
    </>
  );
  const shape = cn(
    "inline-flex max-w-full shrink-0 items-center rounded-full font-medium whitespace-nowrap",
    SIZES[size]
  );

  if (onRemove) {
    return (
      <span className={cn(shape, "pr-0.5")} style={style}>
        {body}
        <button
          aria-label={`Remove tag ${tag}`}
          className="ml-0.5 flex size-4 cursor-pointer items-center justify-center rounded-full text-[13px] leading-none opacity-60 hover:bg-black/8 hover:opacity-100"
          onClick={remove}
          type="button"
        >
          ×
        </button>
      </span>
    );
  }
  if (onClick) {
    return (
      <button
        aria-pressed={active}
        className={cn(
          shape,
          "cursor-pointer transition-[filter] hover:brightness-95"
        )}
        onClick={click}
        style={style}
        type="button"
      >
        {body}
      </button>
    );
  }
  return (
    <span className={shape} style={style}>
      {body}
    </span>
  );
}

const SEPARATOR = /[,\n]/u;
const LEADING_HASH = /^#/u;
const MAX_SUGGESTIONS = 6;

function addTags(current: readonly string[], text: string): string[] {
  const next = [...current];
  for (const raw of text.split(SEPARATOR)) {
    const tag = raw.trim().replace(LEADING_HASH, "");
    if (tag && !next.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      next.push(tag);
    }
  }
  return next;
}

interface TagInputProps {
  label: string;
  onChange: (tags: string[]) => void;
  /** Tags used elsewhere, offered while typing. */
  suggestions?: readonly string[];
  tags: readonly string[];
}

/** Tags as chips: type and press Enter or comma to add, Backspace to take the last one off. */
export function TagInput({
  label,
  onChange,
  suggestions = [],
  tags,
}: TagInputProps) {
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);

  const offered = useMemo(() => {
    const typed = draft.trim().replace(LEADING_HASH, "").toLowerCase();
    return suggestions
      .filter(
        (s) =>
          !tags.some((t) => t.toLowerCase() === s.toLowerCase()) &&
          (typed === "" || s.toLowerCase().includes(typed))
      )
      .slice(0, MAX_SUGGESTIONS);
  }, [draft, suggestions, tags]);

  const commit = useCallback(
    (text: string) => {
      const next = addTags(tags, text);
      if (next.length !== tags.length) {
        onChange(next);
      }
      setDraft("");
    },
    [onChange, tags]
  );
  const remove = useCallback(
    (tag: string) => onChange(tags.filter((t) => t !== tag)),
    [onChange, tags]
  );
  const onType = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      if (SEPARATOR.test(value)) {
        commit(value);
      } else {
        setDraft(value);
      }
    },
    [commit]
  );
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter" && draft.trim()) {
        event.preventDefault();
        commit(draft);
      } else if (event.key === "Backspace" && draft === "" && tags.length) {
        onChange(tags.slice(0, -1));
      } else if (event.key === "Escape") {
        setDraft("");
      }
    },
    [commit, draft, onChange, tags]
  );
  const onFocus = useCallback(() => setFocused(true), []);
  const onBlur = useCallback(() => {
    setFocused(false);
    if (draft.trim()) {
      commit(draft);
    }
  }, [commit, draft]);
  const pick = useCallback((tag: string) => commit(tag), [commit]);

  return (
    <div className="flex flex-col gap-1.5">
      <div
        className={cn(
          "bg-mist flex min-h-8.5 flex-wrap items-center gap-1 rounded-[9px] px-1.5 py-1.25",
          focused && "shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
        )}
      >
        {tags.map((tag) => (
          <TagChip key={tag} onRemove={remove} size="md" tag={tag} />
        ))}
        <input
          aria-label={label}
          className="placeholder:text-slate h-6.5 min-w-20 flex-1 bg-transparent px-1 text-[13px] outline-none"
          onBlur={onBlur}
          onChange={onType}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          placeholder={
            tags.length ? "Add a tag" : "Add tags, press Enter after each"
          }
          value={draft}
        />
      </div>
      {focused && offered.length ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-slate mr-0.5 text-[11px]">Used before</span>
          {offered.map((tag) => (
            <Suggestion key={tag} onPick={pick} tag={tag} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const keepFocus = (event: MouseEvent) => event.preventDefault();

/** Clicking keeps focus in the input, so the editor stays open for the next tag. */
function Suggestion({
  onPick,
  tag,
}: {
  onPick: (tag: string) => void;
  tag: string;
}) {
  const pick = useCallback(() => onPick(tag), [onPick, tag]);
  return (
    <button
      aria-label={`Add tag ${tag}`}
      className="cursor-pointer rounded-full"
      onClick={pick}
      onMouseDown={keepFocus}
      type="button"
    >
      <TagChip tag={tag} />
    </button>
  );
}
