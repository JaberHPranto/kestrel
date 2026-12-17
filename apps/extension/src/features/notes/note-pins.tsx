import type { Note } from "@kestrel/inspector-core";
import { useCallback } from "react";
import { cn } from "../../lib/cn";
import { findTarget } from "./capture";

const SIZE = 20;
const EDGE = 4;

interface PinProps {
  el: Element;
  index: number;
  note: Note;
  onOpen: (el: Element, note: Note) => void;
}

function Pin({ el, index, note, onOpen }: PinProps) {
  const rect = el.getBoundingClientRect();
  const left = Math.min(
    Math.max(EDGE, rect.left - SIZE / 2),
    window.innerWidth - SIZE - EDGE
  );
  const top = Math.min(
    Math.max(EDGE, rect.top - SIZE / 2),
    window.innerHeight - SIZE - EDGE
  );
  const open = useCallback(() => onOpen(el, note), [el, note, onOpen]);
  return (
    <button
      aria-label={`Note ${index + 1}: ${note.text || "class change"}`}
      className={cn(
        "pointer-events-auto absolute flex cursor-pointer items-center justify-center rounded-full border-2 font-mono text-[11px] font-medium shadow-[0_2px_6px_rgb(29_32_38/0.3)] hover:scale-110",
        // A class change without a note of yours: hollow, so written notes stand out.
        note.auto
          ? "bg-paper text-ultramarine border-ultramarine"
          : "bg-ultramarine text-paper border-paper"
      )}
      data-note-pin={index + 1}
      onClick={open}
      style={{ left, top, width: SIZE, height: SIZE }}
      title={note.text || "Class change. Click to add a note."}
      type="button"
    >
      {index + 1}
    </button>
  );
}

interface NotePinsProps {
  notes: readonly Note[];
  onOpen: (el: Element, note: Note) => void;
}

/** A numbered pin on each noted element that's still on the page. Clicking one edits the note. */
export function NotePins({ notes, onOpen }: NotePinsProps) {
  return (
    <>
      {notes.map((note, index) => {
        const el = findTarget(note.target.selector);
        return el ? (
          <Pin
            el={el}
            index={index}
            key={note.id}
            note={note}
            onOpen={onOpen}
          />
        ) : null;
      })}
    </>
  );
}
