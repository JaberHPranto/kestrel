import { referencesRequest } from "@kestrel/inspector-core";
import { useCallback, useEffect, useState } from "react";
import { BRAND_NAME } from "../../lib/brand";
import type { LibraryItem } from "../../lib/library-store";
import { loadItem, updateItems } from "../../lib/library-store";
import {
  chooseProjectFolder,
  savedProjectFolder,
  writeReferences,
  zipReferences,
} from "../../lib/reference-export";
import { download } from "./shared";

async function loadAll(ids: readonly string[]): Promise<LibraryItem[]> {
  const items = await Promise.all(ids.map(loadItem));
  return items.filter((item): item is LibraryItem => item !== null);
}

/** The project folder, remembered between visits, and the ways to hand items to it. */
export function useProject(onToast: (message: string) => void) {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null);
  useEffect(() => {
    savedProjectFolder()
      .then(setFolder)
      .catch(() => setFolder(null));
  }, []);

  const choose = useCallback(async () => {
    try {
      const picked = await chooseProjectFolder();
      setFolder(picked);
      return picked;
    } catch {
      // Closing the picker isn't an error.
      return null;
    }
  }, []);

  /** Writes the items into the project, marks them sent and copies the request. */
  const send = useCallback(
    async (ids: readonly string[]): Promise<boolean> => {
      // The picker and the permission prompt need the click, so they come before anything slow.
      const target = folder ?? (await choose());
      if (!target) {
        return false;
      }
      const items = await loadAll(ids);
      if (!(await writeReferences(target, items))) {
        onToast(
          `${BRAND_NAME} needs access to ${target.name} to write there. Try again and allow it.`
        );
        return false;
      }
      await updateItems(
        items.map((item) => item.id),
        { sent: { project: target.name, at: Date.now() } }
      );
      await navigator.clipboard
        .writeText(referencesRequest(items))
        .catch(() => undefined);
      const count =
        items.length === 1 ? "1 reference" : `${items.length} references`;
      onToast(
        `Sent ${count} to ${target.name}. The request is copied: paste it into Claude Code.`
      );
      return true;
    },
    [choose, folder, onToast]
  );

  const zip = useCallback(
    async (ids: readonly string[]) => {
      const items = await loadAll(ids);
      download(await zipReferences(items), "kestrel-references.zip");
      await navigator.clipboard
        .writeText(referencesRequest(items))
        .catch(() => undefined);
      onToast(
        "Downloaded. Unzip it at your project's root, then paste the copied request into Claude Code."
      );
    },
    [onToast]
  );

  return { folder, choose, send, zip };
}
