import type {
  AskAnswer,
  AskCause,
  CritiqueElement,
} from "@kestrel/inspector-core";
import { COMMON_QUESTIONS } from "@kestrel/inspector-core";
import type { TailwindEngine } from "@kestrel/tw-engine";
import type { ChangeEvent } from "react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import type { InspectorState } from "../../lib/messaging";
import { sendMessage } from "../../lib/messaging";
import type { AiSettings } from "../../lib/openrouter";
import { errorText, explainWhy, isAbort } from "../../lib/openrouter";
import { CheckIcon } from "../hud/icons";
import { ClassDiff, elementName } from "./point-card";
import { useReviewStore, useTabReview } from "./review-store";
import { GONE, suggestedChange, usePageFixes, withFix } from "./use-page-fixes";

function QuestionChip({
  onPick,
  question,
}: {
  onPick: (question: string) => void;
  question: string;
}) {
  const pick = useCallback(() => onPick(question), [onPick, question]);
  return (
    <button
      className="text-graphite hover:bg-mist cursor-pointer rounded-full px-2.5 py-1 text-left text-xs shadow-[inset_0_0_0_1px_var(--color-hairline)]"
      onClick={pick}
      type="button"
    >
      {question}
    </button>
  );
}

function CauseRow({
  cause,
  element,
  onReveal,
}: {
  cause: AskCause;
  element: CritiqueElement | null;
  onReveal: (ref: string) => void;
}) {
  const reveal = useCallback(() => {
    if (element) {
      onReveal(element.ref);
    }
  }, [element, onReveal]);
  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <code className="text-ultramarine-ink rounded-[5px] bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[11.5px]">
          {cause.value ? `${cause.property}: ${cause.value}` : cause.property}
        </code>
        {element ? (
          <button
            className="text-slate hover:text-graphite max-w-full cursor-pointer truncate font-mono text-[11.5px] underline-offset-2 hover:underline"
            onClick={reveal}
            title="Show it on the page"
            type="button"
          >
            on {elementName(element)}
          </button>
        ) : null}
      </div>
      {cause.explanation ? (
        <p className="text-slate m-0 text-[12.5px] leading-[1.5]">
          {cause.explanation}
        </p>
      ) : null}
    </li>
  );
}

interface FixBoxProps {
  canTry: boolean;
  fix: AskAnswer["fix"];
  fixElement: CritiqueElement | null;
  isBuildable: (name: string) => boolean;
  noted: boolean;
  onNote: () => void;
  onTry: () => void;
  onUndo: () => void;
  tried: boolean;
}

/** The suggested class change, with Try it / Undo and Add note. */
function FixBox({
  canTry,
  fix,
  fixElement,
  isBuildable,
  noted,
  onNote,
  onTry,
  onUndo,
  tried,
}: FixBoxProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-[10px] p-3 shadow-[inset_0_0_0_1px_var(--color-hairline)]",
        tried && "shadow-[inset_0_0_0_1.5px_var(--color-ultramarine)]"
      )}
    >
      <h3 className="m-0 text-xs font-semibold">
        {fix ? "The fix" : "No one-class fix"}
      </h3>
      {fix && fixElement ? (
        <>
          <p className="text-slate m-0 font-mono text-[11.5px]">
            on {elementName(fixElement)}
          </p>
          <ClassDiff fix={fix} isBuildable={isBuildable} />
        </>
      ) : (
        <p className="text-slate m-0 text-[12.5px]">
          It takes more than a class change on one element; the answer says what
          to change. Add it as a note for Claude Code.
        </p>
      )}
      <div className="-ml-2 flex flex-wrap gap-0.5">
        {canTry && !tried ? (
          <Button onClick={onTry} size="sm" variant="ghost">
            Try it
          </Button>
        ) : null}
        {tried ? (
          <Button onClick={onUndo} size="sm" variant="ghost">
            Undo
          </Button>
        ) : null}
        <Button
          className={cn(noted && "text-[#1F7A4D]")}
          disabled={noted}
          onClick={onNote}
          size="sm"
          variant="ghost"
        >
          {noted ? (
            <>
              <CheckIcon height={13} width={13} />
              Noted
            </>
          ) : (
            "Add note"
          )}
        </Button>
      </div>
    </div>
  );
}

