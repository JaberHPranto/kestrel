import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

export type LibraryKind = "component" | "svg" | "screenshot";

/** What the library list shows: everything but the large content. */
export interface LibraryEntry {
  createdAt: number;
  id: string;
  kind: LibraryKind;
  note: string;
  /** The last project folder this was written to, so the workspace can show what's handed off. */
  sent?: { at: number; project: string };
  /** Pixel size of the element when it was saved. */
  size: { height: number; width: number } | null;
  source: { title: string; url: string };
  tags: string[];
  /** A small preview image (data URL), or null. */
  thumb: string | null;
  title: string;
}

/** A saved item with its content. */
export interface LibraryItem extends LibraryEntry {
  /** PNG data URL of the element as it looked. */
  image?: string;
  jsx?: string;
  svg?: string;
}

/**
 * The library lives in extension storage: one index of entries for the list, and one key per
 * item for its content, so listing never loads every screenshot.
 */
const INDEX = "kestrel:library";
const itemKey = (id: string) => `kestrel:library:item:${id}`;

async function loadIndex(): Promise<LibraryEntry[]> {
  const found = await browser.storage.local.get(INDEX);
  return (found[INDEX] as LibraryEntry[] | undefined) ?? [];
}

const entryOf = ({ image: _i, jsx: _j, svg: _s, ...entry }: LibraryItem) =>
  entry;

export async function saveItem(item: LibraryItem) {
  const index = await loadIndex();
  await browser.storage.local.set({
    [itemKey(item.id)]: item,
    [INDEX]: [entryOf(item), ...index],
  });
}

export async function loadItem(id: string): Promise<LibraryItem | null> {
  const found = await browser.storage.local.get(itemKey(id));
  return (found[itemKey(id)] as LibraryItem | undefined) ?? null;
}

export type EntryPatch = Partial<
  Pick<LibraryEntry, "note" | "sent" | "tags" | "title">
>;

export async function updateItem(id: string, patch: EntryPatch) {
  const [index, item] = await Promise.all([loadIndex(), loadItem(id)]);
  await browser.storage.local.set({
    [INDEX]: index.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    ...(item ? { [itemKey(id)]: { ...item, ...patch } } : {}),
  });
}

/** The same change to several items in one write, so none of them is lost. */
export async function updateItems(ids: readonly string[], patch: EntryPatch) {
  const wanted = new Set(ids);
  const [index, items] = await Promise.all([
    loadIndex(),
    Promise.all(ids.map(loadItem)),
  ]);
  const changes: Record<string, unknown> = {
    [INDEX]: index.map((e) => (wanted.has(e.id) ? { ...e, ...patch } : e)),
  };
  for (const item of items) {
    if (item) {
      changes[itemKey(item.id)] = { ...item, ...patch };
    }
  }
  await browser.storage.local.set(changes);
}

export async function deleteItem(id: string) {
  const index = await loadIndex();
  await browser.storage.local.set({
    [INDEX]: index.filter((e) => e.id !== id),
  });
  await browser.storage.local.remove(itemKey(id));
}

/** The library's entries, newest first, kept current. */
export function useLibrary(): LibraryEntry[] | null {
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  useEffect(() => {
    const reload = () => {
      loadIndex()
        .then(setEntries)
        .catch(() => setEntries([]));
    };
    reload();
    const onChanged = (changes: Record<string, unknown>, area: string) => {
      if (area === "local" && INDEX in changes) {
        reload();
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => browser.storage.onChanged.removeListener(onChanged);
  }, []);
  return entries;
}
