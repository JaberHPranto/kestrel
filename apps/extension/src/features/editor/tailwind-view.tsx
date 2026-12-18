import type {
  Suggestion,
  TailwindEngine,
  TokenProfile,
} from "@kestrel/tw-engine";
import { EMPTY_PROFILE, suggestClasses } from "@kestrel/tw-engine";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Mascot } from "../../components/mascot";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import { sendMessage } from "../../lib/messaging";
import type { ElementSnapshot } from "../../lib/snapshot";
import { CopyIcon } from "../hud/icons";
import { Section } from "../panel/property-row";
import { ClassField } from "./class-field";
import { loadEngine } from "./engine";
import { ThemeImport } from "./theme-import";
import { TypeControls } from "./type-controls";
import { useClassEditor } from "./use-class-editor";
import { useStoredTheme } from "./use-stored-theme";

/** Reads the page's shadcn tokens once per page, then loads a matching engine. */
export function usePageEngine(tabId: number | null, themeCss: string | null) {
  const [engine, setEngine] = useState<TailwindEngine | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // null means the imported theme hasn't been read yet; wait so the engine is built once.
    if (themeCss === null) {
      return;
    }
    let live = true;
    setFailed(false);
    const read: Promise<TokenProfile> =
      tabId === null
        ? Promise.resolve(EMPTY_PROFILE)
        : sendMessage("tokens:read", undefined, tabId).catch(
            () => EMPTY_PROFILE
          );
    read
      .then((profile) =>
        loadEngine(themeCss ? { ...profile, themeCss } : profile)
      )
      .then((next) => {
        if (live) {
          setEngine(next);
        }
      })
      .catch(() => {
        if (live) {
          setFailed(true);
        }
      });
    return () => {
      live = false;
    };
  }, [tabId, themeCss]);

  return { engine, failed };
}

function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }, [text]);
  return { copied, copy };
}

function SuggestionChip({
  suggestion,
  onAdd,
}: {
  suggestion: Suggestion;
  onAdd: (name: string) => void;
}) {
  const add = useCallback(
    () => onAdd(suggestion.className),
    [onAdd, suggestion.className]
  );
  const hint = {
    exact: "Matches the computed value",
    near: "Closest class; the computed value is slightly different",
    arbitrary: "No class on the scale fits, so this is an arbitrary value",
  }[suggestion.fit];
  return (
    <button
      className={cn(
        "hover:bg-mist inline-flex cursor-pointer items-center gap-1 rounded-sm px-1.75 py-0.75 font-mono text-xs shadow-[inset_0_0_0_1px_var(--color-hairline)]",
        suggestion.fit === "arbitrary" && "text-slate"
      )}
      onClick={add}
      title={`${hint}. Click to add.`}
      type="button"
    >
      <span aria-hidden="true" className="text-slate-soft">
        +
      </span>
      {suggestion.className}
      {suggestion.fit === "near" ? (
        <span className="text-slate font-sans">≈</span>
      ) : null}
    </button>
  );
}