interface AnswerBlockProps extends Omit<FixBoxProps, "fix"> {
  answer: AskAnswer;
  asked: CritiqueElement | null;
  elementOf: (ref: string | null) => CritiqueElement | null;
  image: string;
  model: string;
  onReveal: (ref: string) => void;
}

/** The answer: what's going on, the properties behind it, and the fix. */
function AnswerBlock({
  answer,
  asked,
  elementOf,
  image,
  model,
  onReveal,
  ...fixProps
}: AnswerBlockProps) {
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <div className="flex gap-3">
        <div className="kestrel-board flex h-18 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md p-1.5 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
          <img
            alt=""
            className="max-h-full max-w-full object-contain"
            height={60}
            src={image}
            width={84}
          />
        </div>
        <p className="m-0 text-[13.5px] leading-[1.5]">{answer.answer}</p>
      </div>
      {answer.causes.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-xs font-semibold">What causes it</h3>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {answer.causes.map((cause) => (
              <CauseRow
                cause={cause}
                element={elementOf(cause.ref)}
                key={`${cause.ref}-${cause.property}-${cause.value}`}
                onReveal={onReveal}
              />
            ))}
          </ul>
        </div>
      ) : null}
      <FixBox fix={answer.fix} {...fixProps} />
      <p className="text-slate m-0 text-[11.5px]">
        {asked ? `About ${elementName(asked)}. ` : ""}Answered by {model}.
      </p>
    </div>
  );
}

interface AskWhyProps {
  engine: TailwindEngine | null;
  settings: AiSettings;
  state: InspectorState;
  tabId: number | null;
}

