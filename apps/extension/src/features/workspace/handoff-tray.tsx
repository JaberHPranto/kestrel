import { useCallback } from "react";
import { cn } from "../../lib/cn";
import type { LibraryEntry } from "../../lib/library-store";

interface HandoffTrayProps {
  onClear: () => void;
  onSend: () => void;
  onZip: () => void;
  project: string | null;
  selected: LibraryEntry[];
}

const MAX_STACK = 3;

/** What's selected, collected at the bottom of the board, ready to go to the project. */
export function HandoffTray({
  onClear,
  onSend,
  onZip,
  project,
  selected,
}: HandoffTrayProps) {
  const send = useCallback(() => onSend(), [onSend]);
  const count =
    selected.length === 1 ? "1 reference" : `${selected.length} references`;
  return (
    <section
      aria-label="Hand-off"
      className="bg-graphite text-paper absolute bottom-6 left-1/2 z-20 flex w-[min(760px,calc(100%-48px))] -translate-x-1/2 flex-wrap items-center gap-3.5 rounded-2xl py-3 pr-3 pl-4 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)]"
    >
      <div className="flex">
        {selected.slice(0, MAX_STACK).map((entry, index) => (
          <span
            className="bg-paper flex size-10 items-center justify-center overflow-hidden rounded-[9px] shadow-[0_0_0_2px_var(--color-graphite)]"
            key={entry.id}
            style={{ marginLeft: index === 0 ? 0 : -10 }}
          >
            {entry.thumb ? (
              <img
                alt=""
                className="max-h-full max-w-full object-contain"
                height={40}
                src={entry.thumb}
                width={40}
              />
            ) : null}
          </span>
        ))}
      </div>
      <div className="flex min-w-[200px] flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">
          {count} {project ? `for ${project}` : "selected"}
        </span>
        <span
          className={cn(
            "truncate text-[#A3AAB5]",
            project ? "font-mono text-[11.5px]" : "text-xs"
          )}
        >
          {project
            ? `${project}/.kestrel/references`
            : "You'll choose the folder when you send"}
        </span>
      </div>
      <button
        className="h-10 cursor-pointer rounded-[10px] px-3 text-[13px] text-[#C9CDD4] hover:text-white"
        onClick={onClear}
        type="button"
      >
        Clear
      </button>
      <button
        className="h-10 cursor-pointer rounded-[10px] px-3.5 text-[13px] text-[#C9CDD4] shadow-[inset_0_0_0_1px_#3A3F48] hover:text-white"
        onClick={onZip}
        type="button"
      >
        Download .zip
      </button>
      <button
        className="bg-ultramarine hover:bg-ultramarine-ink h-10 cursor-pointer rounded-[10px] px-4.5 text-sm font-semibold"
        onClick={send}
        type="button"
      >
        Send to project
      </button>
    </section>
  );
}
