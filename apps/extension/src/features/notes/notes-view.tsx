import type { Note } from "@kestrel/inspector-core";
import { classChange, notesToPrompt } from "@kestrel/inspector-core";
import type { ChangeEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { Kbd } from "../../components/ui/kbd";
import { cn } from "../../lib/cn";
import { sendMessage } from "../../lib/messaging";
import {
  clearNotes,
  deleteNote,
  updateNoteText,
  useNotes,
} from "../../lib/notes-store";
import { EmptyState } from "../panel/empty-state";

const COPIED_FOR_MS = 2500;

interface NoteCardProps {
  index: number;
  note: Note;
  tabId: number | null;
}

function NoteCard({ index, note, tabId }: NoteCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.text);
  const [missing, setMissing] = useState(false);
  const { target } = note;
  const change = classChange(target);

  const show = useCallback(() => {
    if (tabId === null) {
      return;
    }
    sendMessage("notes:reveal", { selector: target.selector }, tabId)
      .then((found) => setMissing(!found))
      .catch(() => setMissing(true));
  }, [tabId, target.selector]);
  const edit = useCallback(() => {
    setDraft(note.text);
    setEditing(true);
  }, [note.text]);
  const cancel = useCallback(() => setEditing(false), []);
  const save = useCallback(() => {
    const text = draft.trim();
    if (text) {
      updateNoteText(note.page, note.id, text).catch(() => undefined);
    }
    setEditing(false);
  }, [draft, note.id, note.page]);
  const remove = useCallback(() => {
    deleteNote(note.page, note.id).catch(() => undefined);
  }, [note.id, note.page]);
  const onDraft = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value),
    []
  );

  return (
    <li className="border-hairline flex gap-3 border-b px-4 py-3.5 last:border-b-0">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium",
          note.auto
            ? "border-ultramarine text-ultramarine border-[1.5px]"
            : "bg-ultramarine text-paper"
        )}
      >
        {index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {editing ? (
          <>
            <textarea
              aria-label={`Edit note ${index + 1}`}
              autoFocus
              className="border-hairline focus:border-ultramarine min-h-16 w-full resize-y rounded-md border px-2.5 py-2 text-sm outline-none"
              onChange={onDraft}
              value={draft}
            />
            <div className="flex gap-1.5">
              <Button onClick={save} size="sm" variant="primary">
                Save
              </Button>
              <Button onClick={cancel} size="sm" variant="ghost">
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <p
            className={cn(
              "m-0 text-sm whitespace-pre-wrap",
              note.auto && "text-slate"
            )}
          >
            {note.auto ? "Class change, no note yet" : note.text}
          </p>
        )}
        <p className="text-slate m-0 truncate font-mono text-[11.5px]">
          {target.label === target.tag ? `<${target.tag}>` : target.label}
          {target.text ? ` “${target.text}”` : ""}
        </p>
        {change ? (
          <p className="m-0 font-mono text-[11.5px]">
            {change.removed.map((c) => (
              <span className="text-danger mr-1.5 line-through" key={`-${c}`}>
                {c}
              </span>
            ))}
            {change.added.map((c) => (
              <span className="text-ultramarine mr-1.5" key={`+${c}`}>
                {c}
              </span>
            ))}
          </p>
        ) : null}
        {missing ? (
          <p className="text-slate m-0 text-xs">
            Not on the page right now. It may show up after you open a menu or
            scroll.
          </p>
        ) : null}
        {editing ? null : (
          <div className="-ml-2 flex gap-0.5">
            <Button onClick={show} size="sm" variant="ghost">
              Show on page
            </Button>
            <Button onClick={edit} size="sm" variant="ghost">
              {note.auto ? "Add a note" : "Edit"}
            </Button>
            <Button
              className="hover:text-danger"
              onClick={remove}
              size="sm"
              variant="ghost"
            >
              Delete
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

interface NotesViewProps {
  onStartNotes: () => void;
  page: string | null;
  tabId: number | null;
}

/** The page's notes, and the button that turns them into one prompt for Claude Code. */
export function NotesView({ page, tabId, onStartNotes }: NotesViewProps) {
  const notes = useNotes(page);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const prompt = notesToPrompt(notes);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = useCallback(() => {
    navigator.clipboard
      .writeText(prompt)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  }, [prompt]);
  const clear = useCallback(() => {
    if (!(confirmClear && page)) {
      setConfirmClear(true);
      return;
    }
    clearNotes(page).catch(() => undefined);
    setConfirmClear(false);
  }, [confirmClear, page]);

  const cancelClear = useCallback(() => setConfirmClear(false), []);

  const startButton = (
    <Button onClick={onStartNotes} variant="primary">
      Start writing notes
      <Kbd keys={["N"]} tone="dark" />
    </Button>
  );

  if (notes.length === 0) {
    return (
      <EmptyState
        action={startButton}
        mascot="agent-mode"
        title="Notes for Claude Code"
      >
        Click elements and write what should change, like “this heading can be
        larger”. Class changes you make show up here too. Then copy it all as
        one prompt and paste it into Claude Code.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="border-hairline flex flex-col gap-2.5 border-b px-4 pt-1 pb-4">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-sm font-semibold">
            {notes.length === 1 ? "1 note" : `${notes.length} notes`} on this
            page
          </h2>
          <Button onClick={onStartNotes} size="sm" variant="secondary">
            Add notes
          </Button>
        </div>
        <Button onClick={copy} variant="primary">
          {copied
            ? "Copied. Paste it into Claude Code"
            : "Copy for Claude Code"}
        </Button>
      </div>
      <ol className="m-0 list-none p-0">
        {notes.map((note, index) => (
          <NoteCard index={index} key={note.id} note={note} tabId={tabId} />
        ))}
      </ol>
      <div className="border-hairline flex flex-col gap-3 border-t px-4 py-4">
        <details className="text-xs">
          <summary className="text-slate cursor-pointer">
            Preview the prompt
          </summary>
          <pre className="bg-mist mt-2 max-h-80 overflow-auto rounded-md p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
            {prompt}
          </pre>
        </details>
        <Button
          className="hover:text-danger self-start"
          onBlur={cancelClear}
          onClick={clear}
          size="sm"
          variant="ghost"
        >
          {confirmClear
            ? "Click again to delete every note"
            : "Clear all notes"}
        </Button>
      </div>
    </div>
  );
}
