import type {
  Critique,
  CritiqueElement,
  CritiquePoint,
  CritiqueScope,
} from "@kestrel/inspector-core";
import type { ChangeEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import type { InspectorState } from "../../lib/messaging";
import { sendMessage } from "../../lib/messaging";
import type { AiSettings, ModelOption } from "../../lib/openrouter";
import {
  defaultModel,
  errorText,
  forgetAiSettings,
  isAbort,
  listVisionModels,
  reviewDesign,
  saveAiSettings,
  useAiSettings,
} from "../../lib/openrouter";
import { usePageEngine } from "../editor/tailwind-view";
import { useStoredTheme } from "../editor/use-stored-theme";
import { EmptyState } from "../panel/empty-state";
import type { CollectedArea } from "./collect";
import { ConnectCard } from "./connect-card";
import { PointCard } from "./point-card";
import { useReviewStore, useTabReview } from "./review-store";

const TRAILING_DOT = /\.$/u;
const GONE =
  "That element isn't on the page anymore. Run the review again to point at the current page.";

function ScopePill({
  active,
  disabled,
  hint,
  label,
  onPick,
  scope,
}: {
  active: boolean;
  disabled?: boolean;
  hint: string;
  label: string;
  onPick: (scope: CritiqueScope) => void;
  scope: CritiqueScope;
}) {
  const pick = useCallback(() => onPick(scope), [onPick, scope]);
  return (
    <button
      aria-pressed={active}
      className={cn(
        "flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-0.5 rounded-[9px] px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "bg-[#EEF2FF] shadow-[inset_0_0_0_1.5px_var(--color-ultramarine)]"
          : "hover:bg-mist shadow-[inset_0_0_0_1px_var(--color-hairline)]"
      )}
      disabled={disabled}
      onClick={pick}
      type="button"
    >
      <span className="text-[13px] font-medium">{label}</span>
      <span className="text-slate w-full truncate text-[11.5px]">{hint}</span>
    </button>
  );
}

/** Model choice, key replacement and disconnecting. */
function AiSettingsSection({ settings }: { settings: AiSettings }) {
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

interface ReviewResultsProps {
  area: CollectedArea;
  critique: Critique;
  elements: Map<string, CritiqueElement>;
  isBuildable: (name: string) => boolean;
  model: string;
  noted: string[];
  onNote: (point: CritiquePoint) => void;
  onReveal: (ref: string) => void;
  onTry: (point: CritiquePoint) => void;
  onUndo: (point: CritiquePoint) => void;
  tried: Record<string, string[]>;
}

/** The review's summary and its points. */
function ReviewResults({
  area,
  critique,
  elements,
  isBuildable,
  model,
  noted,
  onNote,
  onReveal,
  onTry,
  onUndo,
  tried,
}: ReviewResultsProps) {
  return (
    <div className="flex flex-col">
      <div className="flex gap-3 px-4 py-3.5 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
        <div className="kestrel-board flex h-18 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md p-1.5 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
          <img
            alt=""
            className="max-h-full max-w-full object-contain"
            height={60}
            src={area.image}
            width={84}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-slate m-0 text-[11.5px]">
            {critique.points.length
              ? `${critique.points.length} to fix in ${area.rootLabel}`
              : `Nothing to fix in ${area.rootLabel}`}
          </p>
          {critique.summary ? (
            <p className="m-0 text-[13px] leading-[1.45]">{critique.summary}</p>
          ) : null}
        </div>
      </div>
      {critique.points.length ? (
        <ul aria-label="Review points" className="m-0 list-none p-0">
          {critique.points.map((point) => (
            <PointCard
              element={point.ref ? (elements.get(point.ref) ?? null) : null}
              isBuildable={isBuildable}
              key={point.id}
              noted={noted.includes(point.id)}
              onNote={onNote}
              onReveal={onReveal}
              onTry={onTry}
              onUndo={onUndo}
              point={point}
              tried={Boolean(tried[point.id])}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
          <Mascot size={88} state="success" />
          <p className="text-slate m-0 text-sm">
            Nothing worth changing here. Try the whole screen, or say what feels
            off.
          </p>
        </div>
      )}
      <p className="text-slate m-0 px-4 py-3 text-[11.5px]">
        Reviewed by {model}. Notes you add show up in the Notes tab, ready for
        Claude Code.
      </p>
    </div>
  );
}

interface ReviewViewProps {
  onStart: () => void;
  state: InspectorState;
  tabId: number | null;
}

/** AI design review: pick an area, get points to fix, try them on the page or note them. */
export function ReviewView({ onStart, state, tabId }: ReviewViewProps) {
  const settings = useAiSettings();
  const review = useTabReview(tabId);
  const patchTab = useReviewStore((store) => store.patch);
  const patch = useCallback(
    (next: Parameters<typeof patchTab>[1]) => {
      if (tabId !== null) {
        patchTab(tabId, next);
      }
    },
    [patchTab, tabId]
  );
  const abort = useRef<AbortController | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const stored = useStoredTheme(state.page ?? "");
  const { engine } = usePageEngine(
    tabId,
    stored.ready ? (stored.theme?.css ?? "") : null
  );

  const hasSelection = Boolean(state.selection);
  const scope: CritiqueScope =
    review.scope === "selection" && !hasSelection ? "screen" : review.scope;
  const elements = useMemo(
    () => new Map((review.area?.request.elements ?? []).map((e) => [e.ref, e])),
    [review.area]
  );

  const pickScope = useCallback(
    (next: CritiqueScope) => patch({ scope: next }),
    [patch]
  );
  const onFocus = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) =>
      patch({ focus: event.target.value }),
    [patch]
  );
  const toggleSettings = useCallback(() => setShowSettings((v) => !v), []);

  const run = useCallback(async () => {
    if (tabId === null || !settings?.apiKey) {
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setNotice(null);
    patch({
      status: "running",
      error: null,
      critique: null,
      tried: {},
      noted: [],
    });
    try {
      const area = await sendMessage("critique:collect", { scope }, tabId);
      patch({
        area,
        classesNow: Object.fromEntries(
          area.request.elements.map((e) => [e.ref, e.classes])
        ),
      });
      const { critique, model } = await reviewDesign(
        settings,
        { ...area.request, focus: review.focus },
        area.image,
        controller.signal
      );
      if (!controller.signal.aborted) {
        patch({ status: "done", critique, model });
      }
    } catch (error) {
      patch(
        isAbort(error)
          ? { status: "idle" }
          : { status: "failed", error: errorText(error) }
      );
    }
  }, [patch, review.focus, scope, settings, tabId]);
  const onRun = useCallback(() => {
    run().catch(() => undefined);
  }, [run]);
  const cancel = useCallback(() => abort.current?.abort(), []);

  /** CSS for every class the page didn't ship, since an element's injected CSS is replaced whole. */
  const cssFor = useCallback(
    (ref: string, classes: string[]) => {
      if (!engine) {
        return "";
      }
      const shipped = review.area?.originalClasses[ref] ?? [];
      const fresh = classes.filter(
        (c) => !shipped.includes(c) && engine.cssFor(c) !== null
      );
      return fresh.length ? engine.build(fresh) : "";
    },
    [engine, review.area]
  );
  const isBuildable = useCallback(
    (name: string) => (engine ? engine.cssFor(name) !== null : false),
    [engine]
  );

  const apply = useCallback(
    async (ref: string, classes: string[]) => {
      if (tabId === null) {
        return false;
      }
      const ok = await sendMessage(
        "critique:apply",
        { ref, classes, css: cssFor(ref, classes) },
        tabId
      ).catch(() => false);
      if (!ok) {
        setNotice(GONE);
      }
      return ok;
    },
    [cssFor, tabId]
  );
  const tryPoint = useCallback(
    (point: CritiquePoint) => {
      const { fix, ref } = point;
      const before = ref ? review.classesNow[ref] : undefined;
      if (!(fix && ref && before)) {
        return;
      }
      const added = fix.add.filter(
        (c) => isBuildable(c) && !before.includes(c)
      );
      const next = [...before.filter((c) => !fix.remove.includes(c)), ...added];
      apply(ref, next)
        .then((ok) => {
          if (ok) {
            patch({
              classesNow: { ...review.classesNow, [ref]: next },
              tried: { ...review.tried, [point.id]: before },
            });
          }
        })
        .catch(() => undefined);
    },
    [apply, isBuildable, patch, review.classesNow, review.tried]
  );
  const undoPoint = useCallback(
    (point: CritiquePoint) => {
      const before = review.tried[point.id];
      if (!(point.ref && before)) {
        return;
      }
      const { ref } = point;
      apply(ref, before)
        .then((ok) => {
          if (ok) {
            const tried = { ...review.tried };
            delete tried[point.id];
            patch({
              classesNow: { ...review.classesNow, [ref]: before },
              tried,
            });
          }
        })
        .catch(() => undefined);
    },
    [apply, patch, review.classesNow, review.tried]
  );
  const notePoint = useCallback(
    (point: CritiquePoint) => {
      if (tabId === null) {
        return;
      }
      const parts = [`${point.title.replace(TRAILING_DOT, "")}.`, point.detail];
      // A fix on the page travels with the note as its class change; one not tried is spelled out.
      if (point.fix && !review.tried[point.id]) {
        const change = [
          point.fix.remove.length
            ? `remove \`${point.fix.remove.join(" ")}\``
            : "",
          point.fix.add.length ? `add \`${point.fix.add.join(" ")}\`` : "",
        ].filter(Boolean);
        parts.push(`Suggested: ${change.join(", ")}.`);
      }
      sendMessage(
        "critique:note",
        { ref: point.ref ?? "e0", text: parts.filter(Boolean).join(" ") },
        tabId
      )
        .then((ok) => {
          if (ok) {
            patch({ noted: [...review.noted, point.id] });
          } else {
            setNotice(GONE);
          }
        })
        .catch(() => setNotice(GONE));
    },
    [patch, review.noted, review.tried, tabId]
  );
  const reveal = useCallback(
    (ref: string) => {
      if (tabId !== null) {
        sendMessage("critique:reveal", { ref }, tabId)
          .then((ok) => {
            if (!ok) {
              setNotice(GONE);
            }
          })
          .catch(() => setNotice(GONE));
      }
    },
    [tabId]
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
        The review measures the page through the inspector. Start it, then come
        back here.
      </EmptyState>
    );
  }

  const selectionHint = state.selection
    ? `${state.selection.description.label} and what's around it`
    : "Select an element first";
  const running = review.status === "running";
  const { critique } = review;

  return (
    <section className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 pt-3.5 pb-4 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-sm font-semibold">Design review</h2>
          <Button onClick={toggleSettings} size="sm" variant="ghost">
            {showSettings ? "Done" : "Settings"}
          </Button>
        </div>
        {showSettings ? <AiSettingsSection settings={settings} /> : null}
        <div className="flex gap-2">
          <ScopePill
            active={scope === "selection"}
            disabled={!hasSelection}
            hint={selectionHint}
            label="Selection"
            onPick={pickScope}
            scope="selection"
          />
          <ScopePill
            active={scope === "screen"}
            hint="Everything in view"
            label="Visible screen"
            onPick={pickScope}
            scope="screen"
          />
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-slate text-xs">
            Anything in particular? (optional)
          </span>
          <textarea
            className="bg-mist min-h-14 resize-y rounded-[9px] px-2.75 py-2 text-[13px] leading-[1.45] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
            onChange={onFocus}
            placeholder="e.g. the cards feel crowded, the price doesn't stand out"
            value={review.focus}
          />
        </label>
        {running ? (
          <div className="flex items-center gap-3" role="status">
            <Mascot size={44} state="loading" />
            <p className="text-slate m-0 flex-1 text-[13px]">
              Reviewing {review.area ? review.area.rootLabel : "the area"}…
            </p>
            <Button onClick={cancel} size="sm" variant="secondary">
              Cancel
            </Button>
          </div>
        ) : (
          <Button onClick={onRun} variant="primary">
            {critique ? "Review again" : "Review design"}
          </Button>
        )}
      </div>

      {notice ? (
        <p
          className="m-0 bg-[#FFF4E5] px-4 py-2.5 text-xs text-[#8A4B00]"
          role="alert"
        >
          {notice}
        </p>
      ) : null}

      {review.status === "failed" ? (
        <div className="flex flex-col items-center gap-2 px-6 py-6 text-center">
          <Mascot size={88} state="error" />
          <p className="m-0 text-sm font-medium">The review didn't come back</p>
          <p className="text-slate m-0 max-w-76 text-xs" role="alert">
            {review.error}
          </p>
        </div>
      ) : null}

      {critique && review.area ? (
        <ReviewResults
          area={review.area}
          critique={critique}
          elements={elements}
          isBuildable={isBuildable}
          model={review.model}
          noted={review.noted}
          onNote={notePoint}
          onReveal={reveal}
          onTry={tryPoint}
          onUndo={undoPoint}
          tried={review.tried}
        />
      ) : null}
    </section>
  );
}
