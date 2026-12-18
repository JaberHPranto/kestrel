/// <reference types="wicg-file-system-access" />
import type { ReferenceItem } from "@kestrel/inspector-core";
import {
  REFERENCES_DIR,
  referencePrompt,
  referenceSlug,
} from "@kestrel/inspector-core";
import { strToU8, zipSync } from "fflate";
import type { LibraryItem } from "./library-store";

/**
 * Library items as folders a coding agent can build from: `.kestrel/references/<slug>/` with
 * reference.png, icon.svg, original.jsx and PROMPT.md. Written straight into the project folder
 * you pick (Chrome remembers it), or downloaded as a .zip to unpack at the project root.
 */

export const toReference = (item: LibraryItem): ReferenceItem => ({
  id: item.id,
  kind: item.kind,
  title: item.title,
  createdAt: item.createdAt,
  source: item.source,
  tags: item.tags,
  note: item.note,
  size: item.size,
  hasImage: Boolean(item.image),
  ...(item.jsx ? { jsx: item.jsx } : {}),
  ...(item.svg ? { svg: item.svg } : {}),
});

async function dataUrlBytes(dataUrl: string): Promise<Uint8Array> {
  const buffer = await (await fetch(dataUrl)).arrayBuffer();
  return new Uint8Array(buffer);
}

/** Every file in an item's folder, by name. */
async function folderFiles(
  item: LibraryItem
): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>();
  if (item.image) {
    files.set("reference.png", await dataUrlBytes(item.image));
  }
  if (item.svg) {
    files.set("icon.svg", strToU8(item.svg));
  }
  if (item.jsx) {
    files.set("original.jsx", strToU8(`${item.jsx}\n`));
  }
  files.set("PROMPT.md", strToU8(referencePrompt(toReference(item))));
  return files;
}

/** Keeps the references out of git unless you decide otherwise. */
const GITIGNORE =
  "# Kestrel references for your coding agent. Delete this file to commit them.\n*\n";

/** One .zip with `.kestrel/references/<slug>/…` inside, to unpack at the project root. */
export async function zipReferences(
  items: readonly LibraryItem[]
): Promise<Blob> {
  const tree: Record<string, Uint8Array> = {
    ".kestrel/.gitignore": strToU8(GITIGNORE),
  };
  const folders = await Promise.all(items.map(folderFiles));
  items.forEach((item, index) => {
    const slug = referenceSlug(item);
    for (const [name, bytes] of folders[index] ?? []) {
      tree[`${REFERENCES_DIR}/${slug}/${name}`] = bytes;
    }
  });
  const zipped = zipSync(tree, { level: 6 });
  return new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" });
}

// The project folder is remembered in IndexedDB: folder handles can't go in extension storage.
const DB = "kestrel";
const STORE = "handles";
const PROJECT = "project";

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = run(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const savedProjectFolder = () =>
  withStore<FileSystemDirectoryHandle | undefined>("readonly", (store) =>
    store.get(PROJECT)
  ).then((handle) => handle ?? null);

/** Asks you to pick your project's root folder, and remembers it. */
export async function chooseProjectFolder(): Promise<FileSystemDirectoryHandle> {
  const handle = await window.showDirectoryPicker({
    id: "kestrel-project",
    mode: "readwrite",
  });
  await withStore("readwrite", (store) => store.put(handle, PROJECT));
  return handle;
}

/** Chrome asks again after a restart; this must run inside a click. */
async function canWrite(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const options = { mode: "readwrite" } as const;
  if ((await handle.queryPermission(options)) === "granted") {
    return true;
  }
  return (await handle.requestPermission(options)) === "granted";
}

async function subfolder(parent: FileSystemDirectoryHandle, path: string) {
  let folder = parent;
  for (const part of path.split("/")) {
    // biome-ignore lint/performance/noAwaitInLoops: each folder is created inside the last one.
    folder = await folder.getDirectoryHandle(part, { create: true });
  }
  return folder;
}

async function writeFile(
  folder: FileSystemDirectoryHandle,
  name: string,
  bytes: Uint8Array
) {
  const file = await folder.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(bytes as unknown as ArrayBuffer);
  await writable.close();
}

/**
 * Writes the items into `<project>/.kestrel/references/`. Returns false when there's no project
 * folder yet or you declined access, so the caller can offer to choose one.
 */
export async function writeReferences(
  project: FileSystemDirectoryHandle,
  items: readonly LibraryItem[]
): Promise<boolean> {
  if (!(await canWrite(project))) {
    return false;
  }
  const kestrel = await subfolder(project, ".kestrel");
  try {
    await kestrel.getFileHandle(".gitignore");
  } catch {
    await writeFile(kestrel, ".gitignore", strToU8(GITIGNORE));
  }
  const references = await subfolder(project, REFERENCES_DIR);
  await Promise.all(
    items.map(async (item) => {
      const [folder, files] = await Promise.all([
        subfolder(references, referenceSlug(item)),
        folderFiles(item),
      ]);
      await Promise.all(
        [...files].map(([name, bytes]) => writeFile(folder, name, bytes))
      );
    })
  );
  return true;
}
