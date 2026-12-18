import type { ChangeEvent, FormEvent } from "react";
import { useCallback, useState } from "react";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { KEYS_URL, useConnectKey } from "../../lib/openrouter";

/** First run: connect an OpenRouter key. Nothing else in the Review tab works without one. */
export function ConnectCard() {
  const [key, setKey] = useState("");
  const { checking, connect, problem } = useConnectKey();
  const onKey = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setKey(event.target.value),
    []
  );
  const submit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (key.trim()) {
        connect(key).catch(() => undefined);
      }
    },
    [connect, key]
  );

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <Mascot size={112} state="help" />
      <h2 className="m-0 text-base font-semibold">Get a design review</h2>
      <p className="text-slate m-0 max-w-76 text-sm">
        A model looks at a picture of the area and its measured spacing, type
        and colors, then lists what to fix, each with the Tailwind change. It
        runs on your own OpenRouter key.
      </p>
      <form
        className="mt-1 flex w-full max-w-80 flex-col gap-2 text-left"
        onSubmit={submit}
      >
        <label className="flex flex-col gap-1">
          <span className="text-slate text-xs">OpenRouter API key</span>
          <input
            autoComplete="off"
            className="bg-mist h-9 rounded-[9px] px-3 font-mono text-[13px] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
            onChange={onKey}
            placeholder="sk-or-v1-…"
            spellCheck={false}
            type="password"
            value={key}
          />
        </label>
        {problem ? (
          <p className="text-danger m-0 text-xs" role="alert">
            {problem}
          </p>
        ) : null}
        <Button
          disabled={checking || !key.trim()}
          type="submit"
          variant="primary"
        >
          {checking ? "Checking the key…" : "Connect"}
        </Button>
        <a
          className="text-slate hover:text-graphite self-center text-xs underline underline-offset-2"
          href={KEYS_URL}
          rel="noreferrer"
          target="_blank"
        >
          Make a key on OpenRouter
        </a>
      </form>
      <p className="text-slate m-0 mt-2 max-w-80 text-[11.5px] leading-[1.45]">
        The key stays in this browser. Each review sends a picture of the area
        and its styles to OpenRouter and the model you pick, and is paid from
        your OpenRouter credit.
      </p>
    </div>
  );
}
