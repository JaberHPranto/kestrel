import { useCallback, useState } from "react";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import type { InspectorState } from "../../lib/messaging";
import { useAiSettings } from "../../lib/openrouter";
import { usePageEngine } from "../editor/tailwind-view";
import { useStoredTheme } from "../editor/use-stored-theme";
import { EmptyState } from "../panel/empty-state";
import { AiSettingsSection } from "./ai-settings";
import { AskWhy } from "./ask-why";
import { ConnectCard } from "./connect-card";
import { DesignReview } from "./design-review";
import type { ReviewMode } from "./review-store";
import { useReviewStore, useTabReview } from "./review-store";

const MODES: { label: string; value: ReviewMode }[] = [
  { value: "review", label: "Review the design" },
  { value: "ask", label: "Why is this off?" },
];

function ModeButton({
  active,
  label,
  onPick,
  value,
}: {
  active: boolean;
  label: string;
  onPick: (mode: ReviewMode) => void;
  value: ReviewMode;
}) {
  const pick = useCallback(() => onPick(value), [onPick, value]);
  return (
    <button
      aria-pressed={active}
      className={cn(
        "h-8 flex-1 cursor-pointer rounded-[8px] px-2 text-[13px] font-medium whitespace-nowrap",
        active
          ? "bg-paper text-graphite shadow-[0_1px_2px_rgb(29_32_38/0.12)]"
          : "text-slate hover:text-graphite"
      )}
      onClick={pick}
      type="button"
    >
      {label}
    </button>
  );
}

interface ReviewTabProps {
  onStart: () => void;
  state: InspectorState;
  tabId: number | null;
}

/** The AI tab: a design review of an area, or a question about one element. Your own OpenRouter key. */
export function ReviewView({ onStart, state, tabId }: ReviewTabProps) {
  const settings = useAiSettings();
  const { mode } = useTabReview(tabId);
  const patchTab = useReviewStore((store) => store.patch);
  const pickMode = useCallback(
    (next: ReviewMode) => {
      if (tabId !== null) {
        patchTab(tabId, { mode: next });
      }
    },
    [patchTab, tabId]
  );
  const [showSettings, setShowSettings] = useState(false);
  const toggleSettings = useCallback(() => setShowSettings((v) => !v), []);

  const stored = useStoredTheme(state.page ?? "");
  const { engine } = usePageEngine(
    tabId,
    stored.ready ? (stored.theme?.css ?? "") : null
  );

  if (settings === null) {
    return null;
  }
  if (!settings.apiKey) {
    return <ConnectCard />;
  }
  if (state.page === null) {
    return (
      <EmptyState
        action={
          <Button onClick={onStart} variant="primary">
            Start inspecting
          </Button>
        }
        mascot="hovering"
        title="Start on this page first"
      >
        Kestrel measures the page through the inspector. Start it, then come
        back here.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 pt-3.5 pb-3">
        <div className="flex items-center gap-2">
          <fieldset className="bg-mist m-0 flex min-w-0 flex-1 gap-0.5 rounded-[10px] border-0 p-0.75">
            <legend className="sr-only">What to ask</legend>
            {MODES.map((m) => (
              <ModeButton
                active={mode === m.value}
                key={m.value}
                label={m.label}
                onPick={pickMode}
                value={m.value}
              />
            ))}
          </fieldset>
          <Button onClick={toggleSettings} size="sm" variant="ghost">
            {showSettings ? "Done" : "Settings"}
          </Button>
        </div>
        {showSettings ? <AiSettingsSection settings={settings} /> : null}
      </div>
      {mode === "review" ? (
        <DesignReview
          engine={engine}
          settings={settings}
          state={state}
          tabId={tabId}
        />
      ) : (
        <AskWhy
          engine={engine}
          settings={settings}
          state={state}
          tabId={tabId}
        />
      )}
    </div>
  );
}