export function TailwindView({
  canUndo,
  snapshot,
  tabId,
}: {
  canUndo: boolean;
  snapshot: ElementSnapshot;
  tabId: number | null;
}) {
  const undo = useCallback(() => {
    if (tabId !== null) {
      sendMessage("editor:undo", undefined, tabId).catch(() => undefined);
    }
  }, [tabId]);
  const stored = useStoredTheme(snapshot.page);
  const { engine, failed } = usePageEngine(
    tabId,
    stored.ready ? (stored.theme?.css ?? "") : null
  );
  const editor = useClassEditor(snapshot, engine, tabId);
  const classes = useCopy(editor.applied.join(" "));
  const diff = useCopy(editor.diff);

  const suggestions = useMemo(() => {
    if (!engine) {
      return [];
    }
    const present = new Set(editor.applied);
    return suggestClasses(snapshot.tailwindInput, {
      theme: engine.theme,
      profile: engine.profile,
      rootFontSize: snapshot.rootFontSize,
    }).filter((s) => !present.has(s.className));
  }, [engine, editor.applied, snapshot.tailwindInput, snapshot.rootFontSize]);

  if (failed) {
    return (
      <div className="flex flex-col items-center gap-2 px-8 py-10 text-center">
        <Mascot size={112} state="error" />
        <p className="text-slate m-0 text-sm">
          The Tailwind engine didn't load. Reopen the side panel to try again.
        </p>
      </div>
    );
  }
  if (!engine) {
    return (
      <div className="flex flex-col items-center gap-2 px-8 py-10 text-center">
        <Mascot size={112} state="loading" />
        <p className="text-slate m-0 text-sm">Loading Tailwind…</p>
      </div>
    );
  }

  const tokenCount = Object.keys(engine.profile.colors).length;

  return (
    <div className="flex flex-col">
      <section className="flex flex-col gap-1 px-4 pt-3 pb-4 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
        <span className="text-lg font-semibold tracking-[-0.01em]">
          {snapshot.description.label}
        </span>
        <span className="text-slate text-xs">
          {tokenCount > 0
            ? `Using this page's shadcn tokens (${tokenCount}) and the default Tailwind theme.`
            : "Using the default Tailwind theme."}
        </span>
      </section>

      <Section
        aside={
          editor.changed ? (
            <span className="text-ultramarine-ink text-xs">Edited</span>
          ) : null
        }
        title="Classes"
      >
        <ClassField
          chips={editor.chips}
          engine={engine}
          onAdd={editor.add}
          onRemove={editor.remove}
          onReplace={editor.replace}
          onToggle={editor.toggle}
        />
        <p className="text-slate m-0 text-xs">
          Changes apply as you type. Click a class to switch it off. To try the
          next value, hover a class and use − and +, or press ↑ ↓.
        </p>
      </Section>

      {engine ? (
        <Section title="Type">
          <TypeControls
            applied={editor.applied}
            engine={engine}
            onChange={editor.setClasses}
            styles={snapshot.styles}
          />
        </Section>
      ) : null}

      <Section title="From computed styles">
        {suggestions.length > 0 ? (
          <div className="flex flex-wrap gap-1.25">
            {suggestions.map((s) => (
              <SuggestionChip
                key={s.className}
                onAdd={editor.add}
                suggestion={s}
              />
            ))}
          </div>
        ) : (
          <p className="text-slate m-0 text-xs">
            The classes already describe this element's computed styles.
          </p>
        )}
      </Section>

      <Section title="Project theme">
        <ThemeImport
          onClear={stored.clear}
          onImport={stored.save}
          theme={stored.theme}
        />
      </Section>

      <Section title="Changes">
        {editor.changed ? (
          <pre className="bg-mist m-0 overflow-x-auto rounded-md px-3 py-2.5 font-mono text-[11.5px] leading-[1.7]">
            <span className="text-danger block">
              - {editor.original.join(" ")}
            </span>
            <span className="text-success block">
              + {editor.applied.join(" ")}
            </span>
          </pre>
        ) : (
          <p className="text-slate m-0 text-xs">No changes yet.</p>
        )}
        <div className="flex gap-2">
          <Button className="flex-1" onClick={classes.copy} size="sm">
            <CopyIcon />
            {classes.copied ? "Copied" : "Copy classes"}
          </Button>
          <Button
            className="flex-1"
            disabled={!editor.changed}
            onClick={diff.copy}
            size="sm"
          >
            <CopyIcon />
            {diff.copied ? "Copied" : "Copy diff"}
          </Button>
          <Button
            disabled={!canUndo}
            onClick={undo}
            size="sm"
            title="Undo the latest edit on this page (Ctrl+Z on the page)"
            variant="ghost"
          >
            Undo
          </Button>
          <Button
            disabled={!editor.changed}
            onClick={editor.reset}
            size="sm"
            variant="ghost"
          >
            Reset
          </Button>
        </div>
      </Section>
    </div>
  );
}
