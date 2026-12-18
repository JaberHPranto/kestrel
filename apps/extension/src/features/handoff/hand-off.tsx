import { referencesRequest } from "@kestrel/inspector-core";
import { useCallback } from "react";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import { copiedMessage, copyForClaudeCode } from "../../lib/hand-off";
import type { LibraryEntry } from "../../lib/library-store";
import { loadItem } from "../../lib/library-store";

const sinceDate = (time: number) =>
  new Date(time).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

interface HandOffProps {
  className?: string;
  entry: LibraryEntry;
  /** Sends the item into the project folder (and picks one first if needed). */
  onSend: (ids: string[]) => void;
  onToast: (message: string) => void;
  /** The connected project folder's name, if there is one. */
  project: string | null;
}

/**
 * The two ways to get a saved item to Claude Code, side by side:
 * write the files into the project and paste one line, or copy everything and paste it straight in.
 */
export function HandOff({
  className,
  entry,
  onSend,
  onToast,
  project,
}: HandOffProps) {
  const send = useCallback(() => onSend([entry.id]), [entry.id, onSend]);
  const copy = useCallback(() => {
    loadItem(entry.id)
      .then(async (item) => {
        if (!item) {
          return;
        }
        onToast(copiedMessage(await copyForClaudeCode(item)));
      })
      .catch(() =>
        onToast("Couldn't copy. Click the page once and try again.")
      );
  }, [entry.id, onToast]);
  const copyRequest = useCallback(() => {
    navigator.clipboard
      .writeText(referencesRequest([entry]))
      .then(() => onToast("Request copied. Paste it into Claude Code."))
      .catch(() => undefined);
  }, [entry, onToast]);

  const inProject = Boolean(project && entry.sent?.project === project);
  const withPicture = entry.kind !== "svg";

  let hint: string;
  if (inProject && entry.sent) {
    hint = `In ${project} since ${sinceDate(entry.sent.at)}. Sending again updates the files.`;
  } else if (project) {
    hint = `Writes the picture, code and prompt into ${project} and copies one line to paste into Claude Code.`;
  } else {
    hint = withPicture
      ? "Send asks for your project folder once. Or copy the prompt and picture and paste them straight in."
      : "Send asks for your project folder once. Or copy the prompt with the icon in it.";
  }

  return (
    <section
      aria-label="Hand to Claude Code"
      className={cn(
        "flex flex-col gap-2.5 rounded-[10px] bg-[#F3F5FF] p-3 shadow-[inset_0_0_0_1px_#DFE5FF]",
        className
      )}
    >
      <h3 className="m-0 text-[13px] font-semibold">Hand to Claude Code</h3>
      <div className="flex flex-wrap gap-2">
        <Button
          className="bg-ultramarine hover:bg-ultramarine-ink"
          onClick={send}
          size="sm"
          variant="primary"
        >
          {project ? `Send to ${project}` : "Send to project"}
        </Button>
        <Button
          className="bg-paper hover:bg-mist"
          onClick={copy}
          size="sm"
          variant="secondary"
        >
          {withPicture ? "Copy prompt + picture" : "Copy prompt"}
        </Button>
        {inProject ? (
          <Button onClick={copyRequest} size="sm" variant="ghost">
            Copy request
          </Button>
        ) : null}
      </div>
      <p className="text-slate m-0 text-xs leading-[1.45]">{hint}</p>
    </section>
  );
}
