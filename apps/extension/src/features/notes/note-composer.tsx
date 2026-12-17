import { classChange } from "@kestrel/inspector-core";
import type { ChangeEvent, KeyboardEvent } from "react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  addNote,
  currentPage,
  deleteNote,
  updateNoteText,
} from "../../lib/notes-store";
import type { Dock } from "../hud/use-toolbar-dock";
import type { Composer } from "../inspector/store";
import { useInspectorStore } from "../inspector/store";
import { captureTarget } from "./capture";

const WIDTH = 300;
const HEIGHT_GUESS = 170;
const GAP = 8;
const EDGE = 12;
/** Room the toolbar and its hint take at their edge of the viewport. */
const TOOLBAR_ROOM = 130;

/**
 * Below the element when there's room, else above it. Always inside the viewport and clear of
 * the toolbar, whichever edge it's docked to.
 */
function placement(el: Element, height: number, dock: Dock) {
  const rect = el.getBoundingClientRect();
  const minTop = dock === "top" ? TOOLBAR_ROOM : EDGE;
  const maxBottom =
    window.innerHeight - (dock === "bottom" ? TOOLBAR_ROOM : EDGE);
  const fitsBelow = rect.bottom + GAP + height <= maxBottom;
  const wanted = fitsBelow ? rect.bottom + GAP : rect.top - GAP - height;
  const top = Math.max(minTop, Math.min(wanted, maxBottom - height));
  const left = Math.min(
    Math.max(EDGE, rect.left),
    window.innerWidth - WIDTH - EDGE
  );
  return { top, left };
}

const close = () => useInspectorStore.setState({ composer: null });

/** The box for writing a note on an element, or editing one. Enter saves, Esc cancels. */
export function NoteComposer({
  composer,
  dock,
}: {
  composer: Composer;
  dock: Dock;
}) {
  const [text, setText] = useState(composer.text);
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(HEIGHT_GUESS);
  useLayoutEffect(() => {
    const measured = box.current?.offsetHeight;
    if (measured && measured !== height) {
      setHeight(measured);
    }
  });
  const [saving, setSaving] = useState(false);
  const target = captureTarget(composer.el);
  const change = classChange(target);
  const editing = composer.noteId !== null;

  const save = useCallback(async () => {
    const value = text.trim();
    if (!value || saving) {
      return;
    }
    setSaving(true);
    const page = currentPage();
    try {
      if (composer.noteId) {
        await updateNoteText(page, composer.noteId, value);
      } else {
        await addNote({
          id: crypto.randomUUID(),
          createdAt: Date.now(),
          page,
          text: value,
          target,
        });
      }
      close();
    } finally {
      setSaving(false);
    }
  }, [composer.noteId, saving, target, text]);

  const remove = useCallback(async () => {
    if (composer.noteId) {
      await deleteNote(currentPage(), composer.noteId);
    }
    close();
  }, [composer.noteId]);

  const onChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => setText(event.target.value),
    []
  );
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        save().catch(() => undefined);
      } else if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    },
    [save]
  );
  const onSave = useCallback(() => {
    save().catch(() => undefined);
  }, [save]);
  const onRemove = useCallback(() => {
    remove().catch(() => undefined);
  }, [remove]);

  const name = target.label === target.tag ? `<${target.tag}>` : target.label;

  return (
    <div
      className="bg-graphite text-paper pointer-events-auto fixed flex flex-col gap-2 rounded-xl p-2.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06),0_14px_36px_-10px_rgb(29_32_38/0.55)]"
      data-kestrel-composer=""
      ref={box}
      style={{ ...placement(composer.el, height, dock), width: WIDTH }}
    >
      <p className="m-0 truncate px-0.5 text-xs text-[#c9cdd4]">
        {editing ? "Edit note on " : "Note on "}
        <span className="text-paper font-mono">{name}</span>
        {target.text ? <span> “{target.text}”</span> : null}
      </p>
      <textarea
        aria-label="Note"
        autoFocus
        className="text-paper focus:ring-ultramarine min-h-16 w-full resize-none rounded-md border-0 bg-[#2a2e36] px-2.5 py-2 font-sans text-sm leading-snug outline-none placeholder:text-[#8a919c] focus:ring-2"
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder="What should change? e.g. This heading can be larger"
        value={text}
      />
      {change ? (
        <p className="m-0 px-0.5 font-mono text-[11px] text-[#c9cdd4]">
          Includes your class changes:{" "}
          {change.removed.map((c) => (
            <span className="text-[#ff9b8f] line-through" key={`-${c}`}>
              {c}{" "}
            </span>
          ))}
          {change.added.map((c) => (
            <span className="text-[#9db4ff]" key={`+${c}`}>
              {c}{" "}
            </span>
          ))}
        </p>
      ) : null}
      <div className="flex items-center gap-1.5">
        {editing ? (
          <button
            className="cursor-pointer rounded-md px-2 py-1 text-xs text-[#ff9b8f] hover:bg-[#2a2e36]"
            onClick={onRemove}
            type="button"
          >
            Delete
          </button>
        ) : (
          <span className="px-0.5 text-[11px] text-[#8a919c]">
            Shift+Enter for a new line
          </span>
        )}
        <button
          className="ml-auto cursor-pointer rounded-md px-2.5 py-1 text-xs text-[#c9cdd4] hover:bg-[#2a2e36]"
          onClick={close}
          type="button"
        >
          Cancel
        </button>
        <button
          className="bg-ultramarine hover:bg-ultramarine-ink cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium disabled:cursor-default disabled:opacity-50"
          disabled={!text.trim() || saving}
          onClick={onSave}
          type="button"
        >
          {editing ? "Save" : "Add note"}
        </button>
      </div>
    </div>
  );
}
