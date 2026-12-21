import type { ChangeEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import type { AiSettings, ModelOption } from "../../lib/openrouter";
import {
  defaultModel,
  errorText,
  forgetAiSettings,
  listVisionModels,
  saveAiSettings,
} from "../../lib/openrouter";

/** Model choice, key replacement and disconnecting. */
export function AiSettingsSection({ settings }: { settings: AiSettings }) {
  const [models, setModels] = useState<ModelOption[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    listVisionModels()
      .then(setModels)
      .catch((error: unknown) => setProblem(errorText(error)));
  }, []);
  const pickModel = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
    saveAiSettings({ model: event.target.value }).catch(() => undefined);
  }, []);
  const disconnect = useCallback(() => {
    forgetAiSettings().catch(() => undefined);
  }, []);
  const fallback = models ? defaultModel(models) : "";

  return (
    <div className="bg-mist/60 flex flex-col gap-2.5 rounded-[10px] p-3">
      <label className="flex flex-col gap-1">
        <span className="text-slate text-xs">Model</span>
        <select
          className="bg-paper h-8.5 rounded-[8px] px-2 text-[13px] shadow-[inset_0_0_0_1px_var(--color-hairline)] outline-none"
          disabled={!models}
          onChange={pickModel}
          value={settings.model}
        >
          <option value="">
            Newest Claude Sonnet{fallback ? ` (${fallback})` : ""}
          </option>
          {(models ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <p className="text-slate m-0 text-[11.5px]">
        {problem ?? "Only models that can look at pictures are listed."}
      </p>
      <Button
        className="self-start"
        onClick={disconnect}
        size="sm"
        variant="ghost"
      >
        Disconnect OpenRouter
      </Button>
    </div>
  );
}
