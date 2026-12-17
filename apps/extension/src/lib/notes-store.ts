import type { Note } from "@kestrel/inspector-core";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";

/**
 * Notes live in the extension's local storage, one list per page. The page (pins, composer) and
 * the side panel both read and write here, and storage change events keep them in step.
 */
const PREFIX = "kestrel:notes:";
const keyFor = (page: string) => `${PREFIX}${page}`;

export async function loadNotes(page: string): Promise<Note[]> {
  const key = keyFor(page);
  const found = await browser.storage.local.get(key);
  const list = found[key] as Note[] | undefined;
  return list ?? [];
}

async function saveNotes(page: string, notes: Note[]) {
  const key = keyFor(page);
  if (notes.length === 0) {
    await browser.storage.local.remove(key);
  } else {
    await browser.storage.local.set({ [key]: notes });
  }
}

export async function addNote(note: Note) {
  await saveNotes(note.page, [...(await loadNotes(note.page)), note]);
}

export async function updateNoteText(page: string, id: string, text: string) {
  const notes = await loadNotes(page);
  await saveNotes(
    page,
    notes.map((n) => (n.id === id ? { ...n, text } : n))
  );
}

export async function deleteNote(page: string, id: string) {
  await saveNotes(
    page,
    (await loadNotes(page)).filter((n) => n.id !== id)
  );
}

export function clearNotes(page: string) {
  return saveNotes(page, []);
}

/** The page's notes, oldest first, kept current as any part of Kestrel changes them. */
export function useNotes(page: string | null): Note[] {
  const [notes, setNotes] = useState<Note[]>([]);

  const reload = useCallback(() => {
    if (!page) {
      setNotes([]);
      return;
    }
    loadNotes(page)
      .then(setNotes)
      .catch(() => setNotes([]));
  }, [page]);

  useEffect(() => {
    reload();
    if (!page) {
      return;
    }
    const key = keyFor(page);
    const onChanged = (changes: Record<string, unknown>, area: string) => {
      if (area === "local" && key in changes) {
        reload();
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => browser.storage.onChanged.removeListener(onChanged);
  }, [page, reload]);

  return notes;
}

/** This page's location as notes are keyed: no query or hash. */
export const currentPage = () => `${location.origin}${location.pathname}`;