/** "Why is this off?": ask about the selected element, get the CSS behind it and a fix. */
export function AskWhy({ engine, settings, state, tabId }: AskWhyProps) {
  const { ask } = useTabReview(tabId);
  const patchAsk = useReviewStore((store) => store.patchAsk);
  const patch = useCallback(
    (next: Parameters<typeof patchAsk>[1]) => {
      if (tabId !== null) {
        patchAsk(tabId, next);
      }
    },
    [patchAsk, tabId]
  );
  const abort = useRef<AbortController | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const onGone = useCallback(() => setNotice(GONE), []);
  const { apply, isBuildable, note, reveal } = usePageFixes(
    tabId,
    ask.area,
    engine,
    onGone
  );

  const elements = useMemo(
    () => new Map((ask.area?.request.elements ?? []).map((e) => [e.ref, e])),
    [ask.area]
  );
  const elementOf = useCallback(
    (ref: string | null) => (ref ? (elements.get(ref) ?? null) : null),
    [elements]
  );

  const onQuestion = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) =>
      patch({ question: event.target.value }),
    [patch]
  );
  const pickQuestion = useCallback(
    (question: string) => patch({ question }),
    [patch]
  );

  const run = useCallback(async () => {
    if (tabId === null || !ask.question.trim()) {
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setNotice(null);
    patch({
      status: "running",
      error: null,
      answer: null,
      before: null,
      noted: false,
    });
    try {
      const area = await sendMessage(
        "critique:collect",
        { scope: "question" },
        tabId
      );
      patch({ area });
      const selectedRef = area.request.selectedRef ?? "e0";
      const { answer, model } = await explainWhy(
        settings,
        {
          page: area.request.page,
          area: area.request.area,
          elements: area.request.elements,
          question: ask.question,
          selectedRef,
        },
        area.image,
        controller.signal
      );
      if (!controller.signal.aborted) {
        patch({ status: "done", answer, model });
      }
    } catch (error) {
      patch(
        isAbort(error)
          ? { status: "idle" }
          : { status: "failed", error: errorText(error) }
      );
    }
  }, [ask.question, patch, settings, tabId]);
  const onRun = useCallback(() => {
    run().catch(() => undefined);
  }, [run]);
  const cancel = useCallback(() => abort.current?.abort(), []);

  const fix = ask.answer?.fix ?? null;
  const fixElement = elementOf(fix?.ref ?? null);
  const tryFix = useCallback(() => {
    if (!(fix && fixElement)) {
      return;
    }
    const before = fixElement.classes;
    apply(fix.ref, withFix(before, fix, isBuildable))
      .then((ok) => {
        if (ok) {
          patch({ before });
        }
      })
      .catch(() => undefined);
  }, [apply, fix, fixElement, isBuildable, patch]);
  const undoFix = useCallback(() => {
    if (!(fix && ask.before)) {
      return;
    }
    apply(fix.ref, ask.before)
      .then((ok) => {
        if (ok) {
          patch({ before: null });
        }
      })
      .catch(() => undefined);
  }, [apply, ask.before, fix, patch]);
  const addNote = useCallback(() => {
    const { answer, area } = ask;
    if (!(answer && area)) {
      return;
    }
    const parts = [ask.question.trim(), answer.answer];
    if (fix && !ask.before) {
      parts.push(suggestedChange(fix));
    }
    note(fix?.ref ?? area.request.selectedRef ?? "e0", parts.join(" "))
      .then((ok) => {
        if (ok) {
          patch({ noted: true });
        }
      })
      .catch(() => undefined);
  }, [ask, fix, note, patch]);

  const { selection } = state;
  const running = ask.status === "running";
  const asked = elementOf(ask.area?.request.selectedRef ?? null);
  const canTry = Boolean(
    fix && fixElement && (fix.add.some(isBuildable) || fix.remove.length)
  );

  return (
    <section className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 pt-1 pb-4 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
        <p className="m-0 text-[12.5px]">
          {selection ? (
            <>
              <span className="text-slate">About </span>
              <span className="font-mono text-[12px]">
                {selection.target.text
                  ? `${selection.description.label} "${selection.target.text}"`
                  : selection.description.label}
              </span>
            </>
          ) : (
            <span className="text-slate">
              Select the element that looks off on the page, then ask.
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_QUESTIONS.map((q) => (
            <QuestionChip key={q} onPick={pickQuestion} question={q} />
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-slate text-xs">Your question</span>
          <textarea
            className="bg-mist min-h-16 resize-y rounded-[9px] px-2.75 py-2 text-[13px] leading-[1.45] outline-none focus:shadow-[0_0_0_1.5px_var(--color-ultramarine)]"
            onChange={onQuestion}
            placeholder="e.g. why does this button sit lower than the one in the next card?"
            value={ask.question}
          />
        </label>
        {running ? (
          <div className="flex items-center gap-3" role="status">
            <Mascot size={44} state="loading" />
            <p className="text-slate m-0 flex-1 text-[13px]">
              Tracing the layout…
            </p>
            <Button onClick={cancel} size="sm" variant="secondary">
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            disabled={!(selection && ask.question.trim())}
            onClick={onRun}
            variant="primary"
          >
            {ask.answer ? "Ask again" : "Ask"}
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

      {ask.status === "failed" ? (
        <div className="flex flex-col items-center gap-2 px-6 py-6 text-center">
          <Mascot size={88} state="error" />
          <p className="m-0 text-sm font-medium">No answer came back</p>
          <p className="text-slate m-0 max-w-76 text-xs" role="alert">
            {ask.error}
          </p>
        </div>
      ) : null}

      {ask.answer && ask.area ? (
        <AnswerBlock
          answer={ask.answer}
          asked={asked}
          canTry={canTry}
          elementOf={elementOf}
          fixElement={fixElement}
          image={ask.area.image}
          isBuildable={isBuildable}
          model={ask.model}
          noted={ask.noted}
          onNote={addNote}
          onReveal={reveal}
          onTry={tryFix}
          onUndo={undoFix}
          tried={Boolean(ask.before)}
        />
      ) : null}
    </section>
  );
}
