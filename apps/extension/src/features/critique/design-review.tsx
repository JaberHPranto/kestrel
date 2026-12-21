import type {
  Critique,
  CritiqueElement,
  CritiquePoint,
  CritiqueScope,
} from "@kestrel/inspector-core";
import type { TailwindEngine } from "@kestrel/tw-engine";
import type { ChangeEvent } from "react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import type { InspectorState } from "../../lib/messaging";
import { sendMessage } from "../../lib/messaging";
import type { AiSettings } from "../../lib/openrouter";
import { errorText, isAbort, reviewDesign } from "../../lib/openrouter";
import type { CollectedArea } from "./collect";
import { PointCard } from "./point-card";
import { useReviewStore, useTabReview } from "./review-store";
import { GONE, suggestedChange, usePageFixes, withFix } from "./use-page-fixes";

const TRAILING_DOT = /\.$/u;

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

interface DesignReviewProps {
  engine: TailwindEngine | null;
  settings: AiSettings;
  state: InspectorState;
  tabId: number | null;
}

/** AI design review: pick an area, get points to fix, try them on the page or note them. */
export function DesignReview({
  engine,
  settings,
  state,
  tabId,
}: DesignReviewProps) {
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
  const [notice, setNotice] = useState<string | null>(null);
  const onGone = useCallback(() => setNotice(GONE), []);
  const { apply, isBuildable, note, reveal } = usePageFixes(
    tabId,
    review.area,
    engine,
    onGone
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

  const run = useCallback(async () => {
    if (tabId === null || !settings.apiKey) {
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

  const tryPoint = useCallback(
    (point: CritiquePoint) => {
      const { fix, ref } = point;
      const before = ref ? review.classesNow[ref] : undefined;
      if (!(fix && ref && before)) {
        return;
      }
      const next = withFix(before, fix, isBuildable);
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
      const parts = [`${point.title.replace(TRAILING_DOT, "")}.`, point.detail];
      // A fix on the page travels with the note as its class change; one not tried is spelled out.
      if (point.fix && !review.tried[point.id]) {
        parts.push(suggestedChange(point.fix));
      }
      note(point.ref ?? "e0", parts.filter(Boolean).join(" "))
        .then((ok) => {
          if (ok) {
            patch({ noted: [...review.noted, point.id] });
          }
        })
        .catch(() => undefined);
    },
    [note, patch, review.noted, review.tried]
  );

  const selectionHint = state.selection
    ? `${state.selection.description.label} and what's around it`
    : "Select an element first";
  const running = review.status === "running";
  const { critique } = review;

  return (
    <section className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 pt-1 pb-4 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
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
