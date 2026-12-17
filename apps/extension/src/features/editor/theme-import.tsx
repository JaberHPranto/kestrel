import type { ChangeEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import type { StoredTheme } from "./use-stored-theme";

interface ThemeImportProps {
  onClear: () => Promise<void>;
  onImport: (source: string) => Promise<boolean>;
  theme: StoredTheme | null;
}

/** Lets the user bring their project's own @theme tokens (from globals.css) into the engine. */
export function ThemeImport({ theme, onImport, onClear }: ThemeImportProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const run = useCallback(
    async (source: string) => {
      const found = await onImport(source).catch(() => false);
      setMessage(
        found
          ? null
          : "No @theme block found. Tailwind v4 projects keep their tokens in one, usually in globals.css."
      );
      if (found) {
        setPasted("");
      }
    },
    [onImport]
  );

  const choose = useCallback(() => fileInput.current?.click(), []);
  const onFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) {
        await run(await file.text());
      }
    },
    [run]
  );
  const onPasteChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => setPasted(event.target.value),
    []
  );
  const usePasted = useCallback(() => run(pasted), [pasted, run]);
  const clear = useCallback(() => {
    setMessage(null);
    onClear().catch(() => undefined);
  }, [onClear]);

  return (
    <div className="flex flex-col gap-2.5">
      {theme ? (
        <p className="m-0 text-xs">
          Using {theme.tokens} {theme.tokens === 1 ? "token" : "tokens"} from
          your stylesheet on this site.
        </p>
      ) : (
        <p className="text-slate m-0 text-xs">
          Bring your own colors, fonts and breakpoints so classes like{" "}
          <span className="font-mono">bg-brand</span> work here too.
        </p>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={choose} size="sm">
          {theme ? "Replace globals.css" : "Choose globals.css"}
        </Button>
        {theme ? (
          <Button onClick={clear} size="sm" variant="ghost">
            Remove
          </Button>
        ) : null}
        <input
          accept=".css,text/css"
          className="hidden"
          onChange={onFile}
          ref={fileInput}
          type="file"
        />
      </div>
      <details className="text-xs">
        <summary className="text-slate cursor-pointer">
          Paste CSS instead
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <textarea
            aria-label="Stylesheet text"
            className="bg-mist h-28 w-full resize-y rounded-md p-2 font-mono text-[11.5px]"
            onChange={onPasteChange}
            value={pasted}
          />
          <Button disabled={pasted.trim() === ""} onClick={usePasted} size="sm">
            Use this CSS
          </Button>
        </div>
      </details>
      {message ? <p className="text-danger m-0 text-xs">{message}</p> : null}
    </div>
  );
}
