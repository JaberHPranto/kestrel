import { referenceClipboardPrompt } from "@kestrel/inspector-core";
import type { LibraryItem } from "./library-store";
import { toReference } from "./reference-export";

/** The key Claude Code attaches a clipboard picture with: Alt+V on Windows, Ctrl+V elsewhere (on a Mac too). */
export function imagePasteKey(): string {
  return navigator.userAgent.includes("Windows") ? "Alt+V" : "Ctrl+V";
}

/**
 * Puts everything Claude Code needs on the clipboard at once: the prompt as text, with the
 * markup inlined, and the picture as an image beside it. A terminal pastes the text; Claude
 * Code's image paste key then attaches the picture. Returns whether the picture went along.
 */
export async function copyForClaudeCode(item: LibraryItem): Promise<boolean> {
  const text = referenceClipboardPrompt(toReference(item));
  const textBlob = new Blob([text], { type: "text/plain" });
  if (item.image && item.kind !== "svg") {
    try {
      const png = await (await fetch(item.image)).blob();
      await navigator.clipboard.write([
        new ClipboardItem({ "text/plain": textBlob, [png.type]: png }),
      ]);
      return true;
    } catch {
      // Some setups refuse two kinds at once; the text alone still works.
    }
  }
  await navigator.clipboard.writeText(text);
  return false;
}

/** What to tell people right after copying, so the paste goes right the first time. */
export function copiedMessage(withPicture: boolean): string {
  return withPicture
    ? `Copied. In Claude Code, paste the text, then press ${imagePasteKey()} to attach the picture.`
    : "Copied. Paste it into Claude Code.";
}
